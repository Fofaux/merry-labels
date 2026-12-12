import { PDFDocument, type PDFFont } from 'pdf-lib';
import * as fontkitNamespace from '@pdf-lib/fontkit';
import { FONT_CATALOG, type FontMeta } from './fontCatalog';
import type { Face, FontId } from './types';

type FontkitLike = { create: (data: Uint8Array | ArrayBuffer) => unknown };

function resolveFontkit(): FontkitLike {
  const ns = fontkitNamespace as unknown as FontkitLike & { default?: FontkitLike };
  if (typeof ns.create === 'function') return ns;
  if (ns.default && typeof ns.default.create === 'function') return ns.default;
  throw new Error('The type engine didn’t start.');
}

export function registerFontkit(doc: PDFDocument): void {
  doc.registerFontkit(resolveFontkit() as unknown as NonNullable<Parameters<PDFDocument['registerFontkit']>[0]>);
}

export function isFontId(id: string): id is FontId {
  return FONT_CATALOG.some((font) => font.id === id);
}

export function getFontMeta(id: string): FontMeta {
  return FONT_CATALOG.find((font) => font.id === id) ?? FONT_CATALOG[0];
}

type FontPack = { index: Record<string, [number, number]>; bytes: Uint8Array };

let packPromise: Promise<FontPack> | null = null;

function loadPack(): Promise<FontPack> {
  if (!packPromise) {
    const base = import.meta.env.BASE_URL;
    packPromise = (async () => {
      const [indexRes, binRes] = await Promise.all([
        fetch(`${base}fontpack.json`),
        fetch(`${base}fontpack.bin`),
      ]);
      if (!indexRes.ok || !binRes.ok) throw new Error('The typefaces didn’t load. Check your connection and reopen the app.');
      const index = await indexRes.json() as Record<string, [number, number]>;
      const bytes = new Uint8Array(await binRes.arrayBuffer());
      return { index, bytes };
    })();
  }
  return packPromise;
}

/** One packed file, then blob faces, so a static host can serve every typeface. */
export function installFonts(): void {
  if (typeof document === 'undefined') return;
  if (document.querySelector('style[data-merry-fonts]')) return;
  void loadPack().then(({ index, bytes }) => {
    const urls = new Map<string, string>();
    const urlFor = (name: string) => {
      const existing = urls.get(name);
      if (existing) return existing;
      const span = index[name];
      if (!span) return '';
      const copy = new ArrayBuffer(span[1]);
      new Uint8Array(copy).set(bytes.subarray(span[0], span[0] + span[1]));
      const blob = new Blob([copy], { type: 'font/ttf' });
      const url = URL.createObjectURL(blob);
      urls.set(name, url);
      return url;
    };
    const seen = new Set<string>();
    const rules: string[] = [];
    for (const font of FONT_CATALOG) {
      const family = font.cssFamily.includes(' ') ? `"${font.cssFamily}"` : font.cssFamily;
      const faces: Array<[string, number, 'normal' | 'italic']> = [
        [font.regular, 400, 'normal'],
        [font.bold, 700, 'normal'],
        [font.italic, 400, 'italic'],
        [font.boldItalic, 700, 'italic'],
      ];
      for (const [file, weight, style] of faces) {
        const key = `${family}|${weight}|${style}|${file}`;
        if (seen.has(key)) continue;
        const url = urlFor(file);
        if (!url) continue;
        seen.add(key);
        rules.push(`@font-face{font-family:${family};src:url("${url}") format("truetype");font-weight:${weight};font-style:${style};font-display:swap;}`);
      }
    }
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-merry-fonts', '');
    styleEl.textContent = rules.join('\n');
    document.head.appendChild(styleEl);
  }).catch(() => {
    packPromise = null;
  });
}

export type FontFaces = Record<Face, Uint8Array>;

const fileCache = new Map<string, Uint8Array>();
const byteCache = new Map<string, FontFaces>();
const faceCache = new Map<string, Record<Face, PDFFont>>();
const pending = new Map<string, Promise<void>>();
let measureDoc: PDFDocument | null = null;

async function fetchFontFile(name: string): Promise<Uint8Array> {
  const cached = fileCache.get(name);
  if (cached) return cached;
  const { index, bytes } = await loadPack();
  const span = index[name];
  if (!span) throw new Error('A typeface didn’t load. Check your connection and reopen the app.');
  const slice = bytes.slice(span[0], span[0] + span[1]);
  fileCache.set(name, slice);
  return slice;
}

async function embedMeasure(id: string, faces: FontFaces): Promise<void> {
  byteCache.set(id, faces);
  if (!measureDoc) {
    measureDoc = await PDFDocument.create();
    registerFontkit(measureDoc);
  }
  faceCache.set(id, {
    regular: await measureDoc.embedFont(faces.regular, { subset: false }),
    bold: await measureDoc.embedFont(faces.bold, { subset: false }),
    italic: await measureDoc.embedFont(faces.italic, { subset: false }),
    boldItalic: await measureDoc.embedFont(faces.boldItalic, { subset: false }),
  });
}

export async function ensureFont(id: string): Promise<void> {
  if (faceCache.has(id)) return;
  const existing = pending.get(id);
  if (existing) return existing;
  const job = (async () => {
    const meta = getFontMeta(id);
    const regular = await fetchFontFile(meta.regular);
    const bold = meta.bold === meta.regular ? regular : await fetchFontFile(meta.bold);
    const italic = meta.italic === meta.regular ? regular : await fetchFontFile(meta.italic);
    const boldItalic = meta.boldItalic === meta.bold ? bold : meta.boldItalic === meta.regular ? regular : await fetchFontFile(meta.boldItalic);
    await embedMeasure(id, { regular, bold, italic, boldItalic });
  })();
  pending.set(id, job);
  try {
    await job;
  } finally {
    pending.delete(id);
  }
}

export function getFaces(id: string): Record<Face, PDFFont> {
  const faces = faceCache.get(id);
  if (!faces) throw new Error('That typeface is still loading.');
  return faces;
}

export function getFontBytes(id: string): FontFaces {
  const bytes = byteCache.get(id);
  if (!bytes) throw new Error('That typeface is still loading.');
  return bytes;
}

export async function loadFontsFromBytes(library: Record<string, FontFaces>): Promise<void> {
  for (const [id, faces] of Object.entries(library)) {
    await embedMeasure(id, faces);
  }
}

export async function loadFontsFromWeb(id: string): Promise<void> {
  await ensureFont(id);
}

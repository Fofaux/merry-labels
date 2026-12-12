import { PDFDocument, type PDFFont } from 'pdf-lib';
import * as fontkitNamespace from '@pdf-lib/fontkit';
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

export const FONT_IDS: FontId[] = ['nunito', 'franklin', 'baskerville', 'caveat'];

export const FONT_FILES: Record<FontId, Record<Face, string>> = {
  nunito: {
    regular: 'nunito-400.ttf',
    bold: 'nunito-700.ttf',
    italic: 'nunito-400i.ttf',
    boldItalic: 'nunito-700i.ttf',
  },
  franklin: {
    regular: 'franklin-400.ttf',
    bold: 'franklin-700.ttf',
    italic: 'franklin-400i.ttf',
    boldItalic: 'franklin-700i.ttf',
  },
  baskerville: {
    regular: 'baskerville-400.ttf',
    bold: 'baskerville-700.ttf',
    italic: 'baskerville-400i.ttf',
    boldItalic: 'baskerville-700.ttf',
  },
  caveat: {
    regular: 'caveat-400.ttf',
    bold: 'caveat-700.ttf',
    italic: 'caveat-400.ttf',
    boldItalic: 'caveat-700.ttf',
  },
};

export const FONT_LABELS: Record<FontId, string> = {
  nunito: 'Nunito',
  franklin: 'Franklin',
  baskerville: 'Baskerville',
  caveat: 'Caveat',
};

export type FontFaces = Record<Face, Uint8Array>;
export type FontLibrary = Record<FontId, FontFaces>;
export type PreparedFonts = Record<FontId, Record<Face, PDFFont>>;

type FontState = { library: FontLibrary; faces: PreparedFonts };

let state: FontState | null = null;

export function requireFonts(): FontState {
  if (!state) throw new Error('The typefaces are still loading.');
  return state;
}

export async function loadFontsFromBytes(library: FontLibrary): Promise<void> {
  const doc = await PDFDocument.create();
  registerFontkit(doc);
  const faces = {} as PreparedFonts;
  for (const id of FONT_IDS) {
    faces[id] = {
      regular: await doc.embedFont(library[id].regular, { subset: false }),
      bold: await doc.embedFont(library[id].bold, { subset: false }),
      italic: await doc.embedFont(library[id].italic, { subset: false }),
      boldItalic: await doc.embedFont(library[id].boldItalic, { subset: false }),
    };
  }
  state = { library, faces };
}

async function fetchFont(name: string, cache: Map<string, Uint8Array>): Promise<Uint8Array> {
  const cached = cache.get(name);
  if (cached) return cached;
  const base = import.meta.env.BASE_URL;
  const res = await fetch(`${base}fonts/${name}`);
  if (!res.ok) throw new Error('The typefaces didn’t load. Check your connection and reopen the app.');
  const bytes = new Uint8Array(await res.arrayBuffer());
  cache.set(name, bytes);
  return bytes;
}

export async function loadFontsFromWeb(): Promise<void> {
  const cache = new Map<string, Uint8Array>();
  const library = {} as FontLibrary;
  for (const id of FONT_IDS) {
    const files = FONT_FILES[id];
    library[id] = {
      regular: await fetchFont(files.regular, cache),
      bold: await fetchFont(files.bold, cache),
      italic: await fetchFont(files.italic, cache),
      boldItalic: await fetchFont(files.boldItalic, cache),
    };
  }
  await loadFontsFromBytes(library);
}

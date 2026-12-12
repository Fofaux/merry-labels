/**
 * US Letter label geometry.
 *
 * 5160–5164 and 5395 follow Microsoft KB Q149153 (Avery’s figures, reviewed
 * Feb 1998). The KB rounds to three decimals and those rounded numbers miss
 * an 8.5″ × 11″ sheet by a thousandth of an inch (it even prints sheet widths
 * of 8.501″). The values here are the exact fractions those decimals round
 * from, and they tile the page:
 *   side 0.188 → 3/16, 0.156 → 5/32, pitch 4.188 → 4 3/16,
 *   1.333 → 4/3, top 0.833 → 5/6, 3.333 → 10/3,
 *   5395 side 0.688 → 11/16, top 0.583 → 7/12, height 2.333 → 7/3.
 *
 * 5167 / 8167 follow Avery blank template U-0093-01: side 0.3″ and horizontal
 * pitch 2.05″. The 1998 KB listed 8167 as side 0.281 / pitch 2.063 (the
 * rounded pair that sums to 8.501″). Current Avery, Word, and LibreOffice
 * label settings use 0.3 / 2.05, which lands on 8.5″ exactly and matches the
 * other 1¾″ four-across return labels.
 *
 * 5195 uses that same horizontal row (4 × 1¾″, side 0.3″, pitch 2.05″) and
 * 15 rows of ⅔″ with a ½″ top margin, so 15 × ⅔″ + 1″ = 11″.
 *
 * 22805 is 1½″ squares, 4 × 6. Avery’s template places the first label ½″
 * from the top and about 0.78″ from the left, with about 0.313″ between
 * columns and 0.2″ between rows. The exact fractions that match those
 * published roundings are side 25/32″ (0.78125″), column pitch 1 13/16″,
 * and row pitch 1.7″.
 */

export type Category = 'Address' | 'Return' | 'Shipping' | 'Square' | 'Badge';

export type Template = {
  id: string;
  aliases: string[];
  name: string;
  category: Category;
  blurb: string;
  heightIn: number;
  widthIn: number;
  columns: number;
  rows: number;
  topIn: number;
  sideIn: number;
  hPitchIn: number;
  vPitchIn: number;
  /** Tall × wide, in inches, using the familiar fraction. */
  sizeLabel: string;
  /** Plain-language sheet layout, shown once the template is selected. */
  layoutPlain: string;
};

const addressWide = {
  widthIn: 4,
  sideIn: 5 / 32,
  hPitchIn: 67 / 16,
};

export const TEMPLATES: Template[] = [
  {
    id: '5160',
    aliases: ['8160', '5260', '5960', '18160'],
    name: 'Address labels',
    category: 'Address',
    blurb: 'The usual address label',
    heightIn: 1,
    widthIn: 21 / 8,
    columns: 3,
    rows: 10,
    topIn: 1 / 2,
    sideIn: 3 / 16,
    hPitchIn: 11 / 4,
    vPitchIn: 1,
    sizeLabel: '1″ tall × 2⅝″ wide',
    layoutPlain:
      '3 across and 10 down. The first label starts ½″ from the top and ³⁄₁₆″ from the left. The next label across starts 2¾″ to the right, and the next row starts 1″ down.',
  },
  {
    id: '5161',
    aliases: ['8161', '5261'],
    name: 'Wide address labels',
    category: 'Address',
    blurb: 'A wider address label',
    heightIn: 1,
    ...addressWide,
    columns: 2,
    rows: 10,
    topIn: 1 / 2,
    vPitchIn: 1,
    sizeLabel: '1″ tall × 4″ wide',
    layoutPlain:
      '2 across and 10 down. The first label starts ½″ from the top and ⁵⁄₃₂″ from the left. The next label across starts 4³⁄₁₆″ to the right, and the next row starts 1″ down.',
  },
  {
    id: '5162',
    aliases: ['8162', '5262'],
    name: 'Tall address labels',
    category: 'Address',
    blurb: 'More room for a second address line',
    heightIn: 4 / 3,
    ...addressWide,
    columns: 2,
    rows: 7,
    topIn: 5 / 6,
    vPitchIn: 4 / 3,
    sizeLabel: '1⅓″ tall × 4″ wide',
    layoutPlain:
      '2 across and 7 down. The first label starts ⅚″ from the top and ⁵⁄₃₂″ from the left. The next label across starts 4³⁄₁₆″ to the right, and the next row starts 1⅓″ down.',
  },
  {
    id: '5163',
    aliases: ['8163', '5263'],
    name: 'Shipping labels',
    category: 'Shipping',
    blurb: 'A large label for a bigger note',
    heightIn: 2,
    ...addressWide,
    columns: 2,
    rows: 5,
    topIn: 1 / 2,
    vPitchIn: 2,
    sizeLabel: '2″ tall × 4″ wide',
    layoutPlain:
      '2 across and 5 down. The first label starts ½″ from the top and ⁵⁄₃₂″ from the left. The next label across starts 4³⁄₁₆″ to the right, and the next row starts 2″ down.',
  },
  {
    id: '5164',
    aliases: ['8164', '5264'],
    name: 'Large shipping labels',
    category: 'Shipping',
    blurb: 'The big 6-up shipping label',
    heightIn: 10 / 3,
    ...addressWide,
    columns: 2,
    rows: 3,
    topIn: 1 / 2,
    vPitchIn: 10 / 3,
    sizeLabel: '3⅓″ tall × 4″ wide',
    layoutPlain:
      '2 across and 3 down. The first label starts ½″ from the top and ⁵⁄₃₂″ from the left. The next label across starts 4³⁄₁₆″ to the right, and the next row starts 3⅓″ down.',
  },
  {
    id: '5167',
    aliases: ['8167', '5267', '5667', '5967'],
    name: 'Return labels',
    category: 'Return',
    blurb: 'Small return address',
    heightIn: 1 / 2,
    widthIn: 7 / 4,
    columns: 4,
    rows: 20,
    topIn: 1 / 2,
    sideIn: 3 / 10,
    hPitchIn: 41 / 20,
    vPitchIn: 1 / 2,
    sizeLabel: '½″ tall × 1¾″ wide',
    layoutPlain:
      '4 across and 20 down. The first label starts ½″ from the top and 0.3″ from the left. The next label across starts 2.05″ to the right, and the next row starts ½″ down.',
  },
  {
    id: '5195',
    aliases: ['8195'],
    name: 'Return labels',
    category: 'Return',
    blurb: 'Return address, a bit taller',
    heightIn: 2 / 3,
    widthIn: 7 / 4,
    columns: 4,
    rows: 15,
    topIn: 1 / 2,
    sideIn: 3 / 10,
    hPitchIn: 41 / 20,
    vPitchIn: 2 / 3,
    sizeLabel: '⅔″ tall × 1¾″ wide',
    layoutPlain:
      '4 across and 15 down. The first label starts ½″ from the top and 0.3″ from the left. The next label across starts 2.05″ to the right, and the next row starts ⅔″ down.',
  },
  {
    id: '22805',
    aliases: [],
    name: 'Square gift labels',
    category: 'Square',
    blurb: 'Square labels for gifts and tags',
    heightIn: 3 / 2,
    widthIn: 3 / 2,
    columns: 4,
    rows: 6,
    topIn: 1 / 2,
    sideIn: 25 / 32,
    hPitchIn: 29 / 16,
    vPitchIn: 17 / 10,
    sizeLabel: '1½″ tall × 1½″ wide',
    layoutPlain:
      '4 across and 6 down. The first label starts ½″ from the top and 0.781″ from the left. The next label across starts 1¹³⁄₁₆″ to the right, and the next row starts 1.7″ down.',
  },
  {
    id: '5395',
    aliases: ['8395', '25395', '42395', '45395', '48395', '85395', '88395'],
    name: 'Name badges',
    category: 'Badge',
    blurb: 'Name badges, wider than they are tall',
    heightIn: 7 / 3,
    widthIn: 27 / 8,
    columns: 2,
    rows: 4,
    topIn: 7 / 12,
    sideIn: 11 / 16,
    hPitchIn: 15 / 4,
    vPitchIn: 5 / 2,
    sizeLabel: '2⅓″ tall × 3⅜″ wide',
    layoutPlain:
      '2 across and 4 down. The first badge starts 0.583″ from the top and ¹¹⁄₁₆″ from the left. The next badge across starts 3¾″ to the right, and the next row starts 2½″ down.',
  },
];

const byAlias = new Map<string, Template>();
for (const template of TEMPLATES) {
  byAlias.set(template.id, template);
  for (const alias of template.aliases) byAlias.set(alias, template);
}

export function getTemplate(id: string): Template {
  const template = byAlias.get(id);
  if (!template) throw new Error(`Unknown label ${id}`);
  return template;
}

export function perSheet(template: Template): number {
  return template.columns * template.rows;
}

export function formatMm(inches: number): string {
  // 254 is 25.4 mm/in × 10, so this rounds to a tenth of a millimetre
  // without the extra error of multiplying by 25.4 and then by 10.
  return (Math.round(inches * 254) / 10).toFixed(1);
}

export function sizeLine(template: Template): string {
  return `${template.sizeLabel} (${formatMm(template.heightIn)} × ${formatMm(template.widthIn)} mm)`;
}

export function productNumbers(template: Template): string[] {
  return [template.id, ...template.aliases];
}

export function searchTemplates(query: string, category: Category | 'All'): Template[] {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  return TEMPLATES.filter((template) => {
    if (!q) return category === 'All' || template.category === category;
    const numbers = productNumbers(template);
    if (digits.length >= 2 && numbers.some((number) => number.includes(digits))) return true;
    const hay = [template.name, template.category, template.blurb, template.sizeLabel, ...numbers].join(' ').toLowerCase();
    return hay.includes(q);
  });
}

export const CATEGORIES: Array<Category | 'All'> = ['All', 'Address', 'Return', 'Shipping', 'Square', 'Badge'];

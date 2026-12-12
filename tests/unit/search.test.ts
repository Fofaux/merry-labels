import { describe, expect, it } from 'vitest';
import { searchTemplates } from '../../src/templates';

describe('label search', () => {
  it('matches every product number on a sheet, including partials', () => {
    expect(searchTemplates('8160', 'All').map((template) => template.id)).toEqual(['5160']);
    expect(searchTemplates('18160', 'All').map((template) => template.id)).toEqual(['5160']);
    expect(searchTemplates('5160', 'All').map((template) => template.id)).toEqual(['5160']);
    expect(searchTemplates('816', 'All').map((template) => template.id)).toEqual(['5160', '5161', '5162', '5163', '5164', '5167']);
    expect(searchTemplates('5163', 'All').map((template) => template.id)).toEqual(['5163']);
  });

  it('matches words and ignores a category chip while a query is typed', () => {
    expect(searchTemplates('shipping', 'Return').map((template) => template.id)).toEqual(['5163', '5164']);
    expect(searchTemplates('return', 'All').map((template) => template.id)).toEqual(['5167', '5195']);
    expect(searchTemplates('address', 'All').map((template) => template.id)).toEqual(expect.arrayContaining(['5160', '5167']));
    expect(searchTemplates('', 'Return').map((template) => template.id)).toEqual(['5167', '5195']);
  });
});

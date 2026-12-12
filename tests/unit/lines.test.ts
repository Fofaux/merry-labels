import { describe, expect, it } from 'vitest';
import { cleanLine, guessLines, renderLine } from '../../src/lines';

describe('label lines', () => {
  it('cleans empty fields and dangling commas', () => {
    expect(cleanLine('Boston, MA 02134')).toBe('Boston, MA 02134');
    expect(cleanLine(', MA 02134')).toBe('MA 02134');
    expect(cleanLine('Boston,  02134')).toBe('Boston, 02134');
    expect(cleanLine('Boston,')).toBe('Boston');
    expect(cleanLine(', ')).toBe('');
    expect(cleanLine('  Mary   Ann   Lee ')).toBe('Mary Ann Lee');
  });

  it('guesses a mailing layout and skips a blank apartment', () => {
    const lines = guessLines(['First Name', 'Last Name', 'Address 1', 'Address 2', 'City', 'State', 'ZIP', 'Country']);
    const jane = {
      'First Name': 'Jane',
      'Last Name': 'Doe',
      'Address 1': '123 Main Street',
      'Address 2': 'Apt 4',
      City: 'Boston',
      State: 'MA',
      ZIP: '02134',
      Country: '',
    };
    const john = { ...jane, 'Address 2': '', 'First Name': 'John', 'Last Name': 'Smith' };
    const rendered = (record: Record<string, string>) => lines.map((line) => renderLine(line, record)).filter(Boolean);
    expect(rendered(jane)).toEqual(['Jane Doe', '123 Main Street', 'Apt 4', 'Boston, MA 02134']);
    expect(rendered(john)).toEqual(['John Smith', '123 Main Street', 'Boston, MA 02134']);
    expect(lines[0].bold).toBe(true);
  });

  it('guesses a household name with lowercase address and zip headers', () => {
    const lines = guessLines(['Name', 'address', 'city', 'state', 'zip']);
    const record = {
      Name: 'The Lee Family',
      address: '9 Elm Street',
      city: 'Austin',
      state: 'TX',
      zip: '78701',
    };
    expect(lines.map((line) => renderLine(line, record)).filter(Boolean)).toEqual([
      'The Lee Family',
      '9 Elm Street',
      'Austin, TX 78701',
    ]);
    expect(lines[0].bold).toBe(true);
  });

  it('guesses a single name column and a postal code', () => {
    const lines = guessLines(['Name', 'Street', 'Apartment', 'City', 'State', 'Postal Code']);
    const record = {
      Name: 'Pat Lee',
      Street: '123 Main St',
      Apartment: '',
      City: 'Boston',
      State: 'MA',
      'Postal Code': '02134',
    };
    expect(lines.map((line) => renderLine(line, record)).filter(Boolean)).toEqual([
      'Pat Lee',
      '123 Main St',
      'Boston, MA 02134',
    ]);
  });
});

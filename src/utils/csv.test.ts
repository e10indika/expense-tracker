import { describe, it, expect } from 'vitest';
import { parseCsv, toCsv } from './csv';

describe('toCsv', () => {
  it('serializes plain rows with CRLF line breaks', () => {
    expect(toCsv([['a', 'b'], ['c', 'd']])).toBe('a,b\r\nc,d');
  });

  it('quotes cells containing commas, quotes, or newlines', () => {
    expect(toCsv([['x,y', 'a"b', 'line\nbreak']])).toBe('"x,y","a""b","line\nbreak"');
  });

  it('stringifies numbers', () => {
    expect(toCsv([['x', 5]])).toBe('x,5');
  });
});

describe('parseCsv', () => {
  it('parses simple CRLF and LF content', () => {
    expect(parseCsv('a,b\r\nc,d')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(parseCsv('a,b\nc,d')).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('drops a single trailing newline', () => {
    expect(parseCsv('a,b\nc,d\n')).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('handles quoted fields with commas and escaped quotes', () => {
    expect(parseCsv('"x,y",z')).toEqual([['x,y', 'z']]);
    expect(parseCsv('"a""b",c')).toEqual([['a"b', 'c']]);
  });
});

describe('CSV round-trip', () => {
  it('parse(serialize(rows)) equals rows for tricky content', () => {
    const rows = [
      ['Date', 'Item', 'Notes'],
      ['2026-01-01', 'Coffee, large', 'said "hi"'],
      ['2026-01-02', 'multi\nline', ''],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

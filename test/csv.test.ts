import { describe, expect, it } from 'vitest';

import { csvRecords, parseCsv } from '../src/csv.js';

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, line breaks in quotes, CRLF and a BOM', () => {
    expect(parseCsv('\ufeffa;b\r\n"x;1";"he said ""hi"""\r\n"multi\nline";2\r\n', ';')).toEqual([
      ['a', 'b'],
      ['x;1', 'he said "hi"'],
      ['multi\nline', '2'],
    ]);
  });
  it('skips blank lines and maps rows to the header', () => {
    expect(csvRecords('k ,v\n\n1,2\n')).toEqual([{ k: '1', v: '2' }]);
  });
});

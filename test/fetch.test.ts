import { describe, expect, it } from 'vitest';

import { decodeBody } from '../src/fetch.js';

describe('decodeBody', () => {
  it('keeps valid UTF-8', () => expect(decodeBody(new TextEncoder().encode('Numéro'))).toBe('Numéro'));
  it('falls back to Windows-1252', () => expect(decodeBody(new Uint8Array([0x4e, 0x75, 0x6d, 0xe9, 0x72, 0x6f]))).toBe('Numéro'));
});

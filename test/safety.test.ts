import { describe, expect, it } from 'vitest';

import { checkRecordCount } from '../src/safety.js';

describe('checkRecordCount', () => {
  it('accepts the first run', () => expect(checkRecordCount(undefined, 10).ok).toBe(true));
  it('accepts growth and small drops', () => {
    expect(checkRecordCount(100, 120).ok).toBe(true);
    expect(checkRecordCount(100, 95).ok).toBe(true);
  });
  it('refuses a drop of more than 5%', () => expect(checkRecordCount(100, 94).ok).toBe(false));
  it('refuses an empty result', () => expect(checkRecordCount(undefined, 0).ok).toBe(false));
});

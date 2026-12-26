import { describe, expect, it } from 'vitest';
import { shortCount } from '../../src/core/shortCount';

describe('short numbers', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1200, '1.2K'],
    [3_400_000, '3.4M'],
  ])('V-V-01 writes %d as %s', (n, text) => {
    expect(shortCount(n, 'en-US')).toBe(text);
  });
});

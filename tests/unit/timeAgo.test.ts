import { describe, expect, it } from 'vitest';
import { timeAgo } from '../../src/core/timeAgo';

const now = new Date('2026-12-23T12:00:00Z');

describe('time ago', () => {
  it.each([
    ['2026-12-23T11:55:00Z', '5 minutes ago'],
    ['2026-12-23T09:00:00Z', '3 hours ago'],
    ['2026-12-20T12:00:00+00:00', '3 days ago'],
  ])('Y-Y3-03 says how long ago %s was', (iso, text) => {
    expect(timeAgo(iso, now, 'en')).toBe(text);
  });

  it('Y-Y3-03 uses the given language', () => {
    expect(timeAgo('2026-12-23T09:00:00Z', now, 'pt-BR')).toBe('há 3 horas');
  });

  it('Y-Y3-03 treats a date in the future as now', () => {
    const future = timeAgo('2026-12-25T12:00:00Z', now, 'en');
    expect(future).toBe(timeAgo(now.toISOString(), now, 'en'));
    expect(future).not.toMatch(/^in [1-9]|days/);
  });
});

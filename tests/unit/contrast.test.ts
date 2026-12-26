import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLORS } from '../../src/core/model';

const css = readFileSync(join(import.meta.dirname, '../../src/ui/style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Every value --tag gets in a rule for this colour, in either theme. */
const values = (color: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selector = '']) => new RegExp(`\\[data-color=["']?${color}["']?\\]`).test(selector))
    .flatMap(([, , body = '']) => [...body.matchAll(/--tag\s*:\s*([^;]+)/g)].map((m) => (m[1] ?? '').trim()));

/** WCAG contrast of white on a #rgb or #rrggbb colour. */
function onWhite(hex: string): number {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('category colours', () => {
  it.each(COLORS)('V-C-04 white text on %s has a contrast of at least 4.5:1', (color) => {
    const found = values(color);
    expect(found.length, `--tag for ${color}`).toBeGreaterThan(0);
    for (const value of found) {
      expect(value).toMatch(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      expect(onWhite(value), value).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('V-C-04 the contrast check rejects a light colour', () => {
    expect(onWhite('#ffff00')).toBeLessThan(4.5);
    expect(onWhite('#000')).toBeCloseTo(21);
  });
});

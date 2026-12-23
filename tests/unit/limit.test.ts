import { describe, expect, it, vi } from 'vitest';
import { limitHttp } from '../../src/core/limit';
import type { HttpPort } from '../../src/core/ports';

/** An HttpPort whose requests stay open until the test settles them. */
function manual() {
  const open: { url: string; ok: () => void; fail: () => void }[] = [];
  const started: string[] = [];
  const http: HttpPort = {
    getText: (url) =>
      new Promise((resolve, reject) => {
        started.push(url);
        open.push({
          url,
          ok: () => resolve({ status: 200, body: url }),
          fail: () => reject(new Error(url)),
        });
      }),
  };
  return { http, open, started };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('limitHttp', () => {
  it('Y-Y3-04 runs at most 6 requests, in turn, and answers each caller', async () => {
    const { http, open, started } = manual();
    const limited = limitHttp(http, 6);
    const urls = Array.from({ length: 14 }, (_, i) => `u${i}`);
    const all = Promise.all(urls.map((u) => limited.getText(u)));
    await vi.waitFor(() => expect(started).toHaveLength(6));
    while (open.length > 0) {
      expect(open.length).toBeLessThanOrEqual(6);
      open.shift()?.ok();
      await tick();
    }
    expect(started).toEqual(urls);
    await expect(all).resolves.toEqual(urls.map((u) => ({ status: 200, body: u })));
  });

  it('Y-Y3-04 frees the slot of a failed request', async () => {
    const { http, open, started } = manual();
    const limited = limitHttp(http, 1);
    const first = expect(limited.getText('a')).rejects.toThrow('a');
    const second = limited.getText('b');
    await tick();
    expect(started).toEqual(['a']);
    open.shift()?.fail();
    await vi.waitFor(() => expect(started).toEqual(['a', 'b']));
    open.shift()?.ok();
    await first;
    await expect(second).resolves.toMatchObject({ body: 'b' });
  });
});

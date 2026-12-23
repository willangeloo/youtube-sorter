import type { HttpPort } from './ports';

/** Wraps an HttpPort so that at most `max` requests run at a time; the rest wait their turn. */
export function limitHttp(http: HttpPort, max: number): HttpPort {
  let running = 0;
  const waiting: (() => void)[] = [];
  return {
    async getText(url) {
      // A finished request hands its place to the next in line, so `running` stays correct.
      if (running >= max) await new Promise<void>((resolve) => waiting.push(resolve));
      else running++;
      try {
        return await http.getText(url);
      } finally {
        const next = waiting.shift();
        if (next) next();
        else running--;
      }
    },
  };
}

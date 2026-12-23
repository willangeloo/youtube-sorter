const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86400],
  ['month', 30 * 86400],
  ['week', 7 * 86400],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];

/** "3 hours ago", in the given language. Dates in the future count as now. */
export function timeAgo(iso: string, now: Date, locale: string): string {
  const seconds = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  const [unit, size] = UNITS.find(([, s]) => seconds >= s) ?? ['second', Infinity];
  return new Intl.RelativeTimeFormat(locale, { numeric: size === Infinity ? 'auto' : 'always' }).format(
    -Math.floor(seconds / size),
    unit,
  );
}

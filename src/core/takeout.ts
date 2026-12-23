import { CHANNEL_ID } from './model';

export interface TakeoutChannel {
  id: string;
  title: string;
}

/**
 * Reads subscriptions.csv from Google Takeout. Rows are recognised by their channel id, because the header is
 * translated. Returns an empty list if the file has no channels.
 */
export function parseTakeout(csv: string): TakeoutChannel[] {
  const channels: TakeoutChannel[] = [];
  for (const row of parseCsv(csv.replace(/^\uFEFF/, ''))) {
    const [id = '', , title = ''] = row.map((cell) => cell.trim());
    if (CHANNEL_ID.test(id)) channels.push({ id, title });
  }
  return channels;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += char;
  }
  rows.push([...row, cell]);
  return rows;
}

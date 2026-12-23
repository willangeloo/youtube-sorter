// What the core needs from the device. One implementation per platform, in src/platform.

export interface HttpPort {
  /** Resolves for any HTTP status. Rejects without a connection or after a timeout. */
  getText(url: string): Promise<{ status: number; body: string }>;
}

export type FileName = 'data' | 'cache';

export interface StoragePort {
  /** null if the file does not exist yet. Rejects if it cannot be read. */
  read(file: FileName): Promise<string | null>;
  /** Replaces the file completely or not at all. */
  write(file: FileName, text: string): Promise<void>;
  /** Copies a bad file aside and returns where the copy is. */
  keepBadCopy(file: FileName): Promise<string>;
}

export interface LinkPort {
  /** Opens a YouTube video address in the default browser. */
  open(url: string): Promise<void>;
}

export interface ExportPort {
  /** Asks where to save and writes the file. false if the user cancelled. */
  save(suggestedName: string, text: string): Promise<boolean>;
}

export interface Ports {
  http: HttpPort;
  storage: StoragePort;
  links: LinkPort;
  exports: ExportPort;
}

import { invoke } from '@tauri-apps/api/core';
import type { Ports } from '../core/ports';

/** The installed app: everything goes through the Rust commands in src-tauri/src/lib.rs. */
export const ports: Ports = {
  http: { getText: (url) => invoke('youtube_get', { url }) },
  storage: {
    read: (file) => invoke('read_file', { file }),
    write: (file, text) => invoke('write_file', { file, text }),
    keepBadCopy: (file) => invoke('keep_bad_copy', { file }),
  },
  links: { open: (url) => invoke('open_video', { url }) },
  exports: { save: (name, text) => invoke('save_export', { name, text }) },
};

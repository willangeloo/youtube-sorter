/** A file picker that looks like the other buttons. Hands over the file's text. */
export function FileButton({ label, accept, onText }: { label: string; accept: string; onText: (text: string) => void }) {
  return (
    <label class="file">
      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          // Reset, so choosing the same file again works.
          if (file) void file.text().then(onText, () => onText('')).finally(() => { input.value = ''; });
        }}
      />
      {label}
    </label>
  );
}

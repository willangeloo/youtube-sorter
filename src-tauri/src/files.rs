//! Reads and writes the app's two files. The caller picks from a fixed list, never a path.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Deserialize;

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum FileName {
    Data,
    Cache,
}

impl FileName {
    fn stem(self) -> &'static str {
        match self {
            FileName::Data => "data",
            FileName::Cache => "cache",
        }
    }

    fn path(self, dir: &Path) -> PathBuf {
        dir.join(format!("{}.json", self.stem()))
    }
}

/// `None` if the file does not exist yet.
pub fn read(dir: &Path, file: FileName) -> Result<Option<String>, String> {
    match fs::read_to_string(file.path(dir)) {
        Ok(text) => Ok(Some(text)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Writes to a temporary file and renames it, so a crash never leaves half a file.
pub fn write(dir: &Path, file: FileName, text: &str) -> Result<(), String> {
    let attempt = || -> std::io::Result<()> {
        fs::create_dir_all(dir)?;
        let temporary = dir.join(format!("{}.json.tmp", file.stem()));
        let mut handle = fs::File::create(&temporary)?;
        handle.write_all(text.as_bytes())?;
        handle.sync_all()?;
        fs::rename(&temporary, file.path(dir))
    };
    attempt().map_err(|e| e.to_string())
}

/// Copies a bad file aside (or moves it, if it cannot be read) and returns the new path.
pub fn keep_bad_copy(dir: &Path, file: FileName) -> Result<PathBuf, String> {
    let millis = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis());
    let target = dir.join(format!("{}.bad-{millis}.json", file.stem()));
    let source = file.path(dir);
    fs::copy(&source, &target)
        .map(|_| ())
        .or_else(|_| fs::rename(&source, &target))
        .map_err(|e| e.to_string())?;
    Ok(target)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn y_s_01_files_survive_and_are_replaced() {
        let dir = tempfile::tempdir().unwrap();
        let nested = dir.path().join("not-created-yet");
        assert_eq!(read(&nested, FileName::Data), Ok(None));
        write(&nested, FileName::Data, "one").unwrap();
        write(&nested, FileName::Data, "two ☕").unwrap();
        write(&nested, FileName::Cache, "cache").unwrap();
        assert_eq!(read(&nested, FileName::Data), Ok(Some("two ☕".into())));
        assert_eq!(read(&nested, FileName::Cache), Ok(Some("cache".into())));
        assert_eq!(fs::read_dir(&nested).unwrap().count(), 2);
    }

    #[test]
    fn y_s_02_unreadable_file_is_reported_and_kept() {
        let dir = tempfile::tempdir().unwrap();
        let bytes = [0xff, 0xfe, 0x00, 0x7b];
        fs::write(dir.path().join("data.json"), bytes).unwrap();
        assert!(read(dir.path(), FileName::Data).is_err());
        let copy = keep_bad_copy(dir.path(), FileName::Data).unwrap();
        write(dir.path(), FileName::Data, "{}").unwrap();
        assert_eq!(fs::read(copy).unwrap(), bytes);
    }

    #[test]
    fn y_s_02_copy_failure_is_an_error() {
        let dir = tempfile::tempdir().unwrap();
        assert!(keep_bad_copy(dir.path(), FileName::Data).is_err());
    }
}

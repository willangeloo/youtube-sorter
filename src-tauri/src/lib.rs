//! The desktop shell: files, YouTube requests, opening links, saving an export.
//! All product logic is in TypeScript, in `src/core`.

mod files;
mod youtube;

use files::FileName;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

fn data_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn read_file(app: AppHandle, file: FileName) -> Result<Option<String>, String> {
    files::read(&data_dir(&app)?, file)
}

#[tauri::command(async)]
fn write_file(app: AppHandle, file: FileName, text: String) -> Result<(), String> {
    files::write(&data_dir(&app)?, file, &text)
}

#[tauri::command(async)]
fn keep_bad_copy(app: AppHandle, file: FileName) -> Result<String, String> {
    files::keep_bad_copy(&data_dir(&app)?, file).map(|p| p.display().to_string())
}

#[tauri::command]
async fn youtube_get(
    client: State<'_, reqwest::Client>,
    url: String,
) -> Result<youtube::Answer, String> {
    youtube::get(&client, &url).await
}

#[tauri::command(async)]
fn open_video(app: AppHandle, url: String) -> Result<(), String> {
    if !youtube::is_video_url(&url) {
        return Err("not a YouTube video address".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

/// `false` if the user cancelled.
#[tauri::command(async)]
fn save_export(app: AppHandle, name: String, text: String) -> Result<bool, String> {
    let chosen = app
        .dialog()
        .file()
        .set_file_name(name)
        .add_filter("JSON", &["json"])
        .blocking_save_file();
    let Some(path) = chosen else {
        return Ok(false);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(path, text).map_err(|e| e.to_string())?;
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        // Two copies would overwrite each other's data.
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }));
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            app.manage(youtube::client()?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_file,
            write_file,
            keep_bad_copy,
            youtube_get,
            open_video,
            save_export
        ])
        .run(tauri::generate_context!())
        .expect("the app could not start");
}

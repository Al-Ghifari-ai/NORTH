#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use reqwest::header::{HeaderMap, HeaderName, HeaderValue, ACCEPT, CONTENT_TYPE, USER_AGENT};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::process::Command;
use std::time::Duration;
use tauri::{command, AppHandle};

const GITHUB_RELEASES_API: &str = "https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases/latest";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct HttpRequestPayload {
    url: String,
    method: Option<String>,
    headers: Option<HashMap<String, String>>,
    body: Option<String>,
    timeout_ms: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct HttpResponsePayload {
    status: u16,
    ok: bool,
    body: String,
}

#[derive(Debug, Deserialize)]
struct GithubAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    html_url: String,
    body: Option<String>,
    assets: Option<Vec<GithubAsset>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct UpdateCheckResult {
    has_update: bool,
    current_version: String,
    latest_version: String,
    release_url: String,
    notes: String,
    download_url: Option<String>,
    asset_name: Option<String>,
}

fn parse_version_parts(v: &str) -> Vec<u64> {
    v.trim()
        .trim_start_matches(['v', 'V'])
        .split('.')
        .map(|part| {
            part.chars()
                .take_while(|c| c.is_ascii_digit())
                .collect::<String>()
                .parse::<u64>()
                .unwrap_or(0)
        })
        .collect()
}

fn is_newer_version(latest: &str, current: &str) -> bool {
    let a = parse_version_parts(latest);
    let b = parse_version_parts(current);
    let max_len = a.len().max(b.len());
    for i in 0..max_len {
        let av = *a.get(i).unwrap_or(&0);
        let bv = *b.get(i).unwrap_or(&0);
        if av != bv {
            return av > bv;
        }
    }
    false
}

#[command]
async fn http_request(payload: HttpRequestPayload) -> Result<HttpResponsePayload, String> {
    let timeout = Duration::from_millis(payload.timeout_ms.unwrap_or(90_000));
    let client = reqwest::Client::builder()
        .timeout(timeout)
        .build()
        .map_err(|e| format!("Gagal membuat HTTP client: {e}"))?;

    let method_str = payload.method.unwrap_or_else(|| "POST".to_string());
    let method = reqwest::Method::from_bytes(method_str.as_bytes())
        .map_err(|e| format!("Metode HTTP tidak valid: {e}"))?;

    let mut header_map = HeaderMap::new();
    if let Some(headers) = payload.headers {
        for (k, v) in headers {
            let lower_key = k.trim().to_ascii_lowercase();
            if let (Ok(name), Ok(val)) = (
                HeaderName::from_bytes(lower_key.as_bytes()),
                HeaderValue::from_str(v.trim()),
            ) {
                header_map.insert(name, val);
            }
        }
    }
    if !header_map.contains_key(CONTENT_TYPE) && payload.body.is_some() {
        header_map.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
    }

    let mut req = client.request(method, &payload.url).headers(header_map);
    if let Some(body) = payload.body {
        req = req.body(body);
    }

    let res = req
        .send()
        .await
        .map_err(|e| format!("Koneksi ke penyedia AI gagal: {e}"))?;

    let status = res.status().as_u16();
    let ok = res.status().is_success();
    let text = res
        .text()
        .await
        .map_err(|e| format!("Gagal membaca respons penyedia AI: {e}"))?;

    Ok(HttpResponsePayload {
        status,
        ok,
        body: text,
    })
}

#[command]
async fn check_app_update(current_version: String) -> Result<UpdateCheckResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!("Gagal menyiapkan updater: {e}"))?;

    let res = client
        .get(GITHUB_RELEASES_API)
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.6")
        .header(ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Tidak dapat menghubungi GitHub: {e}"))?;

    if !res.status().is_success() {
        return Err(format!("GitHub belum memiliki rilis terbaru (HTTP {}).", res.status().as_u16()));
    }

    let release: GithubRelease = res
        .json()
        .await
        .map_err(|e| format!("Gagal membaca data rilis GitHub: {e}"))?;

    let latest_clean = release.tag_name.trim().trim_start_matches(['v', 'V']).to_string();
    let has_update = is_newer_version(&latest_clean, &current_version);

    let assets = release.assets.unwrap_or_default();
    let preferred_ext = if cfg!(target_os = "windows") {
        ".exe"
    } else if cfg!(target_os = "macos") {
        ".dmg"
    } else {
        ".AppImage"
    };

    let matched = assets
        .iter()
        .find(|a| a.name.to_lowercase().ends_with(preferred_ext));

    let notes = release
        .body
        .unwrap_or_default()
        .lines()
        .take(4)
        .collect::<Vec<_>>()
        .join("\n");

    Ok(UpdateCheckResult {
        has_update,
        current_version,
        latest_version: latest_clean,
        release_url: release.html_url,
        notes,
        download_url: matched.map(|a| a.browser_download_url.clone()),
        asset_name: matched.map(|a| a.name.clone()),
    })
}

#[command]
async fn download_and_install_update(
    app: AppHandle,
    download_url: String,
    asset_name: String,
) -> Result<String, String> {
    let safe_name: String = asset_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    if safe_name.is_empty() {
        return Err("Nama file pembaruan tidak valid.".to_string());
    }

    let update_dir = std::env::temp_dir().join("north-updates");
    fs::create_dir_all(&update_dir)
        .map_err(|e| format!("Gagal menyiapkan folder unduhan: {e}"))?;
    let dest_path = update_dir.join(&safe_name);

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(300))
        .build()
        .map_err(|e| format!("Gagal membuat client unduhan: {e}"))?;

    let res = client
        .get(&download_url)
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.6")
        .send()
        .await
        .map_err(|e| format!("Gagal mengunduh pembaruan: {e}"))?;

    if !res.status().is_success() {
        return Err(format!("Unduhan gagal dengan status HTTP {}.", res.status().as_u16()));
    }

    let bytes = res
        .bytes()
        .await
        .map_err(|e| format!("Gagal membaca file pembaruan: {e}"))?;

    fs::write(&dest_path, &bytes)
        .map_err(|e| format!("Gagal menyimpan file pembaruan: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        Command::new(&dest_path)
            .spawn()
            .map_err(|e| format!("Gagal menjalankan installer pembaruan: {e}"))?;
        let app_clone = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(450));
            app_clone.exit(0);
        });
    }

    #[cfg(target_os = "macos")]
    {
        let _ = app;
        Command::new("open")
            .arg(&dest_path)
            .spawn()
            .map_err(|e| format!("Gagal membuka paket DMG pembaruan: {e}"))?;
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = app;
    }

    Ok(dest_path.to_string_lossy().to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            http_request,
            check_app_update,
            download_and_install_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running NORTH");
}

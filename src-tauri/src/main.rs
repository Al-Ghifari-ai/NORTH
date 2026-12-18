#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use reqwest::header::{HeaderMap, HeaderName, HeaderValue, ACCEPT, CONTENT_TYPE, USER_AGENT};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::Duration;
use tauri::{command, AppHandle};

const GITHUB_RELEASES_API: &str = "https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases/latest";
const GITHUB_RELEASES_LIST_API: &str = "https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases?per_page=10";
const GITHUB_RELEASES_WEB_LATEST: &str = "https://github.com/Al-Ghifari-ai/NORTH/releases/latest";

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
    #[serde(default)]
    draft: bool,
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

fn build_update_result_from_release(
    release: GithubRelease,
    current_version: String,
) -> UpdateCheckResult {
    let latest_clean = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();
    let has_update = is_newer_version(&latest_clean, &current_version);

    let assets = release.assets.unwrap_or_default();
    let preferred_ext = if cfg!(target_os = "windows") {
        ".exe"
    } else if cfg!(target_os = "macos") {
        ".dmg"
    } else {
        ".appimage"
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

    UpdateCheckResult {
        has_update,
        current_version,
        latest_version: latest_clean,
        release_url: release.html_url,
        notes,
        download_url: matched.map(|a| a.browser_download_url.clone()),
        asset_name: matched.map(|a| a.name.clone()),
    }
}

#[command]
async fn check_app_update(current_version: String) -> Result<UpdateCheckResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!("Gagal menyiapkan updater: {e}"))?;

    // Tier 1: GitHub REST API /releases/latest
    if let Ok(res) = client
        .get(GITHUB_RELEASES_API)
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.8")
        .header(ACCEPT, "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
    {
        if res.status().is_success() {
            if let Ok(release) = res.json::<GithubRelease>().await {
                return Ok(build_update_result_from_release(release, current_version));
            }
        }
    }

    // Tier 2: GitHub REST API /releases?per_page=10 (handles prereleases or untagged latest)
    if let Ok(res) = client
        .get(GITHUB_RELEASES_LIST_API)
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.8")
        .header(ACCEPT, "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
    {
        if res.status().is_success() {
            if let Ok(releases) = res.json::<Vec<GithubRelease>>().await {
                if let Some(release) = releases.into_iter().find(|r| !r.draft) {
                    return Ok(build_update_result_from_release(release, current_version));
                }
            }
        }
    }

    // Tier 3: Web redirect fallback (no GitHub API rate-limit!)
    let web_res = client
        .get(GITHUB_RELEASES_WEB_LATEST)
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.8")
        .send()
        .await
        .map_err(|e| format!("Tidak dapat menghubungi GitHub (periksa koneksi internet): {e}"))?;

    let final_url = web_res.url().to_string();
    if let Some((_, tag_raw)) = final_url.split_once("/releases/tag/") {
        let tag = tag_raw.split(['?', '#']).next().unwrap_or("").trim();
        if !tag.is_empty() {
            let latest_clean = tag.trim_start_matches(['v', 'V']).to_string();
            let has_update = is_newer_version(&latest_clean, &current_version);
            let (asset_name, download_url) = if cfg!(target_os = "windows") {
                let name = format!("NORTH-{latest_clean}-windows-x64.exe");
                let url = format!("https://github.com/Al-Ghifari-ai/NORTH/releases/download/{tag}/{name}");
                (Some(name), Some(url))
            } else if cfg!(target_os = "macos") {
                let name = format!("NORTH-{latest_clean}-macos-apple-silicon.dmg");
                let url = format!("https://github.com/Al-Ghifari-ai/NORTH/releases/download/{tag}/{name}");
                (Some(name), Some(url))
            } else {
                (None, None)
            };

            return Ok(UpdateCheckResult {
                has_update,
                current_version,
                latest_version: latest_clean,
                release_url: final_url,
                notes: String::new(),
                download_url,
                asset_name,
            });
        }
    }

    // No releases published yet -> report up to date cleanly
    Ok(UpdateCheckResult {
        has_update: false,
        current_version: current_version.clone(),
        latest_version: current_version,
        release_url: "https://github.com/Al-Ghifari-ai/NORTH/releases".to_string(),
        notes: String::new(),
        download_url: None,
        asset_name: None,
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
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.8")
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


// ============================================================================
// Official Silent CLI Integration:
//   - antigravity (`agy`)
//   - codex (`codex`)
//   - opencode (`opencode`)
//   - commandcode (`command-code` / `cmdc` on Windows / `cmd` on macOS)
// Runs completely headless with CREATE_NO_WINDOW on Windows and piped stdio
// on macOS — ZERO terminal window or console tab ever shown.
// ============================================================================

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CliStatusResult {
    installed: bool,
    logged_in: bool,
    version: String,
    binary_path: String,
    models: Vec<String>,
    message: String,
}

fn build_silent_command(program: &str, args: &[String]) -> Command {
    let is_cmd_shim = cfg!(target_os = "windows")
        && (program.to_ascii_lowercase().ends_with(".cmd")
            || program.to_ascii_lowercase().ends_with(".bat"));

    let mut cmd = if is_cmd_shim {
        let mut c = Command::new("cmd.exe");
        c.arg("/C").arg(program).args(args);
        c
    } else {
        let mut c = Command::new(program);
        c.args(args);
        c
    };

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    #[cfg(not(target_os = "windows"))]
    {
        let home = std::env::var("HOME").unwrap_or_default();
        let current_path = std::env::var("PATH").unwrap_or_default();
        let extra = format!(
            "{home}/.local/bin:{home}/.opencode/bin:{home}/.npm-global/bin:{home}/.nvm/versions/node/current/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
        );
        cmd.env("PATH", format!("{extra}:{current_path}"));
    }

    cmd.stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    cmd
}

fn user_home_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("USERPROFILE").ok().map(PathBuf::from)
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::env::var("HOME").ok().map(PathBuf::from)
    }
}

fn find_cli_binary(cli_kind: &str) -> Option<String> {
    let names: &[&str] = match cli_kind {
        "antigravity" => {
            if cfg!(target_os = "windows") {
                &["agy.exe", "agy.cmd", "agy"]
            } else {
                &["agy"]
            }
        }
        "codex" => {
            if cfg!(target_os = "windows") {
                &["codex.exe", "codex.cmd", "codex"]
            } else {
                &["codex"]
            }
        }
        "opencode" => {
            if cfg!(target_os = "windows") {
                &["opencode.exe", "opencode.cmd", "opencode"]
            } else {
                &["opencode"]
            }
        }
        "claudecode" => {
            if cfg!(target_os = "windows") {
                &["claude.exe", "claude.cmd", "claude"]
            } else {
                &["claude"]
            }
        }
        "commandcode" => {
            // IMPORTANT: NEVER look for `cmd.exe` on Windows (that's Windows Command Prompt!)
            if cfg!(target_os = "windows") {
                &["command-code.cmd", "command-code.exe", "cmdc.cmd", "cmdc.exe"]
            } else {
                &["command-code", "cmd"]
            }
        }
        _ => return None,
    };

    let mut candidate_dirs: Vec<PathBuf> = Vec::new();
    #[cfg(target_os = "windows")]
    {
        if let Ok(profile) = std::env::var("USERPROFILE") {
            candidate_dirs.push(PathBuf::from(&profile).join(".local").join("bin"));
            candidate_dirs.push(PathBuf::from(&profile).join(".opencode").join("bin"));
            candidate_dirs.push(PathBuf::from(&profile).join(".antigravity").join("bin"));
        }
        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            candidate_dirs.push(PathBuf::from(&local_app).join("Programs").join("antigravity-cli"));
            candidate_dirs.push(PathBuf::from(&local_app).join("Programs").join("codex"));
            candidate_dirs.push(PathBuf::from(&local_app).join("Programs").join("opencode"));
            candidate_dirs.push(PathBuf::from(&local_app).join("Programs").join("claude-code"));
            candidate_dirs.push(PathBuf::from(&local_app).join("Microsoft").join("WinGet").join("Links"));
        }
        if let Ok(appdata) = std::env::var("APPDATA") {
            candidate_dirs.push(PathBuf::from(&appdata).join("npm"));
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(home) = std::env::var("HOME") {
            candidate_dirs.push(PathBuf::from(&home).join(".local").join("bin"));
            candidate_dirs.push(PathBuf::from(&home).join(".opencode").join("bin"));
            candidate_dirs.push(PathBuf::from(&home).join(".npm-global").join("bin"));
            candidate_dirs.push(PathBuf::from(&home).join(".cargo").join("bin"));
        }
        candidate_dirs.push(PathBuf::from("/opt/homebrew/bin"));
        candidate_dirs.push(PathBuf::from("/usr/local/bin"));
    }

    for dir in &candidate_dirs {
        for name in names {
            let p = dir.join(name);
            if p.is_file() {
                return Some(p.to_string_lossy().to_string());
            }
        }
    }

    for name in names {
        let probe_args = vec!["--version".to_string()];
        if let Ok(out) = build_silent_command(name, &probe_args).output() {
            if out.status.success() {
                return Some((*name).to_string());
            }
        }
    }
    None
}

fn parse_cli_models_output(raw: &str) -> Vec<String> {
    let mut models = Vec::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty()
            || trimmed.starts_with('#')
            || trimmed.starts_with('-')
            || trimmed.starts_with('=')
            || trimmed.starts_with("──")
            || trimmed.to_lowercase().starts_with("model")
            || trimmed.to_lowercase().starts_with("available")
            || trimmed.to_lowercase().starts_with("provider")
        {
            continue;
        }
        if let Some(first_tok) = trimmed.split_whitespace().next() {
            let slug = first_tok.trim_matches(|c| c == ',' || c == ':' || c == '*' || c == '`' || c == '•');
            if (slug.contains('-') || slug.contains('/'))
                && slug.len() >= 4
                && slug.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.' | '/' | ':'))
                && !models.contains(&slug.to_string())
            {
                models.push(slug.to_string());
            }
        }
    }
    models
}

fn read_codex_configured_model() -> Option<String> {
    let cfg_path = user_home_dir()?.join(".codex").join("config.toml");
    let content = fs::read_to_string(cfg_path).ok()?;
    for line in content.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("model") {
            let rest = rest.trim_start();
            if let Some(val) = rest.strip_prefix('=') {
                let cleaned = val.trim().trim_matches('"').trim_matches('\'').trim();
                if !cleaned.is_empty() {
                    return Some(cleaned.to_string());
                }
            }
        }
    }
    None
}

fn cli_display_label(kind: &str) -> &'static str {
    match kind {
        "antigravity" => "Antigravity CLI (agy)",
        "codex" => "OpenAI Codex CLI (codex)",
        "opencode" => "OpenCode CLI (opencode)",
        "claudecode" => "Claude Code CLI (claude)",
        "commandcode" => "Command Code CLI (command-code / cmdc)",
        _ => "CLI",
    }
}

#[command]
async fn cli_check_status(cli_kind: String) -> Result<CliStatusResult, String> {
    let kind = cli_kind.trim().to_lowercase();
    tauri::async_runtime::spawn_blocking(move || {
        let label = cli_display_label(&kind);
        let Some(bin) = find_cli_binary(&kind) else {
            return Ok(CliStatusResult {
                installed: false,
                logged_in: false,
                version: String::new(),
                binary_path: String::new(),
                models: Vec::new(),
                message: format!("{label} belum terinstal di perangkat ini."),
            });
        };

        let ver_out = build_silent_command(&bin, &["--version".to_string()]).output().ok();
        let version = ver_out
            .as_ref()
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().lines().next().unwrap_or("").to_string())
            .unwrap_or_default();

        let mut logged_in = false;
        let mut models: Vec<String> = Vec::new();

        match kind.as_str() {
            "antigravity" => {
                let auth_out = build_silent_command(&bin, &["login".to_string(), "--status".to_string()]).output().ok();
                logged_in = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                if logged_in {
                    if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                        if m_out.status.success() {
                            models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                        }
                    }
                }
            }
            "codex" => {
                let auth_out = build_silent_command(&bin, &["login".to_string(), "status".to_string()]).output().ok();
                logged_in = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                if logged_in {
                    if let Some(cfg_model) = read_codex_configured_model() {
                        models.push(cfg_model);
                    }
                    for m in ["gpt-5.3-codex", "gpt-5.2-codex", "gpt-5.1-codex", "o4-mini"] {
                        if !models.iter().any(|x| x == m) {
                            models.push(m.to_string());
                        }
                    }
                }
            }
            "opencode" => {
                if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                    if m_out.status.success() {
                        models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                    }
                }
                let auth_out = build_silent_command(&bin, &["auth".to_string(), "list".to_string()]).output().ok();
                let auth_text = auth_out
                    .as_ref()
                    .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                    .unwrap_or_default();
                let has_auth_file = user_home_dir()
                    .map(|h| h.join(".local").join("share").join("opencode").join("auth.json").is_file())
                    .unwrap_or(false);
                logged_in = !models.is_empty() || has_auth_file || (!auth_text.is_empty() && !auth_text.to_lowercase().contains("no "));
            }
            "claudecode" => {
                let auth_out = build_silent_command(&bin, &["auth".to_string(), "status".to_string()]).output().ok();
                logged_in = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                if logged_in {
                    models = vec![
                        "sonnet".to_string(),
                        "opus".to_string(),
                        "haiku".to_string(),
                    ];
                }
            }
            "commandcode" => {
                let has_auth_file = user_home_dir()
                    .map(|h| h.join(".commandcode").join("auth.json").is_file())
                    .unwrap_or(false);
                if let Ok(m_out) = build_silent_command(&bin, &["--list-models".to_string()]).output() {
                    if m_out.status.success() {
                        models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                    }
                }
                logged_in = has_auth_file;
            }
            _ => {}
        }

        let message = if logged_in {
            if models.is_empty() {
                format!("Terhubung ({version})")
            } else {
                format!("Terhubung ({version}) · {} model terdeteksi", models.len())
            }
        } else {
            "CLI terdeteksi — klik Hubungkan Akun untuk login lewat browser.".to_string()
        };

        Ok(CliStatusResult {
            installed: true,
            logged_in,
            version,
            binary_path: bin,
            models,
            message,
        })
    })
    .await
    .map_err(|e| format!("Gagal memeriksa status CLI: {e}"))?
}

#[command]
async fn cli_login(cli_kind: String) -> Result<String, String> {
    let kind = cli_kind.trim().to_lowercase();
    tauri::async_runtime::spawn_blocking(move || {
        let bin = find_cli_binary(&kind).ok_or_else(|| {
            format!("{} belum terinstal di perangkat ini.", cli_display_label(&kind))
        })?;

        let args: Vec<String> = match kind.as_str() {
            "opencode" | "claudecode" => vec!["auth".to_string(), "login".to_string()],
            _ => vec!["login".to_string()],
        };

        let out = build_silent_command(&bin, &args)
            .output()
            .map_err(|e| format!("Gagal menjalankan proses login: {e}"))?;

        if out.status.success() {
            Ok("Login berhasil! Akun paket AI sudah terhubung.".to_string())
        } else {
            let err_text = String::from_utf8_lossy(&out.stderr).trim().to_string();
            let out_text = String::from_utf8_lossy(&out.stdout).trim().to_string();
            let detail = if !err_text.is_empty() { err_text } else { out_text };
            Err(if detail.is_empty() {
                "Login dibatalkan atau membutuhkan interaksi di browser. Silakan coba lagi.".to_string()
            } else {
                format!("Login gagal: {}", detail.chars().take(240).collect::<String>())
            })
        }
    })
    .await
    .map_err(|e| format!("Gagal menjalankan login CLI: {e}"))?
}

#[command]
async fn cli_chat(cli_kind: String, model: Option<String>, prompt: String) -> Result<String, String> {
    let kind = cli_kind.trim().to_lowercase();
    tauri::async_runtime::spawn_blocking(move || {
        let bin = find_cli_binary(&kind).ok_or_else(|| {
            format!("{} tidak ditemukan di perangkat ini.", cli_display_label(&kind))
        })?;

        let chosen_model = model.unwrap_or_default().trim().to_string();

        match kind.as_str() {
            "antigravity" => {
                let mut args: Vec<String> = Vec::new();
                if !chosen_model.is_empty() {
                    args.push("--model".to_string());
                    args.push(chosen_model);
                }
                args.push("-p".to_string());
                args.push(prompt);

                let out = build_silent_command(&bin, &args)
                    .output()
                    .map_err(|e| format!("Gagal memanggil Antigravity CLI: {e}"))?;

                if !out.status.success() {
                    let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    let out_s = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    let msg = if !err.is_empty() { err } else { out_s };
                    return Err(format!(
                        "Antigravity: {}",
                        if msg.is_empty() {
                            "Permintaan gagal. Pastikan sudah login akun Google AI.".to_string()
                        } else {
                            msg.chars().take(260).collect::<String>()
                        }
                    ));
                }

                let reply = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if reply.is_empty() {
                    return Err("Antigravity tidak mengembalikan teks jawaban.".to_string());
                }
                Ok(reply)
            }
            "opencode" => {
                let mut args: Vec<String> = vec!["run".to_string()];
                if !chosen_model.is_empty() {
                    args.push("--model".to_string());
                    args.push(chosen_model);
                }
                args.push(prompt);

                let out = build_silent_command(&bin, &args)
                    .output()
                    .map_err(|e| format!("Gagal memanggil OpenCode CLI: {e}"))?;

                if !out.status.success() {
                    let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    let out_s = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    let msg = if !err.is_empty() { err } else { out_s };
                    return Err(format!(
                        "OpenCode: {}",
                        if msg.is_empty() {
                            "Permintaan gagal. Pastikan OpenCode sudah login/terkonfigurasi.".to_string()
                        } else {
                            msg.chars().take(260).collect::<String>()
                        }
                    ));
                }

                let reply = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if reply.is_empty() {
                    return Err("OpenCode tidak mengembalikan teks jawaban.".to_string());
                }
                Ok(reply)
            }
            "claudecode" => {
                let mut args: Vec<String> = vec![
                    "-p".to_string(),
                    "--no-session-persistence".to_string(),
                ];
                if !chosen_model.is_empty() {
                    args.push("--model".to_string());
                    args.push(chosen_model);
                }
                args.push(prompt);

                let out = build_silent_command(&bin, &args)
                    .output()
                    .map_err(|e| format!("Gagal memanggil Claude Code CLI: {e}"))?;

                if !out.status.success() {
                    let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    let out_s = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    let msg = if !err.is_empty() { err } else { out_s };
                    return Err(format!(
                        "Claude Code: {}",
                        if msg.is_empty() {
                            "Permintaan gagal. Pastikan sudah login akun Claude Pro/Max.".to_string()
                        } else {
                            msg.chars().take(260).collect::<String>()
                        }
                    ));
                }

                let reply = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if reply.is_empty() {
                    return Err("Claude Code tidak mengembalikan teks jawaban.".to_string());
                }
                Ok(reply)
            }
            "commandcode" => {
                let mut args: Vec<String> = vec!["--trust".to_string()];
                if !chosen_model.is_empty() {
                    args.push("--model".to_string());
                    args.push(chosen_model);
                }
                args.push("-p".to_string());
                args.push(prompt);

                let out = build_silent_command(&bin, &args)
                    .output()
                    .map_err(|e| format!("Gagal memanggil Command Code CLI: {e}"))?;

                if !out.status.success() {
                    let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    let out_s = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    let msg = if !err.is_empty() { err } else { out_s };
                    return Err(format!(
                        "Command Code: {}",
                        if msg.is_empty() {
                            "Permintaan gagal. Pastikan sudah login Command Code.".to_string()
                        } else {
                            msg.chars().take(260).collect::<String>()
                        }
                    ));
                }

                let reply = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if reply.is_empty() {
                    return Err("Command Code tidak mengembalikan teks jawaban.".to_string());
                }
                Ok(reply)
            }
            _ => {
                // OpenAI Codex CLI headless (`codex exec --ephemeral --skip-git-repo-check -s read-only -o <tmp> -`)
                let tmp_file = std::env::temp_dir().join(format!(
                    "north-codex-reply-{}.txt",
                    std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .map(|d| d.as_millis())
                        .unwrap_or(0)
                ));

                let mut args: Vec<String> = vec![
                    "exec".to_string(),
                    "--ephemeral".to_string(),
                    "--skip-git-repo-check".to_string(),
                    "-s".to_string(),
                    "read-only".to_string(),
                    "-o".to_string(),
                    tmp_file.to_string_lossy().to_string(),
                ];
                if !chosen_model.is_empty() {
                    args.push("-m".to_string());
                    args.push(chosen_model);
                }
                args.push("-".to_string());

                let mut child = build_silent_command(&bin, &args)
                    .spawn()
                    .map_err(|e| format!("Gagal menjalankan Codex CLI: {e}"))?;

                if let Some(mut stdin) = child.stdin.take() {
                    let _ = stdin.write_all(prompt.as_bytes());
                }

                let out = child
                    .wait_with_output()
                    .map_err(|e| format!("Gagal membaca hasil Codex CLI: {e}"))?;

                let file_reply = fs::read_to_string(&tmp_file).unwrap_or_default();
                let _ = fs::remove_file(&tmp_file);

                if !out.status.success() && file_reply.trim().is_empty() {
                    let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    return Err(format!(
                        "Codex CLI: {}",
                        if err.is_empty() {
                            "Permintaan gagal. Pastikan sudah login akun ChatGPT/Codex.".to_string()
                        } else {
                            err.chars().take(260).collect::<String>()
                        }
                    ));
                }

                let reply = if !file_reply.trim().is_empty() {
                    file_reply.trim().to_string()
                } else {
                    String::from_utf8_lossy(&out.stdout).trim().to_string()
                };

                if reply.is_empty() {
                    return Err("Codex CLI tidak mengembalikan teks jawaban.".to_string());
                }
                Ok(reply)
            }
        }
    })
    .await
    .map_err(|e| format!("Gagal menjalankan CLI: {e}"))?
}


#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CliUsageResult {
    cli_kind: String,
    installed: bool,
    logged_in: bool,
    plan_label: String,
    percent_used: Option<u8>,
    headline: String,
    detail: String,
    models: Vec<String>,
    checked_at: u64,
}

fn extract_first_percent(text: &str) -> Option<u8> {
    let bytes = text.as_bytes();
    for (idx, &b) in bytes.iter().enumerate() {
        if b == b'%' && idx > 0 {
            let mut start = idx;
            while start > 0 && (bytes[start - 1].is_ascii_digit() || bytes[start - 1] == b'.') {
                start -= 1;
            }
            if start < idx {
                if let Ok(val) = text[start..idx].parse::<f64>() {
                    if (0.0..=100.0).contains(&val) {
                        return Some(val.round() as u8);
                    }
                }
            }
        }
    }
    None
}

fn count_recent_files(dir: PathBuf, max_age_secs: u64) -> usize {
    let Ok(entries) = fs::read_dir(dir) else { return 0; };
    let now = std::time::SystemTime::now();
    let mut count = 0usize;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Ok(meta) = entry.metadata() {
                if let Ok(modified) = meta.modified() {
                    if let Ok(age) = now.duration_since(modified) {
                        if age.as_secs() <= max_age_secs {
                            count += 1;
                        }
                    }
                }
            }
        } else if path.is_dir() {
            count += count_recent_files(path, max_age_secs);
        }
    }
    count
}

#[command]
async fn cli_get_usage(cli_kind: String) -> Result<CliUsageResult, String> {
    let kind = cli_kind.trim().to_lowercase();
    tauri::async_runtime::spawn_blocking(move || {
        let now_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        let plan_label = match kind.as_str() {
            "antigravity" => "Google AI Pro / Ultra",
            "codex" => "ChatGPT Plus / Pro",
            "claudecode" => "Claude Pro / Max",
            "opencode" => "OpenCode Multi-Provider",
            "commandcode" => "Command Code Open Models",
            _ => "CLI Package",
        }
        .to_string();

        let Some(bin) = find_cli_binary(&kind) else {
            return Ok(CliUsageResult {
                cli_kind: kind,
                installed: false,
                logged_in: false,
                plan_label,
                percent_used: None,
                headline: "CLI belum terinstal".to_string(),
                detail: "Unduh CLI resmi terlebih dahulu untuk menghubungkan paket ini.".to_string(),
                models: Vec::new(),
                checked_at: now_ms,
            });
        };

        let mut logged_in = false;
        let mut percent_used: Option<u8> = None;
        let mut headline = "Belum login".to_string();
        let mut detail = "Klik Hubungkan untuk login lewat browser tanpa terminal.".to_string();
        let mut models: Vec<String> = Vec::new();

        match kind.as_str() {
            "antigravity" => {
                logged_in = build_silent_command(&bin, &["login".to_string(), "--status".to_string()])
                    .output()
                    .map(|o| o.status.success())
                    .unwrap_or(false);
                if logged_in {
                    if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                        if m_out.status.success() {
                            models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                        }
                    }
                    if let Ok(u_out) = build_silent_command(&bin, &["usage".to_string()]).output() {
                        let raw = String::from_utf8_lossy(&u_out.stdout).trim().to_string();
                        percent_used = extract_first_percent(&raw);
                        let lines: Vec<&str> = raw.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
                        if !lines.is_empty() {
                            headline = lines[0].chars().take(90).collect();
                            detail = lines.get(1).copied().unwrap_or("Kuota aktif dari paket Google AI").chars().take(120).collect();
                        } else {
                            headline = "Aktif · Kuota siap dipakai".to_string();
                            detail = format!("{} model paket terdeteksi", models.len());
                        }
                    } else {
                        headline = "Aktif · Paket Google AI".to_string();
                        detail = format!("{} model paket terdeteksi", models.len());
                    }
                }
            }
            "codex" => {
                let auth_out = build_silent_command(&bin, &["login".to_string(), "status".to_string()]).output().ok();
                logged_in = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                if logged_in {
                    if let Some(cfg_model) = read_codex_configured_model() {
                        models.push(cfg_model);
                    }
                    for m in ["gpt-5.3-codex", "gpt-5.2-codex", "gpt-5.1-codex", "o4-mini"] {
                        if !models.iter().any(|x| x == m) {
                            models.push(m.to_string());
                        }
                    }
                    let sessions_7d = user_home_dir()
                        .map(|h| count_recent_files(h.join(".codex").join("sessions"), 7 * 86400))
                        .unwrap_or(0);
                    let status_line = auth_out
                        .as_ref()
                        .map(|o| String::from_utf8_lossy(&o.stdout).trim().lines().next().unwrap_or("").to_string())
                        .unwrap_or_default();
                    headline = if sessions_7d > 0 {
                        format!("Terhubung · {sessions_7d} sesi (7 hari terakhir)")
                    } else {
                        "Terhubung · Paket ChatGPT aktif".to_string()
                    };
                    detail = if !status_line.is_empty() {
                        status_line.chars().take(110).collect()
                    } else {
                        "Memakai kuota langganan ChatGPT Plus/Pro tanpa API key.".to_string()
                    };
                }
            }
            "claudecode" => {
                let auth_out = build_silent_command(&bin, &["auth".to_string(), "status".to_string()]).output().ok();
                logged_in = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                if logged_in {
                    models = vec!["sonnet".to_string(), "opus".to_string(), "haiku".to_string()];
                    let raw = auth_out
                        .as_ref()
                        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                        .unwrap_or_default();
                    let sessions_7d = user_home_dir()
                        .map(|h| count_recent_files(h.join(".claude").join("projects"), 7 * 86400))
                        .unwrap_or(0);
                    headline = if sessions_7d > 0 {
                        format!("Terhubung · {sessions_7d} aktivitas (7 hari)")
                    } else {
                        "Terhubung · Paket Claude aktif".to_string()
                    };
                    if let Ok(json_val) = serde_json::from_str::<serde_json::Value>(&raw) {
                        let email = json_val.get("email").and_then(|v| v.as_str()).unwrap_or("");
                        let sub = json_val.get("subscriptionType").and_then(|v| v.as_str()).unwrap_or("Claude Pro/Max");
                        detail = if !email.is_empty() {
                            format!("{sub} · {email}")
                        } else {
                            format!("{sub} · Siap digunakan")
                        };
                    } else {
                        detail = "Memakai kuota Claude Pro/Max tanpa API key.".to_string();
                    }
                }
            }
            "opencode" => {
                if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                    if m_out.status.success() {
                        models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                    }
                }
                let has_auth = user_home_dir()
                    .map(|h| h.join(".local").join("share").join("opencode").join("auth.json").is_file())
                    .unwrap_or(false);
                logged_in = !models.is_empty() || has_auth;
                if logged_in {
                    if let Ok(s_out) = build_silent_command(&bin, &["stats".to_string(), "--days".to_string(), "7".to_string()]).output() {
                        let raw = String::from_utf8_lossy(&s_out.stdout).trim().to_string();
                        percent_used = extract_first_percent(&raw);
                        let lines: Vec<&str> = raw.lines().map(|l| l.trim()).filter(|l| !l.is_empty() && !l.starts_with('─')).collect();
                        if !lines.is_empty() {
                            headline = lines[0].chars().take(90).collect();
                            detail = lines.get(1).copied().unwrap_or("Statistik 7 hari terakhir").chars().take(120).collect();
                        } else {
                            headline = format!("Terhubung · {} model tersedia", models.len());
                            detail = "Statistik penggunaan 7 hari siap dipantau.".to_string();
                        }
                    } else {
                        headline = format!("Terhubung · {} model tersedia", models.len());
                        detail = "Siap dipakai untuk chat & kuis.".to_string();
                    }
                }
            }
            "commandcode" => {
                let has_auth = user_home_dir()
                    .map(|h| h.join(".commandcode").join("auth.json").is_file())
                    .unwrap_or(false);
                if let Ok(m_out) = build_silent_command(&bin, &["--list-models".to_string()]).output() {
                    if m_out.status.success() {
                        models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                    }
                }
                logged_in = has_auth;
                if logged_in {
                    headline = if !models.is_empty() {
                        format!("Terhubung · {} model terbuka aktif", models.len())
                    } else {
                        "Terhubung · Command Code aktif".to_string()
                    };
                    detail = "Akun Command Code terverifikasi di ~/.commandcode/auth.json.".to_string();
                }
            }
            _ => {}
        }

        Ok(CliUsageResult {
            cli_kind: kind,
            installed: true,
            logged_in,
            plan_label,
            percent_used,
            headline,
            detail,
            models,
            checked_at: now_ms,
        })
    })
    .await
    .map_err(|e| format!("Gagal membaca usage CLI: {e}"))?
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            http_request,
            check_app_update,
            download_and_install_update,
            cli_check_status,
            cli_login,
            cli_chat,
            cli_get_usage
        ])
        .run(tauri::generate_context!())
        .expect("error while running NORTH");
}

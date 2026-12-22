#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use reqwest::header::{HeaderMap, HeaderName, HeaderValue, ACCEPT, CONTENT_TYPE, USER_AGENT};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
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
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.10")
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
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.10")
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
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.10")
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
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.6.2.10")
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
//   - claudecode (`claude`)
//   - opencode (`opencode`)
//   - commandcode (`command-code` / `cmdc` on Windows / `cmd` on macOS)
// Runs completely headless with CREATE_NO_WINDOW on Windows and piped/null stdio
// on macOS — ZERO terminal window or console tab ever shown.
// Passive startup checks use pure filesystem inspection (ZERO subprocesses!).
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

#[cfg(target_os = "windows")]
fn resolve_npm_cmd_shim(program: &str) -> Option<(String, Vec<String>)> {
    let lower = program.to_ascii_lowercase();
    if !lower.ends_with(".cmd") {
        return None;
    }
    let shim_path = PathBuf::from(program);
    let parent = shim_path.parent()?;
    let content = fs::read_to_string(&shim_path).ok()?;
    // Standard npm .cmd shims invoke `"%dp0%\node_modules\...\something.js"` via node
    for token in content.split('"') {
        let trimmed = token.trim();
        let t_lower = trimmed.to_ascii_lowercase();
        if (t_lower.ends_with(".js") || t_lower.ends_with(".mjs") || t_lower.ends_with(".cjs"))
            && (trimmed.contains("%dp0%") || trimmed.contains("%~dp0%"))
        {
            let rel = trimmed
                .replace("%dp0%\\", "")
                .replace("%dp0%/", "")
                .replace("%~dp0%\\", "")
                .replace("%~dp0%/", "")
                .replace("%dp0%", "")
                .replace("%~dp0%", "");
            let script_path = parent.join(rel.replace('/', "\\"));
            if script_path.is_file() {
                // Find node.exe beside shim or on PATH
                let local_node = parent.join("node.exe");
                let node_bin = if local_node.is_file() {
                    local_node.to_string_lossy().to_string()
                } else {
                    find_executable_on_path(&["node.exe"]).unwrap_or_else(|| "node.exe".to_string())
                };
                return Some((node_bin, vec![script_path.to_string_lossy().to_string()]));
            }
        }
    }
    None
}

fn build_silent_command_opts(
    program: &str,
    args: &[String],
    pipe_stdin: bool,
    non_interactive_env: bool,
) -> Command {
    #[cfg(target_os = "windows")]
    let mut cmd = {
        if let Some((node_bin, mut prefix_args)) = resolve_npm_cmd_shim(program) {
            prefix_args.extend(args.iter().cloned());
            let mut c = Command::new(node_bin);
            c.args(&prefix_args);
            c
        } else {
            let lower = program.to_ascii_lowercase();
            if lower.ends_with(".cmd") || lower.ends_with(".bat") {
                let mut c = Command::new("cmd.exe");
                c.arg("/C").arg(program).args(args);
                c
            } else {
                let mut c = Command::new(program);
                c.args(args);
                c
            }
        }
    };

    #[cfg(not(target_os = "windows"))]
    let mut cmd = {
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

    if non_interactive_env {
        cmd.env("CI", "1")
            .env("NO_COLOR", "1")
            .env("FORCE_COLOR", "0")
            .env("TERM", "dumb");
    }

    cmd.stdin(if pipe_stdin { Stdio::piped() } else { Stdio::null() })
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    cmd
}

fn build_silent_command(program: &str, args: &[String]) -> Command {
    build_silent_command_opts(program, args, false, true)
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

fn is_usable_binary(path: &std::path::Path) -> bool {
    if !path.is_file() {
        return false;
    }
    #[cfg(target_os = "windows")]
    {
        let lower = path.to_string_lossy().to_ascii_lowercase();
        if lower.ends_with(".exe") {
            // Verify valid Windows 32/64-bit PE ("MZ" + "PE\0\0" at e_lfanew) and non-stub size
            // so Windows NEVER pops up "Unsupported 16-Bit Application"
            let Ok(meta) = fs::metadata(path) else { return false; };
            if meta.len() < 8192 {
                return false;
            }
            let Ok(mut f) = fs::File::open(path) else { return false; };
            use std::io::{Read, Seek, SeekFrom};
            let mut dos_hdr = [0u8; 64];
            if f.read_exact(&mut dos_hdr).is_err() || dos_hdr[0..2] != [0x4D, 0x5A] {
                return false;
            }
            let pe_offset = u32::from_le_bytes([dos_hdr[60], dos_hdr[61], dos_hdr[62], dos_hdr[63]]) as u64;
            if pe_offset < 64 || pe_offset + 4 > meta.len() {
                return false;
            }
            if f.seek(SeekFrom::Start(pe_offset)).is_err() {
                return false;
            }
            let mut pe_sig = [0u8; 4];
            if f.read_exact(&mut pe_sig).is_err() || pe_sig != [0x50, 0x45, 0x00, 0x00] {
                return false;
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        use std::os::unix::fs::PermissionsExt;
        if let Ok(meta) = fs::metadata(path) {
            if meta.permissions().mode() & 0o111 == 0 {
                return false;
            }
        }
    }
    true
}

fn has_nonempty_file(path: PathBuf) -> bool {
    fs::metadata(path).map(|m| m.is_file() && m.len() > 20).unwrap_or(false)
}

fn find_executable_on_path(names: &[&str]) -> Option<String> {
    let path_var = std::env::var("PATH").unwrap_or_default();
    let sep = if cfg!(target_os = "windows") { ';' } else { ':' };
    for raw_dir in path_var.split(sep) {
        let dir_str = raw_dir.trim().trim_matches('"');
        if dir_str.is_empty() {
            continue;
        }
        let dir = PathBuf::from(dir_str);
        for name in names {
            let p = dir.join(name);
            if is_usable_binary(&p) {
                return Some(p.to_string_lossy().to_string());
            }
        }
    }
    None
}

// Pure filesystem binary lookup — NEVER spawns a subprocess or terminal window!
fn find_cli_binary(cli_kind: &str) -> Option<String> {
    let names: &[&str] = match cli_kind {
        "antigravity" => {
            if cfg!(target_os = "windows") {
                &["agy.exe", "agy.cmd"]
            } else {
                &["agy"]
            }
        }
        "codex" => {
            if cfg!(target_os = "windows") {
                &["codex.exe", "codex.cmd"]
            } else {
                &["codex"]
            }
        }
        "opencode" => {
            if cfg!(target_os = "windows") {
                &["opencode.exe", "opencode.cmd"]
            } else {
                &["opencode"]
            }
        }
        "claudecode" => {
            if cfg!(target_os = "windows") {
                &["claude.exe", "claude.cmd"]
            } else {
                &["claude"]
            }
        }
        "commandcode" => {
            // IMPORTANT: NEVER look for `cmd.exe` on Windows (that's Windows Command Prompt!)
            if cfg!(target_os = "windows") {
                &["command-code.exe", "command-code.cmd", "cmdc.exe", "cmdc.cmd"]
            } else {
                &["command-code", "cmdc"]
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
            candidate_dirs.push(PathBuf::from(&profile).join(".claude").join("local"));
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
            candidate_dirs.push(PathBuf::from(&home).join(".claude").join("local"));
            candidate_dirs.push(PathBuf::from(&home).join(".volta").join("bin"));
            candidate_dirs.push(PathBuf::from(&home).join(".bun").join("bin"));
            let nvm_root = PathBuf::from(&home).join(".nvm").join("versions").join("node");
            if let Ok(entries) = fs::read_dir(nvm_root) {
                for ent in entries.flatten() {
                    let b = ent.path().join("bin");
                    if b.is_dir() {
                        candidate_dirs.push(b);
                    }
                }
            }
        }
        candidate_dirs.push(PathBuf::from("/opt/homebrew/bin"));
        candidate_dirs.push(PathBuf::from("/usr/local/bin"));
    }

    for dir in &candidate_dirs {
        for name in names {
            let p = dir.join(name);
            if is_usable_binary(&p) {
                return Some(p.to_string_lossy().to_string());
            }
        }
    }

    find_executable_on_path(names)
}

fn has_local_cli_credentials(kind: &str) -> bool {
    let Some(h) = user_home_dir() else { return false; };
    match kind {
        "antigravity" => {
            let mut found = has_nonempty_file(h.join(".gemini").join("oauth_creds.json"))
                || has_nonempty_file(h.join(".gemini").join("google_accounts.json"))
                || has_nonempty_file(h.join(".gemini").join("antigravity-cli").join("auth.json"))
                || has_nonempty_file(h.join(".gemini").join("antigravity-cli").join("credentials.json"))
                || has_nonempty_file(h.join(".antigravity").join("auth.json"))
                || has_nonempty_file(h.join(".antigravity").join("credentials.json"))
                || has_nonempty_file(h.join(".config").join("antigravity").join("auth.json"))
                || has_nonempty_file(h.join(".config").join("antigravity").join("credentials.json"));
            #[cfg(target_os = "windows")]
            if !found {
                for env_k in ["APPDATA", "LOCALAPPDATA"] {
                    if let Ok(base_dir) = std::env::var(env_k) {
                        for sub in ["antigravity", "antigravity-cli", "gemini-cli"] {
                            let d = PathBuf::from(&base_dir).join(sub);
                            if has_nonempty_file(d.join("auth.json"))
                                || has_nonempty_file(d.join("credentials.json"))
                                || has_nonempty_file(d.join("oauth_creds.json"))
                            {
                                found = true;
                                break;
                            }
                        }
                    }
                    if found { break; }
                }
            }
            found
        }
        "codex" => has_nonempty_file(h.join(".codex").join("auth.json")),
        "claudecode" => {
            if has_nonempty_file(h.join(".claude").join(".credentials.json"))
                || has_nonempty_file(h.join(".claude").join("credentials.json"))
            {
                return true;
            }
            // Also check ~/.claude.json for oauthAccount
            if let Ok(txt) = fs::read_to_string(h.join(".claude.json")) {
                if txt.contains("oauthAccount") || txt.contains("accountUuid") {
                    return true;
                }
            }
            false
        }
        "opencode" => {
            let home_auth = has_nonempty_file(h.join(".local").join("share").join("opencode").join("auth.json"));
            #[cfg(target_os = "windows")]
            let win_auth = std::env::var("LOCALAPPDATA")
                .ok()
                .map(|la| has_nonempty_file(PathBuf::from(la).join("opencode").join("auth.json")))
                .unwrap_or(false);
            #[cfg(not(target_os = "windows"))]
            let win_auth = false;
            home_auth || win_auth
        }
        "commandcode" => has_nonempty_file(h.join(".commandcode").join("auth.json")),
        _ => false,
    }
}

fn open_url_in_browser(url: &str) {
    let clean = url.trim();
    if !(clean.starts_with("https://") || clean.starts_with("http://")) {
        return;
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = Command::new("rundll32.exe")
            .arg("url.dll,FileProtocolHandler")
            .arg(clean)
            .creation_flags(CREATE_NO_WINDOW)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open")
            .arg(clean)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let _ = Command::new("xdg-open")
            .arg(clean)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();
    }
}

fn strip_ansi(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut chars = input.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '\x1b' {
            if let Some(&'[') = chars.peek() {
                chars.next();
                for ch in chars.by_ref() {
                    if ch.is_ascii_alphabetic() {
                        break;
                    }
                }
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn extract_auth_url(line: &str) -> Option<String> {
    let clean = strip_ansi(line);
    for word in clean.split_whitespace() {
        let trimmed = word.trim_matches(|c: char| matches!(c, '"' | '\'' | '(' | ')' | '[' | ']' | '<' | '>' | ',' | ';'));
        if trimmed.starts_with("https://") || trimmed.starts_with("http://localhost") || trimmed.starts_with("http://127.0.0.1") {
            let lower = trimmed.to_ascii_lowercase();
            if lower.contains("oauth")
                || lower.contains("login")
                || lower.contains("auth")
                || lower.contains("authorize")
                || lower.contains("device")
                || lower.contains("claude.ai")
                || lower.contains("anthropic.com")
                || lower.contains("accounts.google.com")
                || lower.contains("openai.com")
            {
                return Some(trimmed.to_string());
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

fn default_cli_models(kind: &str) -> Vec<String> {
    match kind {
        "codex" => {
            let mut m = Vec::new();
            if let Some(cfg_m) = read_codex_configured_model() {
                m.push(cfg_m);
            }
            for item in ["gpt-5.3-codex", "gpt-5.2-codex", "gpt-5.1-codex", "o4-mini"] {
                if !m.iter().any(|x| x == item) {
                    m.push(item.to_string());
                }
            }
            m
        }
        "claudecode" => vec!["sonnet".to_string(), "opus".to_string(), "haiku".to_string()],
        "antigravity" => vec!["gemini-4-neon-medium".to_string(), "gemini-4-neon-high".to_string(), "gemini-4-neon-low".to_string(), "gemini-4-hydrogen-medium".to_string(), "gemini-4-hydrogen-high".to_string(), "gemini-4-carbon-medium".to_string()],
        _ => Vec::new(),
    }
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
async fn cli_check_status(cli_kind: String, passive: Option<bool>) -> Result<CliStatusResult, String> {
    let kind = cli_kind.trim().to_lowercase();
    let is_passive = passive.unwrap_or(true);
    tauri::async_runtime::spawn_blocking(move || -> Result<CliStatusResult, String> {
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

        let local_creds = has_local_cli_credentials(&kind);
        let mut logged_in = local_creds;
        let mut models: Vec<String> = if local_creds {
            default_cli_models(&kind)
        } else {
            Vec::new()
        };
        let mut version = String::new();

        // Passive mode (default): pure filesystem detection -> ZERO subprocesses, ZERO terminal popups!
        if !is_passive {
        match kind.as_str() {
            "antigravity" => {
                if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                    if m_out.status.success() {
                        let parsed = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                        if !parsed.is_empty() {
                            models = parsed;
                            logged_in = true;
                        }
                    }
                }
            }
            "codex" => {
                if !logged_in {
                    if let Ok(auth_out) = build_silent_command(&bin, &["login".to_string(), "status".to_string()]).output() {
                        if auth_out.status.success() {
                            logged_in = true;
                            models = default_cli_models("codex");
                        }
                    }
                }
            }
            "claudecode" => {
                if !logged_in {
                    if let Ok(auth_out) = build_silent_command(&bin, &["auth".to_string(), "status".to_string()]).output() {
                        if auth_out.status.success() {
                            logged_in = true;
                            models = default_cli_models("claudecode");
                        }
                    }
                }
            }
            "opencode" => {
                if logged_in {
                    if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                        if m_out.status.success() {
                            models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                        }
                    }
                }
            }
            "commandcode" => {
                if logged_in {
                    if let Ok(m_out) = build_silent_command(&bin, &["--list-models".to_string()]).output() {
                        if m_out.status.success() {
                            models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                        }
                    }
                }
            }
            _ => {}
        }

        }
        if !is_passive && logged_in {
            if let Ok(v_out) = build_silent_command(&bin, &["--version".to_string()]).output() {
                version = String::from_utf8_lossy(&v_out.stdout)
                    .trim()
                    .lines()
                    .next()
                    .unwrap_or("")
                    .to_string();
            }
        }

        let message = if logged_in {
            let v_tag = if version.is_empty() { String::new() } else { format!(" ({version})") };
            if models.is_empty() {
                format!("Terhubung{v_tag}")
            } else {
                format!("Terhubung{v_tag} · {} model terdeteksi", models.len())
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

static ACTIVE_LOGIN_STDIN: OnceLock<Mutex<HashMap<String, std::process::ChildStdin>>> = OnceLock::new();

fn active_login_stdin_map() -> &'static Mutex<HashMap<String, std::process::ChildStdin>> {
    ACTIVE_LOGIN_STDIN.get_or_init(|| Mutex::new(HashMap::new()))
}

#[command]
async fn cli_submit_login_code(cli_kind: String, code: String) -> Result<String, String> {
    let kind = cli_kind.trim().to_lowercase();
    let trimmed = code.trim().to_string();
    if trimmed.is_empty() {
        return Err("Kode verifikasi kosong.".to_string());
    }
    let mut guard = active_login_stdin_map()
        .lock()
        .map_err(|_| "Gagal mengakses sesi login aktif.".to_string())?;
    let Some(stdin) = guard.get_mut(&kind) else {
        return Err("Tidak ada proses login yang sedang menunggu kode. Klik Hubungkan terlebih dahulu.".to_string());
    };
    stdin
        .write_all(format!("{trimmed}\n").as_bytes())
        .and_then(|_| stdin.flush())
        .map_err(|e| format!("Gagal mengirim kode ke CLI: {e}"))?;
    Ok("Kode dikirim ke proses login.".to_string())
}

fn run_cli_login_with_browser(kind: &str, bin: &str, args: &[String]) -> Result<(bool, String), String> {
    use std::io::{BufRead, BufReader};
    use std::sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    };

    let mut child = build_silent_command_opts(bin, args, true, false)
        .spawn()
        .map_err(|e| format!("Gagal menjalankan proses login: {e}"))?;

    if let Some(stdin) = child.stdin.take() {
        if let Ok(mut map) = active_login_stdin_map().lock() {
            map.insert(kind.to_string(), stdin);
        }
    }

    let opened_browser = Arc::new(AtomicBool::new(false));
    let collected = Arc::new(Mutex::new(Vec::<String>::new()));

    let stdout_handle = child.stdout.take().map(|out| {
        let opened = Arc::clone(&opened_browser);
        let buf = Arc::clone(&collected);
        std::thread::spawn(move || {
            let reader = BufReader::new(out);
            for line in reader.lines().map_while(Result::ok) {
                if let Some(url) = extract_auth_url(&line) {
                    if !opened.swap(true, Ordering::SeqCst) {
                        open_url_in_browser(&url);
                    }
                }
                if let Ok(mut guard) = buf.lock() {
                    if guard.len() < 40 {
                        guard.push(line);
                    }
                }
            }
        })
    });

    let stderr_handle = child.stderr.take().map(|err| {
        let opened = Arc::clone(&opened_browser);
        let buf = Arc::clone(&collected);
        std::thread::spawn(move || {
            let reader = BufReader::new(err);
            for line in reader.lines().map_while(Result::ok) {
                if let Some(url) = extract_auth_url(&line) {
                    if !opened.swap(true, Ordering::SeqCst) {
                        open_url_in_browser(&url);
                    }
                }
                if let Ok(mut guard) = buf.lock() {
                    if guard.len() < 40 {
                        guard.push(line);
                    }
                }
            }
        })
    });

    let deadline = std::time::Instant::now() + Duration::from_secs(180);
    let mut exit_ok = false;
    loop {
        match child.try_wait() {
            Ok(Some(status)) => {
                exit_ok = status.success();
                break;
            }
            Ok(None) => {
                if std::time::Instant::now() >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    if let Ok(mut map) = active_login_stdin_map().lock() {
                        map.remove(kind);
                    }
                    return Err("Waktu login habis (180 detik). Selesaikan login di browser lalu coba lagi.".to_string());
                }
                std::thread::sleep(Duration::from_millis(200));
            }
            Err(e) => {
                if let Ok(mut map) = active_login_stdin_map().lock() {
                    map.remove(kind);
                }
                return Err(format!("Gagal memantau proses login: {e}"));
            }
        }
    }

    if let Ok(mut map) = active_login_stdin_map().lock() {
        map.remove(kind);
    }
    if let Some(h) = stdout_handle {
        let _ = h.join();
    }
    if let Some(h) = stderr_handle {
        let _ = h.join();
    }

    let detail = collected
        .lock()
        .map(|g| g.join("\n").trim().to_string())
        .unwrap_or_default();
    Ok((exit_ok, detail))
}

#[command]
async fn cli_login(cli_kind: String) -> Result<String, String> {
    let kind = cli_kind.trim().to_lowercase();
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let bin = find_cli_binary(&kind).ok_or_else(|| {
            format!("{} belum terinstal di perangkat ini.", cli_display_label(&kind))
        })?;

        let primary_args: Vec<String> = match kind.as_str() {
            "antigravity" => vec!["acp".to_string(), "--login".to_string()],
            "claudecode" => vec!["auth".to_string(), "login".to_string(), "--claudeai".to_string()],
            "opencode" => vec!["auth".to_string(), "login".to_string()],
            _ => vec!["login".to_string()],
        };

        let (mut ok, mut detail) = run_cli_login_with_browser(&kind, &bin, &primary_args)?;

        if !ok && kind == "claudecode" {
            // Fallback for older Claude Code builds without `--claudeai` flag
            if let Ok((alt_ok, alt_detail)) = run_cli_login_with_browser(&kind, &bin, &["auth".to_string(), "login".to_string()]) {
                if alt_ok || !alt_detail.is_empty() {
                    ok = alt_ok;
                    if !alt_detail.is_empty() {
                        detail = alt_detail;
                    }
                }
            }
        } else if !ok && kind == "antigravity" {
            // Fallback for Antigravity builds that use `agy login`
            if let Ok((alt_ok, alt_detail)) = run_cli_login_with_browser(&kind, &bin, &["login".to_string()]) {
                if alt_ok {
                    ok = true;
                    detail = alt_detail;
                }
            }
        }

        if ok || has_local_cli_credentials(&kind) {
            Ok("Login berhasil! Akun paket AI sudah terhubung.".to_string())
        } else {
            let clean_detail = strip_ansi(&detail).trim().to_string();
            Err(if clean_detail.is_empty() {
                "Login dibatalkan atau belum selesai di browser. Silakan coba lagi.".to_string()
            } else {
                format!("Login gagal: {}", clean_detail.chars().take(240).collect::<String>())
            })
        }
    })
    .await
    .map_err(|e| format!("Gagal menjalankan login CLI: {e}"))?
}

#[command]
async fn cli_chat(cli_kind: String, model: Option<String>, prompt: String) -> Result<String, String> {
    let kind = cli_kind.trim().to_lowercase();
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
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
                // OpenAI Codex CLI headless with resilient fallbacks across Codex v0.x builds
                let configured_model = read_codex_configured_model().unwrap_or_default();
                let requested_model = if chosen_model.is_empty() || chosen_model == configured_model {
                    None
                } else {
                    Some(chosen_model.clone())
                };

                let run_codex_once = |model_arg: Option<&str>, use_sandbox: bool| -> Result<String, String> {
                    let tmp_file = std::env::temp_dir().join(format!(
                        "north-codex-reply-{}.txt",
                        std::time::SystemTime::now()
                            .duration_since(std::time::UNIX_EPOCH)
                            .map(|d| d.as_nanos())
                            .unwrap_or(0)
                    ));
                    let mut args: Vec<String> = vec!["exec".to_string(), "--skip-git-repo-check".to_string()];
                    if use_sandbox {
                        args.push("-s".to_string());
                        args.push("read-only".to_string());
                    }
                    args.push("-o".to_string());
                    args.push(tmp_file.to_string_lossy().to_string());
                    if let Some(m) = model_arg {
                        if !m.trim().is_empty() {
                            args.push("-m".to_string());
                            args.push(m.trim().to_string());
                        }
                    }
                    args.push("-".to_string());

                    let mut cmd = build_silent_command_opts(&bin, &args, true, true);
                    cmd.current_dir(std::env::temp_dir());

                    let mut child = cmd
                        .spawn()
                        .map_err(|e| format!("Gagal menjalankan Codex CLI: {e}"))?;

                    if let Some(mut stdin) = child.stdin.take() {
                        let _ = stdin.write_all(prompt.as_bytes());
                        let _ = stdin.flush();
                        drop(stdin);
                    }

                    let out = child
                        .wait_with_output()
                        .map_err(|e| format!("Gagal membaca hasil Codex CLI: {e}"))?;

                    let file_reply = fs::read_to_string(&tmp_file).unwrap_or_default();
                    let _ = fs::remove_file(&tmp_file);

                    let stdout_reply = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    let reply = if !file_reply.trim().is_empty() {
                        file_reply.trim().to_string()
                    } else {
                        stdout_reply
                    };

                    if !reply.is_empty() && (out.status.success() || !file_reply.trim().is_empty()) {
                        return Ok(reply);
                    }

                    let raw_err = strip_ansi(&String::from_utf8_lossy(&out.stderr));
                    // Pick the LAST meaningful error lines (skipping the Codex startup header banner)
                    let tail_lines: Vec<&str> = raw_err
                        .lines()
                        .map(|l| l.trim())
                        .filter(|l| {
                            !l.is_empty()
                                && !l.starts_with("--------")
                                && !l.starts_with("OpenAI Codex ")
                                && !l.starts_with("workdir:")
                                && !l.starts_with("model:")
                                && !l.starts_with("provider:")
                                && !l.starts_with("approval:")
                                && !l.starts_with("sandbox:")
                                && !l.starts_with("reasoning ")
                                && !l.starts_with("session id:")
                        })
                        .collect();
                    let err_msg = if !tail_lines.is_empty() {
                        tail_lines.iter().rev().take(3).rev().copied().collect::<Vec<_>>().join(" · ")
                    } else {
                        raw_err.trim().chars().take(240).collect::<String>()
                    };
                    Err(if err_msg.is_empty() {
                        "Permintaan gagal. Pastikan sudah login akun ChatGPT/Codex.".to_string()
                    } else {
                        err_msg.chars().take(260).collect::<String>()
                    })
                };

                let is_quota_err = |msg: &str| -> bool {
                    let lower = msg.to_lowercase();
                    lower.contains("usage limit")
                        || lower.contains("free trial of plus")
                        || lower.contains("chatgpt.com/explore/plus")
                        || lower.contains("upgrade to plus")
                        || lower.contains("insufficient_quota")
                };

                // First try without `-s read-only` (avoids Windows sandbox failures on Codex v0.172+)
                let mut res = run_codex_once(requested_model.as_deref(), false);
                let hit_quota = res.as_ref().err().map(|e| is_quota_err(e)).unwrap_or(false);
                if !hit_quota && res.is_err() && requested_model.is_some() {
                    res = run_codex_once(None, false);
                }
                let hit_quota_2 = res.as_ref().err().map(|e| is_quota_err(e)).unwrap_or(false);
                if !hit_quota_2 && res.is_err() {
                    res = run_codex_once(None, true);
                }

                let reply = res.map_err(|e| {
                    if is_quota_err(&e) {
                        // Extract reset time if present, e.g. "try again at Dec 22nd, 2026 6:44 PM"
                        let lower = e.to_lowercase();
                        let reset_hint = if let Some(idx) = lower.find("try again at ") {
                            e[idx + 13..]
                                .split(['.', '\n'])
                                .next()
                                .unwrap_or("")
                                .trim()
                                .to_string()
                        } else {
                            String::new()
                        };
                        format!("CODEX_QUOTA_LIMIT:{reset_hint}")
                    } else {
                        format!("Codex CLI: {e}")
                    }
                })?;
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
    // Only extract a percentage from lines that explicitly report official quota/usage
    for line in text.lines() {
        let lower = line.to_lowercase();
        let is_quota_line = lower.contains("quota")
            || lower.contains("usage")
            || lower.contains("limit")
            || lower.contains("used")
            || lower.contains("remaining")
            || lower.contains("left")
            || lower.contains("kuota");
        if !is_quota_line {
            continue;
        }
        let is_remaining = lower.contains("remaining")
            || lower.contains("left")
            || lower.contains("tersisa")
            || lower.contains("sisa");
        let bytes = line.as_bytes();
        for (idx, &b) in bytes.iter().enumerate() {
            if b == b'%' && idx > 0 {
                let mut start = idx;
                while start > 0 && (bytes[start - 1].is_ascii_digit() || bytes[start - 1] == b'.') {
                    start -= 1;
                }
                if start < idx {
                    if let Ok(val) = line[start..idx].parse::<f64>() {
                        if (0.0..=100.0).contains(&val) {
                            let rounded = val.round() as u8;
                            return Some(if is_remaining { 100u8.saturating_sub(rounded) } else { rounded });
                        }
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
async fn cli_get_usage(cli_kind: String, passive: Option<bool>) -> Result<CliUsageResult, String> {
    let kind = cli_kind.trim().to_lowercase();
    let is_passive = passive.unwrap_or(true);
    tauri::async_runtime::spawn_blocking(move || -> Result<CliUsageResult, String> {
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

        let local_creds = has_local_cli_credentials(&kind);

        // PASSIVE MODE (default when opening app / Penyedia AI):
        // ZERO subprocesses spawned -> ZERO terminal windows can EVER flash or open!
        if is_passive {
            let models = if local_creds { default_cli_models(&kind) } else { Vec::new() };
            let (headline, detail) = if local_creds {
                match kind.as_str() {
                    "codex" => {
                        let sessions_7d = user_home_dir()
                            .map(|h| count_recent_files(h.join(".codex").join("sessions"), 7 * 86400))
                            .unwrap_or(0);
                        (
                            if sessions_7d > 0 {
                                format!("Terhubung · {sessions_7d} sesi (7 hari terakhir)")
                            } else {
                                "Terhubung · Paket ChatGPT aktif".to_string()
                            },
                            "Memakai kuota langganan ChatGPT Plus/Pro tanpa API key.".to_string(),
                        )
                    }
                    "claudecode" => {
                        let sessions_7d = user_home_dir()
                            .map(|h| count_recent_files(h.join(".claude").join("projects"), 7 * 86400))
                            .unwrap_or(0);
                        (
                            if sessions_7d > 0 {
                                format!("Terhubung · {sessions_7d} aktivitas (7 hari)")
                            } else {
                                "Terhubung · Paket Claude aktif".to_string()
                            },
                            "Memakai kuota Claude Pro/Max tanpa API key.".to_string(),
                        )
                    }
                    "antigravity" => (
                        "Terhubung · Paket Google AI".to_string(),
                        "Klik Segarkan Usage untuk membaca kuota terbaru.".to_string(),
                    ),
                    "opencode" => (
                        "Terhubung · OpenCode aktif".to_string(),
                        "Klik Segarkan Usage untuk membaca statistik 7 hari.".to_string(),
                    ),
                    "commandcode" => (
                        "Terhubung · Command Code aktif".to_string(),
                        "Akun terverifikasi di ~/.commandcode/auth.json.".to_string(),
                    ),
                    _ => ("Terhubung".to_string(), "Siap digunakan.".to_string()),
                }
            } else {
                (
                    "Belum login".to_string(),
                    "Klik Hubungkan untuk login lewat browser tanpa terminal.".to_string(),
                )
            };

            return Ok(CliUsageResult {
                cli_kind: kind,
                installed: true,
                logged_in: local_creds,
                plan_label,
                percent_used: None,
                headline,
                detail,
                models,
                checked_at: now_ms,
            });
        }

        // ACTIVE MODE (only when user explicitly clicks "Segarkan Usage" or finishes login on THIS provider)
        let mut logged_in = local_creds;
        let mut percent_used: Option<u8> = None;
        let mut headline = "Belum login".to_string();
        let mut detail = "Klik Hubungkan untuk login lewat browser tanpa terminal.".to_string();
        let mut models: Vec<String> = Vec::new();

        match kind.as_str() {
            "antigravity" => {
                if let Ok(m_out) = build_silent_command(&bin, &["models".to_string()]).output() {
                    if m_out.status.success() {
                        models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                    }
                }
                logged_in = !models.is_empty() || local_creds;
                if logged_in {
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
                let status_ok = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                logged_in = status_ok || local_creds;
                if logged_in {
                    models = default_cli_models("codex");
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
                let status_ok = auth_out.as_ref().map(|o| o.status.success()).unwrap_or(false);
                logged_in = status_ok || local_creds;
                if logged_in {
                    models = default_cli_models("claudecode");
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
                logged_in = !models.is_empty() || local_creds;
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
                if logged_in {
                    if let Ok(m_out) = build_silent_command(&bin, &["--list-models".to_string()]).output() {
                        if m_out.status.success() {
                            models = parse_cli_models_output(&String::from_utf8_lossy(&m_out.stdout));
                        }
                    }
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


// ============================================================================
// NORTH v0.8.0 — Instant CORS-free Updater, Native Rust PDF Extraction,
// and Live Agentic Web Search / Deep Search Tools
// ============================================================================

const GITHUB_LATEST_JSON_URL: &str =
    "https://github.com/Al-Ghifari-ai/NORTH/releases/latest/download/latest.json";

#[derive(Debug, Deserialize)]
struct LatestJsonMeta {
    version: Option<String>,
    notes: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct FastUpdateResult {
    has_update: bool,
    current_version: String,
    latest_version: String,
    release_url: String,
    notes: String,
    seamless: bool,
}

#[command]
async fn check_latest_json_fast(current_version: String) -> Result<FastUpdateResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let resp = client
        .get(GITHUB_LATEST_JSON_URL)
        .header(USER_AGENT, "NORTH-Desktop-Updater/0.8")
        .header(ACCEPT, "application/json")
        .send()
        .await
        .map_err(|e| format!("Gagal mengambil latest.json: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("latest.json HTTP {}", resp.status()));
    }

    let meta: LatestJsonMeta = resp
        .json()
        .await
        .map_err(|e| format!("JSON latest.json tidak valid: {e}"))?;

    let latest_version = meta
        .version
        .unwrap_or_default()
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();

    if latest_version.is_empty() {
        return Err("Versi kosong pada latest.json".to_string());
    }

    let has_update = is_newer_version(&latest_version, &current_version);
    let notes = meta
        .notes
        .unwrap_or_default()
        .lines()
        .take(5)
        .collect::<Vec<_>>()
        .join("\n");

    Ok(FastUpdateResult {
        has_update,
        current_version,
        latest_version,
        release_url: GITHUB_RELEASES_WEB_LATEST.to_string(),
        notes,
        seamless: true,
    })
}

#[command]
async fn extract_pdf_bytes(data_base64: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        use base64::Engine;
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(data_base64.trim())
            .map_err(|e| format!("Base64 PDF tidak valid: {e}"))?;
        let text = pdf_extract::extract_text_from_mem(&bytes)
            .map_err(|e| format!("Ekstraksi PDF native gagal: {e}"))?;
        Ok(text)
    })
    .await
    .map_err(|e| format!("Worker PDF error: {e}"))?
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct WebSearchHit {
    title: String,
    url: String,
    snippet: String,
    source: String,
}

fn decode_basic_html_entities(input: &str) -> String {
    input
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&nbsp;", " ")
}

fn strip_html_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => {
                in_tag = false;
                out.push(' ');
            }
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    decode_basic_html_entities(&out)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn percent_encode_query(q: &str) -> String {
    let mut out = String::new();
    for b in q.as_bytes() {
        match *b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*b as char);
            }
            b' ' => out.push('+'),
            other => out.push_str(&format!("%{:02X}", other)),
        }
    }
    out
}

fn percent_decode_url(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn extract_domain(url: &str) -> String {
    let trimmed = url
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_start_matches("www.");
    trimmed.split('/').next().unwrap_or("web").to_string()
}

fn parse_ddg_html(html: &str, max_results: usize) -> Vec<WebSearchHit> {
    let mut hits = Vec::new();
    let mut rest = html;
    while hits.len() < max_results {
        let Some(pos) = rest.find("class=\"result__a\"") else {
            break;
        };
        let chunk = &rest[pos..];
        let href_start = chunk.find("href=\"").map(|i| i + 6);
        let mut raw_url = String::new();
        if let Some(hs) = href_start {
            if let Some(he) = chunk[hs..].find('"') {
                raw_url = decode_basic_html_entities(&chunk[hs..hs + he]);
            }
        }
        // Unwrap DuckDuckGo uddg redirect URL if present
        let clean_url = if let Some(u_idx) = raw_url.find("uddg=") {
            let after = &raw_url[u_idx + 5..];
            let end = after.find('&').unwrap_or(after.len());
            percent_decode_url(&after[..end])
        } else if raw_url.starts_with("//") {
            format!("https:{raw_url}")
        } else {
            raw_url
        };

        let title = if let Some(gt) = chunk.find('>') {
            let after_gt = &chunk[gt + 1..];
            let end_a = after_gt.find("</a>").unwrap_or(0);
            strip_html_tags(&after_gt[..end_a])
        } else {
            String::new()
        };

        let snippet = if let Some(sp) = chunk.find("class=\"result__snippet\"") {
            let s_chunk = &chunk[sp..];
            if let Some(gt) = s_chunk.find('>') {
                let after_gt = &s_chunk[gt + 1..];
                let end_tag = after_gt
                    .find("</a>")
                    .or_else(|| after_gt.find("</div>"))
                    .unwrap_or(after_gt.len().min(360));
                strip_html_tags(&after_gt[..end_tag])
            } else {
                String::new()
            }
        } else {
            String::new()
        };

        if !title.is_empty() && clean_url.starts_with("http") {
            let source = extract_domain(&clean_url);
            hits.push(WebSearchHit {
                title,
                url: clean_url,
                snippet,
                source,
            });
        }

        let advance = (pos + 20).min(rest.len());
        rest = &rest[advance..];
    }
    hits
}

#[command]
async fn agent_web_search(query: String, max_results: Option<usize>) -> Result<Vec<WebSearchHit>, String> {
    let limit = max_results.unwrap_or(6).clamp(1, 10);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(9))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let encoded = percent_encode_query(query.trim());
    let ddg_url = format!("https://html.duckduckgo.com/html/?q={encoded}");
    if let Ok(resp) = client
        .get(&ddg_url)
        .header(
            USER_AGENT,
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .send()
        .await
    {
        if resp.status().is_success() {
            if let Ok(html) = resp.text().await {
                let hits = parse_ddg_html(&html, limit);
                if !hits.is_empty() {
                    return Ok(hits);
                }
            }
        }
    }

    // Automatic Wikipedia API fallback (id + en)
    let mut wiki_hits = Vec::new();
    for lang in ["id", "en"] {
        if wiki_hits.len() >= limit {
            break;
        }
        let wiki_url = format!(
            "https://{lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch={encoded}&srlimit={limit}&format=json"
        );
        if let Ok(resp) = client
            .get(&wiki_url)
            .header(USER_AGENT, "NORTH-Desktop-Agent/0.8")
            .send()
            .await
        {
            if let Ok(val) = resp.json::<serde_json::Value>().await {
                if let Some(arr) = val.pointer("/query/search").and_then(|v| v.as_array()) {
                    for item in arr {
                        if wiki_hits.len() >= limit {
                            break;
                        }
                        let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
                        let snippet = strip_html_tags(
                            item.get("snippet").and_then(|v| v.as_str()).unwrap_or(""),
                        );
                        if !title.is_empty() {
                            let slug = percent_encode_query(&title.replace(' ', "_"));
                            wiki_hits.push(WebSearchHit {
                                title,
                                url: format!("https://{lang}.wikipedia.org/wiki/{slug}"),
                                snippet,
                                source: format!("{lang}.wikipedia.org"),
                            });
                        }
                    }
                }
            }
        }
    }
    Ok(wiki_hits)
}

#[command]
async fn agent_fetch_page(url: String) -> Result<String, String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("http://") && !trimmed.starts_with("https://") {
        return Err("URL tidak valid".to_string());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(9))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let resp = client
        .get(trimmed)
        .header(
            USER_AGENT,
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .send()
        .await
        .map_err(|e| format!("Gagal membuka halaman: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }

    let html = resp
        .text()
        .await
        .map_err(|e| format!("Gagal membaca isi halaman: {e}"))?;

    // Remove <script> and <style> blocks coarsely before stripping tags
    let mut cleaned = String::with_capacity(html.len().min(65536));
    let mut rest = html.as_str();
    while !rest.is_empty() && cleaned.len() < 90_000 {
        let lower = rest.to_ascii_lowercase();
        let next_script = lower.find("<script");
        let next_style = lower.find("<style");
        let cut = match (next_script, next_style) {
            (Some(a), Some(b)) => Some((a.min(b), if a <= b { "</script>" } else { "</style>" })),
            (Some(a), None) => Some((a, "</script>")),
            (None, Some(b)) => Some((b, "</style>")),
            (None, None) => None,
        };
        match cut {
            Some((idx, close_tag)) => {
                cleaned.push_str(&rest[..idx]);
                let after = &lower[idx..];
                if let Some(end_idx) = after.find(close_tag) {
                    rest = &rest[idx + end_idx + close_tag.len()..];
                } else {
                    break;
                }
            }
            None => {
                cleaned.push_str(rest);
                break;
            }
        }
    }

    let text = strip_html_tags(&cleaned);
    let truncated: String = text.chars().take(8000).collect();
    Ok(truncated)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            http_request,
            check_app_update,
            download_and_install_update,
            cli_check_status,
            cli_login,
            cli_submit_login_code,
            cli_chat,
            cli_get_usage,
            check_latest_json_fast,
            extract_pdf_bytes,
            agent_web_search,
            agent_fetch_page
        ])
        .run(tauri::generate_context!())
        .expect("error while running NORTH");
}

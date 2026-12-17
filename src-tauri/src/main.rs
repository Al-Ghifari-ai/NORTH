#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use reqwest::header::{HeaderMap, HeaderName, HeaderValue, CONTENT_TYPE};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Duration;
use tauri::command;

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
            if let (Ok(name), Ok(val)) = (
                HeaderName::from_bytes(k.as_bytes()),
                HeaderValue::from_str(&v),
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

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![http_request])
        .run(tauri::generate_context!())
        .expect("error while running NORTH");
}

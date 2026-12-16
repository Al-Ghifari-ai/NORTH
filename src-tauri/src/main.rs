#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use reqwest::header::{HeaderMap, HeaderName, HeaderValue, CONTENT_TYPE};
use serde::Deserialize;
use std::collections::HashMap;
use std::time::Duration;
use tauri::command;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProxyRequest {
    url: String,
    method: String,
    headers: HashMap<String, String>,
    body: Option<String>,
    timeout_ms: Option<u64>,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ProxyResponse {
    status: u16,
    body: String,
}

#[command]
async fn http_request(request: ProxyRequest) -> Result<ProxyResponse, String> {
    let timeout_ms = request.timeout_ms.unwrap_or(60_000).clamp(1_000, 180_000);
    let mut headers = HeaderMap::new();
    if !request.headers.iter().any(|(key, _)| key.eq_ignore_ascii_case("content-type")) {
        headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
    }
    for (key, value) in &request.headers {
        if let (Ok(name), Ok(value)) = (
            key.parse::<HeaderName>(),
            HeaderValue::from_str(value),
        ) {
            headers.insert(name, value);
        }
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(timeout_ms))
        .build()
        .map_err(|error| format!("Backend tidak bisa dibuat: {error}"))?;
    let method = request
        .method
        .parse::<reqwest::Method>()
        .map_err(|error| format!("Method HTTP tidak valid: {error}"))?;
    let mut builder = client.request(method, &request.url).headers(headers);
    if let Some(body) = request.body.as_deref().filter(|body| !body.is_empty()) {
        builder = builder.body(body.to_owned());
    }
    let response = builder
        .send()
        .await
        .map_err(|error| format!("Backend tidak bisa menjangkau endpoint: {error}"))?;
    let status = response.status().as_u16();
    let body = response
        .text()
        .await
        .map_err(|error| format!("Respons endpoint tidak bisa dibaca: {error}"))?;
    Ok(ProxyResponse { status, body })
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![http_request])
        .run(tauri::generate_context!())
        .expect("error while running Ridge");
}

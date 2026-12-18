# NORTH v0.6.2.8

AI connectivity overhaul, silent CLI package integrations, and in-app provider usage monitoring release for **NORTH — Personal AI Learning Platform** (Windows x64 & macOS Apple Silicon).

## ✨ What's New in v0.6.2.8

- **Live Auto-Model Discovery & Self-Healing Fallback**: Replaced static model checks with live `/models` discovery across all 12 API and local/router providers (OpenAI, Claude, Gemini, DeepSeek, OpenRouter, Mistral, NVIDIA NIM, Kimi, GLM, Ollama, LM Studio, and Custom / 9Router), automatically switching to an active model whenever a saved or default model returns `404` or `410`.
- **5 Official Silent CLI Integrations (No API Key, No Terminal Window)**: Added native browser-login CLI support for **Codex** (ChatGPT Plus/Pro), **Claude Code** (Claude Pro/Max), **Antigravity** (Google AI Pro/Ultra), **OpenCode**, and **Command Code**—running completely headless with `CREATE_NO_WINDOW` on Windows and piped stdio on macOS so no terminal window ever appears.
- **New Minimalist In-App AI Providers & Usage Hub**: Clicking **AI Provider** inside the app now opens a dedicated, fully animated editorial workspace tab (keeping the sidebar visible) with live animated SVG quota rings, 7-day usage/session summaries for CLI packages, and an inline API Key & Router manager.
- **3-Tier Resilient Auto-Updater**: Fixed false update-check failures by chaining GitHub REST API `/releases/latest`, `/releases?per_page=10`, and a rate-limit-free web redirect fallback, while surfacing exact error messages when offline.
- **Updated Documentation**: Refreshed `README.md` for `v0.6.2.8`.

## 📥 Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.2.8-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.2.8-macos-apple-silicon.dmg` | DMG installer |

> **macOS Note:** CI builds are currently unsigned. If macOS Gatekeeper blocks the first launch, run:
> ```bash
> xattr -d com.apple.quarantine /Applications/NORTH.app
> ```
> or open it via **System Settings → Privacy & Security → Open Anyway**.

## 🔄 Auto-Update
Existing **NORTH v0.6.2.5 / v0.6.2.6 / v0.6.2.7** users will automatically receive an in-app update notification once this release is published.

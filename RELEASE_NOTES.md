# NORTH v0.6.5

Release of **NORTH — Personal AI Learning Platform** for Windows (x64) and macOS (Apple Silicon M-Series).

## ✨ What's New in v0.6.5

- **Fixed White Screen on Startup**: Resolved a module-level `ReferenceError` in `src/i18n.js` (`DICT` vs `STRINGS`) that prevented React from mounting, and added a root `ErrorBoundary` + startup crash shield.
- **Fixed Windows & macOS Build Compilation**: Fixed an unescaped newline character literal in `src-tauri/src/main.rs` and streamlined GitHub Actions workflows to build cleanly on release tags without redundant branch builds.
- **Fixed Stuck "Thinking" Indicator & Dynamic User Progress**: Cleared the stuck `"NORTH sedang menyusun jawaban…"` indicator after AI replies and removed hardcoded `Artificial Intelligence` defaults from Progres Belajar.
- **Inline Composer Attachments & Bottom AI Action Bar**: Attached images, files, and folders now render cleanly inside the chat input box, and every AI card includes a bottom icon action bar (👍/👎, copy, save, retry, delete).
- **Configurable In-Chat Quizzes (Min. 10 Questions)**: Clicking **Buat Kuis** opens a Liquid Glass setup modal (min. 10 questions, customizable topic & difficulty) and inserts the quiz directly into the active chat.

## 📦 Downloads

| Platform | File | Type |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.5-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.5-macos-apple-silicon.dmg` | DMG installer |

> Download directly from the **Assets** section below.

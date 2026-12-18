# NORTH v0.6.3.1

Gemini-style floating Liquid Glass sidebar, post-update What's New pop-up, chat attachments (images, files, folders), Retry & Stop AI controls, 9Router SSE streaming fix, automatic connection test on provider switch, new learning styles, profile language sync, and sharper Dark Mode readability over custom backgrounds for **NORTH — Personal AI Learning Platform** (Windows x64 & macOS Apple Silicon).

## ✨ What's New in v0.6.3.1

- **Gemini-Style Floating Liquid Glass Sidebar**: Redesigned the left sidebar into a sleek, compact floating Liquid Glass panel with playful spring click animations, keeping only Logo, Expand/Collapse, **New Chat**, **Progress**, **Saved Materials**, and **Chat History** up top, **Profile** & **Settings** at the bottom, and moving **AI Providers** & **Local Data** neatly inside **Settings**.
- **Post-Update "What's New" Pop-Up**: Automatically welcomes you right after installing a new version with a clean, minimalist Liquid Glass changelog pop-up.
- **Attach Images, Files, or Folders + Retry & Stop AI**: Attach images, text/code files, or entire folders directly from the chat composer, regenerate any AI response (or failed message) with an animated **Retry** icon, and cancel slow generations instantly with a pulsing **Stop AI** button.
- **Fixed Custom / 9Router SSE Streaming (`data: {...}`)**: Added full Server-Sent Events (SSE) fallback parsing in `providers.js` so 9Router and streaming-only OpenAI-compatible proxies work seamlessly without JSON parse errors.
- **Auto-Test on Provider Switch ("Pakai")**: Removed the manual **Test Connection** step — clicking **Use / Pakai** on Antigravity, Codex, or any provider automatically verifies connectivity, syncs models, and switches cleanly.
- **Refined `Style` Menu (Liquid Glass) & Profile Language Sync**: Renamed **Tutor Style** to **Style** with 5 curated modes (**Practice**, **Step by Step**, **Concise**, **Analogy**, **Deep Research**) using a sliding Liquid Glass active pill; fixed stored learning-profile values so switching languages leaves zero leftover foreign strings.
- **Resume Topic Progress & Sharper Dark Mode Readability**: Opening an already-started topic from **Progress** resumes your existing conversation without restarting the lesson; removed the app icon from the `NORTH · Tutor AI` header and boosted Dark Mode frosted contrast so chat stays crisp over any custom wallpaper.
- **Seamless In-App Auto-Updater (`tauri-plugin-updater`)**: Added signed in-place background updates and automatic app relaunch so future NORTH updates install right inside the app without re-running the installer wizard or touching your local data.
- **Updated Documentation**: Refreshed `README.md` for `v0.6.3.1`.

## 📥 Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.3.1-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.3.1-macos-apple-silicon.dmg` | DMG installer |

> **macOS Note:** the updater artifact is signed, but the installer itself is not notarized. If macOS Gatekeeper blocks the first launch, run:
> ```bash
> xattr -d com.apple.quarantine /Applications/NORTH.app
> ```
> or open it via **System Settings → Privacy & Security → Open Anyway**.

## 🔄 Auto-Update
Existing **NORTH v0.6.3** users will automatically receive an in-app update notification once this release is published.

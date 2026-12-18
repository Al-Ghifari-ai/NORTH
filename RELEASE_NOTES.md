# NORTH v0.6.2.9.1

Native 8K separated Welcome Hero, Welcome language selector, crystal-clear Dark Mode Liquid Glass, full 10-language localization, Antigravity OAuth code paste, and Codex CLI chat/test fixes for **NORTH — Personal AI Learning Platform** (Windows x64 & macOS Apple Silicon).

## ✨ What's New in v0.6.2.9.1

- **Native 8K Separated Welcome Screen (`7680×4320`) + Language Picker**: Replaced the flattened welcome image with untouched byte-for-byte 8K background (`north_background_only_8k.png`) and transparent 8K typography overlay (`north_typography_8k.png`) with smooth rise-in and luminous glow animation, plus a bottom-right Liquid Glass language switcher right on the Welcome screen.
- **Fixed Codex CLI Chat & Connection Test**: Added resilient `codex exec` fallbacks (running in temp working directory, auto-falling back to configured default model and non-ephemeral mode) and real tail error extraction so Codex works cleanly for both **Test Connection** and live chat.
- **Antigravity Browser OAuth Code Input + Custom Liquid Glass Model Picker**: Added an inline verification code paste box (`cli_submit_login_code`) when connecting CLI packages that display a browser code, replaced native OS `<select>` dropdowns with a custom animated Liquid Glass model selector, and expanded Antigravity model variants (`low` / `medium` / `high`).
- **Full 10-Language Localization**: Translated **AI Providers & Usage**, **Learning Compass**, explorer ranks, and background controls across all 10 supported languages (Indonesian, English, Japanese, Korean, Chinese, Spanish, French, German, Arabic, Portuguese) with zero mixed-language labels.
- **Crystal-Clear Obsidian Liquid Glass in Dark Mode**: Removed the muddy dark-slate haze on Dark Mode cards and background overlay so Dark Mode matches Light Mode's crisp, luminous Liquid Glass clarity.
- **Updated Documentation**: Refreshed `README.md` for `v0.6.2.9.1`.

## 📥 Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.2.9.1-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.2.9.1-macos-apple-silicon.dmg` | DMG installer |

> **macOS Note:** CI builds are currently unsigned. If macOS Gatekeeper blocks the first launch, run:
> ```bash
> xattr -d com.apple.quarantine /Applications/NORTH.app
> ```
> or open it via **System Settings → Privacy & Security → Open Anyway**.

## 🔄 Auto-Update
Existing **NORTH v0.6.2.8 / v0.6.2.9** users will automatically receive an in-app update notification once this release is published.

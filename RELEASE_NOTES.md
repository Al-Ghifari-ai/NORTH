# NORTH v0.6.2.9

Apple-inspired Liquid Glass UI redesign, playful sidebar animations, custom local backgrounds, inline explanation + quiz, and hardened Windows & macOS CLI stability for **NORTH — Personal AI Learning Platform**.

## ✨ What's New in v0.6.2.9

- **Liquid Glass UI System (Light + Dark Mode Parity)**: Upgraded cards, sidebar, floating composer, user bubbles, `+ Chat baru`, quiz cards, and action pills with refractive Liquid Glass (`blur(28px) saturate(210%)`, layered specular rim highlights, and fluid spring hover sheen) in both Light Mode and smoked-sapphire Dark Mode.
- **Unified Glass Chat & Controls**: Replaced jarring solid-black user bubbles, `+ Chat baru`, and primary action buttons in Light Mode with luminous frosted-white glass matching NORTH's sky-and-glass design, alongside cohesive smoked-obsidian glass styling in Dark Mode.
- **Bespoke Akun Saya & Profil Belajar Redesign**: Replaced the generic avatar square and list layout with an editorial **Alpine Studio Passport** (custom geometric mountain medallion with direct click-to-upload photo & Explorer rank) and a **Learning Blueprint** studio view.
- **Custom Local Background Image**: Added a local image uploader and one-click reset inside **Pengaturan → Tampilan** so you can personalize NORTH's workspace wallpaper with any photo from your device.
- **Playful Sidebar Animations & Smart `+ Chat baru`**: Added springy icon bounce and smooth tab-entrance animations across Profil Belajar, Progres, Saved Materials, Akun Saya, and Penyedia AI; clicking `+` / `Chat baru` from another tab now returns to your active chat first, and clicking again starts a fresh chat.
- **Explanation + Interactive Quiz in One Turn**: Asking NORTH to learn a topic now delivers the structured explanation first and renders an interactive multiple-choice quiz right below it in the same response.
- **Hardened Windows & macOS CLI Detection (Zero Terminal Popups)**: Full Windows PE32/PE64 (`MZ` + `PE\0\0`) binary validation, macOS executable-bit & NVM/Volta/Bun path discovery, 100% passive zero-subprocess startup checks, and automatic silent browser OAuth launch (`claude auth login --claudeai`, `agy acp --login`).
- **Updated Documentation**: Refreshed `README.md` for `v0.6.2.9`.

## 📥 Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.2.9-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.2.9-macos-apple-silicon.dmg` | DMG installer |

> **macOS Note:** CI builds are currently unsigned. If macOS Gatekeeper blocks the first launch, run:
> ```bash
> xattr -d com.apple.quarantine /Applications/NORTH.app
> ```
> or open it via **System Settings → Privacy & Security → Open Anyway**.

## 🔄 Auto-Update
Existing **NORTH v0.6.2.7 / v0.6.2.8** users will automatically receive an in-app update notification once this release is published.

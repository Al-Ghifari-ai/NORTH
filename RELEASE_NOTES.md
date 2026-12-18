# NORTH v0.6.2.10

True 3-layer 8K Welcome cloud occlusion, 14-day structured learning syllabus, locked one-attempt quizzes with praise & full answer analysis, Antigravity connected status & CLI usage tracking, Codex CLI fix, and playful animations for **NORTH — Personal AI Learning Platform** (Windows x64 & macOS Apple Silicon).

## ✨ What's New in v0.6.2.10

- **3-Layer 8K Welcome Cloud Occlusion (`7680×4320`)**: Added a native 8K foreground cloud layer (`north_clouds_front_8k.png`) above `north_typography_8k.png` while keeping both original 8K assets byte-for-byte untouched, so **NORTH** smoothly rises from behind the clouds just like the reference artwork, paired with a cleaner Welcome language switcher.
- **14-Day Structured Curriculum & 3-Stage Teaching Flow**: Starting a new topic now builds a complete **14-day (2-week) daily syllabus** matched to your daily study target (e.g., 30 min/day) with bullet points + concise details before diving into lessons; lessons teach thoroughly with detailed real-world examples first and **offer** a quiz instead of auto-triggering one, with strict language locking across all 10 supported languages.
- **Locked One-Attempt Quizzes + Praise & Answer Analysis**: Completed quizzes are permanently locked (no infinite retries), display an encouraging localized praise badge (`Luar biasa!`, `Bagus!`, `Terus semangat!`), and show a full per-question **Answer Analysis** with your choice, correct answer, and explanation.
- **Realistic 14-Day Progress Pacing**: Progress no longer jumps prematurely on initial syllabus planning (`+0%` on roadmap setup, `+1%` per lesson turn, and `+2%`–`+5%` per completed quiz).
- **Antigravity Connected Checkmark, Live CLI Usage & Codex CLI Fix**: Passing **Test Connection** or logging in immediately lights up and persists the green connected checkmark, displays live CLI session/usage counts, localizes status banners across all 10 languages, and fixes `codex exec` on Windows so Codex chats and tests cleanly.
- **Playful Springy Micro-Animations**: Upgraded hover/click spring physics on Welcome CTA, Language Picker, Sidebar icons, Quiz options, and Quiz completion praise.
- **Updated Documentation**: Refreshed `README.md` for `v0.6.2.10`.

## 📥 Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.2.10-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.2.10-macos-apple-silicon.dmg` | DMG installer |

> **macOS Note:** CI builds are currently unsigned. If macOS Gatekeeper blocks the first launch, run:
> ```bash
> xattr -d com.apple.quarantine /Applications/NORTH.app
> ```
> or open it via **System Settings → Privacy & Security → Open Anyway**.

## 🔄 Auto-Update
Existing **NORTH v0.6.2.8 / v0.6.2.9 / v0.6.2.9.1** users will automatically receive an in-app update notification once this release is published.

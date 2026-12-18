# NORTH v0.6.3

Study-only progress & active-time tracking, playful off-topic auto-detection with 20 friendly reminders, mandatory provider & onboarding setup with real AI profile analysis, full 11-language Welcome/Onboarding/Quiz sync (including Italian), chat rename & sidebar reordering, Antigravity OAuth code paste box, honest CLI usage display, Codex free-plan limit clarity, topic auto-start, and fixed local custom backgrounds for **NORTH — Personal AI Learning Platform** (Windows x64 & macOS Apple Silicon).

## ✨ What's New in v0.6.3

- **Study-Only Progress + Playful Off-Topic Auto-Detect (20 Reminders)**: Casual chatting or venting no longer inflates learning progress (`+0%`) or study time. When a message drifts outside your study topic, NORTH still chats warmly while showing a playful *Casual Chat* pill and one of 20 rotating friendly reminders to resume studying.
- **Accurate Active Study Time Only**: Removed the idle background timer — study time now counts only real active learning exchanges with the AI and actual quiz completion duration.
- **Mandatory Provider & Onboarding + Real AI Analysis**: Removed skip buttons on AI Provider setup and Onboarding so every user completes setup first; finishing onboarding immediately hands all your exact answers to the AI to generate a personalized profile analysis and detailed 14-day study schedule in a fresh chat (zero hallucination).
- **11-Language Sync From Welcome to Quiz (Now Including Italian)**: Fixed the Welcome Screen language picker so selecting Indonesian, English, Japanese, Korean, Chinese, Spanish, French, German, **Italian**, Arabic, or Portuguese immediately applies across Welcome, Provider Setup, Onboarding questions, Chat, and Quizzes.
- **Rename Active Chats & Reorder Sidebar Conversations**: Rename any ongoing chat from the top bar or sidebar (double-click or pencil button) and move chats up/down directly in the sidebar.
- **Antigravity OAuth Code Paste Box + Honest CLI Usage + Codex Plan Clarity**: Added an always-accessible browser OAuth code paste box on both Initial Setup and Providers Hub so Antigravity connects and detects models smoothly; removed fabricated quota percentages in favor of verified local NORTH usage counts; and added clear localized explanations when a Codex CLI account hits its Free-plan/usage limit.
- **Auto-Start Topic Curriculum & Fixed Custom Local Background**: Clicking **Open** on any learning topic (AI, Math, Psychology, etc.) automatically prompts the AI to generate its detailed 14-day syllabus & Day 1 lesson; fixed custom local wallpaper application with instant preview and a one-click **Restore Default Background** button.
- **Updated Documentation**: Refreshed `README.md` for `v0.6.3`.

## 📥 Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.3-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.3-macos-apple-silicon.dmg` | DMG installer |

> **macOS Note:** CI builds are currently unsigned. If macOS Gatekeeper blocks the first launch, run:
> ```bash
> xattr -d com.apple.quarantine /Applications/NORTH.app
> ```
> or open it via **System Settings → Privacy & Security → Open Anyway**.

## 🔄 Auto-Update
Existing **NORTH v0.6.2.x** users will automatically receive an in-app update notification once this release is published.

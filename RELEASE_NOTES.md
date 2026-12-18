# NORTH v0.6.3.2

Release of **NORTH — Personal AI Learning Platform** for Windows (x64) and macOS (Apple Silicon M-Series).

## ✨ What's New in v0.6.3.2

- **Fixed Stuck "Thinking" Indicator After AI Replies**: Resolved a `reqId` reference bug in auto-started learning chats that kept `"NORTH sedang menyusun jawaban…"` and the Stop button active even after the AI had finished answering.
- **Dynamic User-Driven Progress Topics**: Removed hardcoded `Artificial Intelligence` / `Machine Learning` defaults from Progres Belajar and initial state. Legacy unchosen default AI entries are cleaned up automatically, and Mountain milestones now adapt dynamically to the subject the learner actually chooses and studies.
- **Inline Composer Attachments**: Attached images (with rounded thumbnail previews), files, and folders now sit cleanly **inside** the chat input box above the text field instead of floating outside.
- **Minimalist Bottom AI Action Bar**: Every AI response now includes a clean icon action bar at the bottom for rating (👍 / 👎), copying, saving, retrying/restarting, and deleting/canceling the response.
- **Configurable In-Chat Quizzes (Min. 10 Questions)**: Clicking **Buat Kuis** now opens a Liquid Glass Quiz Setup modal where users configure topic, question count (minimum 10, presets 10/15/20 or custom up to 30), and difficulty — and generates the quiz directly inside the **current ongoing chat** instead of opening a new chat.
- **Seamless In-App Auto-Updater**: Preserved Tauri 2 signed in-app auto-updating (`latest.json` + `.sig`) for zero-friction updates on Windows and macOS.

## 📦 Downloads

| Platform | File | Type |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.3.2-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.3.2-macos-apple-silicon.dmg` | DMG installer |

> Download directly from the **Assets** section below.

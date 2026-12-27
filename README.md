<div align="center">

<img src="docs/banner.jpg" alt="NORTH — Personal AI Learning Platform" width="100%" />

<br/>

[![Version](https://img.shields.io/badge/version-0.7.5-2563eb?style=flat-square&labelColor=0b1220)](https://github.com/Al-Ghifari-ai/NORTH/releases/latest)
[![Platform](https://img.shields.io/badge/Windows%20x64%20%7C%20macOS%20Apple%20Silicon-0b1220?style=flat-square&logo=apple&logoColor=white)](https://github.com/Al-Ghifari-ai/NORTH/releases/latest)
[![Stack](https://img.shields.io/badge/Tauri%202%20%C2%B7%20Rust%20%C2%B7%20React%2018%20%C2%B7%20Vite-0f766e?style=flat-square)](package.json)
[![Languages](https://img.shields.io/badge/UI%20languages-11-7c3aed?style=flat-square)](src/i18n.js)
[![Providers](https://img.shields.io/badge/AI%20providers-17%2B-f59e0b?style=flat-square)](src/providers.js)

**The personal AI learning universe — local-first, BYOK, beautifully glassy.**

[**Download for Windows / macOS**](https://github.com/Al-Ghifari-ai/NORTH/releases/latest) &nbsp;·&nbsp;
[Release Notes](RELEASE_NOTES.md) &nbsp;·&nbsp;
[Report an Issue](https://github.com/Al-Ghifari-ai/NORTH/issues)

</div>

---

## 🧭 What is NORTH?

NORTH turns "I want to learn *X*" into a structured journey. Ask for a **14-day roadmap**,
learn each day with an AI tutor that explains with real-world examples, lock it in with an
**in-chat quiz**, then watch your progress **climb a mountain** — all inside a native
desktop app that keeps your keys, chats and progress **on your own machine**.

No account. No cloud backend. Just you, your provider of choice, and the climb.

## 📸 Screenshots

<img src="docs/screenshots/chat.jpg" alt="NORTH chat — AI tutor replying with a structured study plan" width="100%" />
<p align="center"><sub><b>AI Tutor Chat</b> — a 3-stage mentor: build the roadmap → teach the lesson → quiz you on it.</sub></p>

<br/>

| <img src="docs/screenshots/progress.jpg" alt="Mountain progress" width="100%" /> | <img src="docs/screenshots/quiz.jpg" alt="In-chat quiz" width="100%" /> |
| :---: | :---: |
| **Mountain Progress** — real study minutes, streaks & quiz accuracy | **In-Chat Quizzes** — instant feedback with per-question explanations |
| <img src="docs/screenshots/saved.jpg" alt="Saved materials" width="100%" /> | <img src="docs/screenshots/providers.jpg" alt="AI providers" width="100%" /> |
| **Saved Materials** — bookmark answers, export to PDF / Markdown, mind map | **17+ Providers** — BYOK API keys & CLI subscriptions in one place |
| <img src="docs/screenshots/settings.jpg" alt="Settings" width="100%" /> | <img src="docs/screenshots/account.jpg" alt="My Account & Learning Profile" width="100%" /> |
| **Liquid Glass Settings** — light / dark / system, 4K–8K wallpapers | **Account & Learning Profile** — topics, level, daily target, style |

<br/>

<p align="center">
  <img src="docs/screenshots/welcome.jpg" alt="NORTH welcome screen" width="92%" />
  <br/>
  <sub><b>Welcome</b> — a calm, atmospheric start. Then straight into learning.</sub>
</p>

## ✨ Features

| | Feature | What you get |
| :---: | --- | --- |
| 🗺️ | **3-Stage AI Mentor** | Personalized **14-day syllabus** → lesson with concrete examples → interactive quiz when you're ready. |
| 🏔️ | **Dynamic Mountain Progress** | Real study time, quiz accuracy and climbing milestones tied strictly to the subjects *you* study. The mountain scenery follows your local time of day — **sunrise, day, or starry night** (click to preview). |
| 📝 | **In-Chat Quizzes** | **10–30 question** quizzes right inside the conversation, with difficulty control, one-attempt locking, answer explanations and a confetti finish. |
| 🌐 | **Agentic Learning** | Toggle **Web Search** or **Deep Search** (multi-source, with inline citations) straight from the composer — and auto-create **NORTH Agent Skills** from chat (`create skill …`) or the Skills menu. |
| 🔌 | **17+ AI Providers** | BYOK API keys, local routers and CLI subscriptions: **Antigravity**, **Codex**, **Claude Code**, **OpenCode**, **Command Code**, **OpenAI**, **Claude**, **Gemini**, **DeepSeek**, **OpenRouter**, **Mistral**, **NVIDIA**, **Kimi**, **GLM**, **Ollama**, **LM Studio** or **Custom**. Stored locally. |
| 📎 | **Multimodal Chat** | Attach images, PDFs, documents, spreadsheets or whole folders. PDFs are extracted natively in Rust (`pdf-extract`), with `pdfjs-dist` and rendered-page fallback for scanned files. |
| 🃏 | **Saved Materials & Flashcards** | Bookmark any answer, export it to **PDF / Markdown**, generate a **mind map**, or turn it into spaced-repetition flashcards. |
| ⏱️ | **Focus Timer** | A Liquid Glass timer with a gentle two-tone chime that logs your study minutes to the right topic. |
| 🎨 | **Liquid Glass UI** | A clean macOS-inspired glass interface, a unified sidebar, light & dark themes and custom **4K / 8K wallpapers** rendered at full resolution. |
| 🌍 | **11 Languages** | English, Bahasa Indonesia, 日本語, 한국어, 中文, Español, Français, Deutsch, Italiano, العربية, Português — with RTL support. |
| ⚡ | **Instant, Signed Auto-Updates** | Native Rust update check (`reqwest` → `latest.json` in ~300 ms) plus signed Tauri updates — no data lost. |

## 📦 Download

| Platform | Installer | Requirements |
| --- | --- | --- |
| **Windows (x64)** | [`NORTH-0.7.5-windows-x64.exe`](https://github.com/Al-Ghifari-ai/NORTH/releases/latest) | Windows 10 / 11 (64-bit) |
| **macOS (Apple Silicon)** | [`NORTH-0.7.5-macos-apple-silicon.dmg`](https://github.com/Al-Ghifari-ai/NORTH/releases/latest) | macOS 13+ (M1 – M4) |

> Signed releases with auto-update. Every build is produced by GitHub Actions for both platforms.

## 🛠️ Build from Source

```bash
# 1. Install dependencies
npm install

# 2. Desktop dev mode (Tauri 2 + Vite hot reload)
npm run tauri dev

# 3. Production installers
npm run tauri build
```

<details>
<summary><b>Requirements & project layout</b></summary>
<br/>

- **Node.js 18+**, npm
- **Rust stable** + Tauri 2 toolchain (see [Tauri prerequisites](https://tauri.app/start/prerequisites/))
- **Windows**: WebView2 (preinstalled on Windows 11) · **macOS**: Xcode Command Line Tools

```
src/            React 18 UI — App.jsx, ProvidersHub.jsx, QuizCard.jsx, i18n.js, prompts.js, …
src-tauri/      Rust backend — Tauri 2, PDF extraction, native update check, assets
public/         Logo, mountain scenery, wallpapers
docs/           README assets (banner + screenshots)
```

</details>

## 🔐 Privacy & Local-First

NORTH has **no central backend**. Your API keys, CLI sessions, learning profile, chat
history, attachments, flashcards and progress stay on your own computer (localStorage +
IndexedDB for large media). Requests go straight from your machine to the AI provider
you configured — nowhere else.

---

<div align="center">
  <sub><b>NORTH v0.7.5</b> — built with Tauri 2 · Rust · React 18 · Vite 5</sub><br/>
  <sub>Made with care by a high-school builder in his spare time.</sub>
</div>

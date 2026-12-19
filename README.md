# NORTH — Personal AI Learning Platform (v0.6.5)

<p align="center">
  <img src="public/logo.png" alt="NORTH logo" width="120" height="120" style="border-radius:28px;box-shadow:0 16px 32px rgba(14,58,97,.3)">
  <h1 align="center">NORTH — Personal AI Learning Platform</h1>
  <p align="center"><b>v0.6.5</b> · Desktop app (Tauri 2 + React + Vite) for one-on-one AI tutoring.<br>BYOK — bring your own API key, no server NORTH, no built-in AI.</p>
  <p align="center">
    <img alt="License" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
    <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11%20%7C%20macOS%20(Apple%20Silicon)-blue?style=flat-square">
    <img alt="Build Windows" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/windows.yml?label=Windows%20build&style=flat-square">
    <img alt="Build macOS" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/macos.yml?label=macOS%20build&style=flat-square">
    <img alt="Version" src="https://img.shields.io/badge/version-0.6.5-orange?style=flat-square">
  </p>
</p>

---

## 🎯 What is NORTH?

**NORTH** is a desktop **personal AI learning platform** that connects you to your chosen AI providers (OpenAI, Claude, Gemini, DeepSeek, OpenRouter, Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM, Ollama, LM Studio, or custom endpoint) and acts as a **tutor that adapts to your learning style, level, goals, and rhythm**.

| Principle | Description |
|-----------|-------------|
| **🔑 BYOK (Bring Your Own Key)** | You bring your own API key. No NORTH server, no built-in AI, no model limits. |
| **🔒 100% Local Data** | Chat, profile, progress, roadmap, API keys — all stored only on your device (`localStorage`). |
| **💬 One Chat for Everything** | Ask materials, request quizzes, research Wikipedia, follow daily roadmaps — all in one conversation. |
| **🎨 Sky & Glass Design** | 2720×1530 sky-and-cloud backgrounds, glassmorphism panels, smooth animations, Figtree + Bricolage Grotesque typography. |
| **📐 Full Educational Renderer** | Markdown, tables, code blocks (syntax highlight + Copy button), LaTeX/KaTeX (math & chemistry), blockquotes, nested lists. |

---

## 🖼 App Screenshots

### Main Chat Screen
<p align="center">
  <img src="docs/screenshots/chat-main.png" alt="Main Chat Screen" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Model selector (Antigravity · Seimbang), Create Quiz button, 14-day study plan answer, composer with Ctrl K shortcut</em>
</p>

### Learning Progress (Mountain SVG)
<p align="center">
  <img src="docs/screenshots/progress.png" alt="Learning Progress" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Mountain pathway from Base Camp to Summit, stats cards (study time, consistency, quiz accuracy), learning topics list</em>
</p>

### Saved Materials
<p align="center">
  <img src="docs/screenshots/saved-materials.png" alt="Saved Materials" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Saved summaries and explanations from chat sessions, with per-item delete</em>
</p>

### Learning Profile
<p align="center">
  <img src="docs/screenshots/profile.png" alt="Learning Profile" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Focus topics (Artificial Intelligence · Psikologi · Bahasa Inggris), level, daily target, explanation style, learning goal — with Update Onboarding button</em>
</p>

### My Account
<p align="center">
  <img src="docs/screenshots/my-account.png" alt="My Account" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Profile photo, display name &amp; bio, learning stats, active AI provider, language &amp; theme, local data export</em>
</p>

> All screenshots are in [`docs/screenshots/`](docs/screenshots/).

---

## ✨ Key Features v0.6.5

### 🏔️ Clean High-Res Welcome Screen
- `public/welcome-clean.jpg` (native 2720×1530) with zero overlapping text/button artifacts.
- Removed cluttering tagline, leaving a single clean frosted-glass **Mulai** button.

### 🧭 Centered Onboarding & Crisp High-Res App Icons
- Onboarding card cleanly centered vertically and horizontally on all window sizes.
- Rebuilt high-resolution icons (`icon.ico` up to 256px, Retina `icon.icns` up to 1024px, `icon.png`, and `logo.png`) so the app icon stays sharp in taskbar, title bar, and Dock.

### 👤 Redesigned My Account + Custom Profile Photo
- Clean editorial profile layout matching NORTH's sky-and-glass aesthetic.
- Upload a custom profile photo directly from local files (auto-cropped & synced to the sidebar avatar), plus edit display name, bio, and avatar color.

### 🔌 Fixed AI Provider Connectivity
- **Gemini, NVIDIA NIM, and OpenAI** streaming/chat connections fixed (fallback to Tauri proxy when CORS blocks).
- Streaming SSE via `fetch` for OpenAI-compatible, Anthropic, and Gemini; automatic fallback to Tauri backend non-streaming.

### 🌍 Full 10-Language i18n
Indonesia, English, 日本語, 한국어, 中文, Español, Français, Deutsch, العربية, Português — switchable in Settings.

### 🌗 Dark Mode Dropdown Fix
Dark/light/system theme selector fixed; dropdown rendering correct in dark mode.

### 🎨 2720×1530 Sharp Backgrounds
Native-resolution backgrounds (`welcome-clean.jpg`, `bg-setup.jpg`, `bg-app.jpg`) — no `transform: scale` blur.

### 🤖 13 AI Providers
| Provider | Template ID | Base URL | Notes |
|----------|-------------|----------|---------|
| OpenAI / **Codex** | `openai` / `codex` | `https://api.openai.com/v1` | Codex = OpenAI API; key from `platform.openai.com` |
| Anthropic (Claude) | `anthropic` | `https://api.anthropic.com/v1` | `anthropic-version: 2023-06-01`; streaming ✅ |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` | Key in query; `alt=sse` streaming ✅ |
| DeepSeek | `deepseek` | `https://api.deepseek.com/v1` | OpenAI-compatible ✅ |
| OpenRouter | `openrouter` | `https://openrouter.ai/api/v1` | Thousands of models ✅ |
| Mistral | `mistral` | `https://api.mistral.ai/v1` | ✅ |
| NVIDIA NIM | `nvidia` | `https://integrate.api.nvidia.com/v1` | ✅ |
| Moonshot / Kimi | `kimi` | `https://api.moonshot.ai/v1` | ✅ |
| Zhipu / GLM | `glm` | `https://open.bigmodel.cn/api/paas/v4` | ✅ |
| **Ollama (Local)** | `ollama` | `http://localhost:11434/v1` | Set `OLLAMA_ORIGINS=*` for streaming |
| **LM Studio (Local)** | `lmstudio` | `http://localhost:1234/v1` | Local server must run |
| **Custom** | `custom` | *free* | Base URL + key + model + custom headers (JSON) |

> Built-in providers show only an API key field; models load automatically from `/models` when you click **Continue**. Only **Custom** (and Ollama/LM Studio for base URL) shows manual model selection.

### 📝 Markdown & Math Renderer
- **Markdown**: H1–H4, **bold**, *italic*, ~~strikethrough~~, nested lists, blockquote, divider, links, tables (horizontal scroll), code blocks with **language label + syntax highlighting + Copy button**
- **LaTeX/KaTeX**: `$...$`, `$$...$$`, `\(...\)`, `\[...\]` — fractions, exponents, subscripts, roots, sigma, integrals, chemistry (`\ce{H2O}`)
- **Safe during streaming**: incomplete Markdown/LaTeX/tables don't break layout; raw HTML from model disabled

### 🧠 Structured Learning + Daily Roadmap
1. **New topic** → tutor asks: goal, level, daily time, duration (weeks)
2. **Roadmap JSON** (` ```roadmap `) validated & saved to `localStorage` (`north.roadmaps.v2`)
3. **Plan panel**: progress, active days, **Start Day N**, **Change plan**
4. **Continuity**: roadmap, completed days, repeated mistakes, quiz results fed into system prompt every chat

### 🎯 End-of-Lesson Choices
After explaining, tutor **stops** and shows:
- **Go deeper** · **More examples** · **Self-test** · **Summarize** · **Next day** (if roadmap exists)

### 🃏 Interactive Slide Quiz (Locked & Grounded)
1. Click **Create Quiz** / **Self-test** → NORTH gathers lesson material (±5.600 chars) as **sole source of truth**
2. Model returns JSON → validated: 4 unique options, 1 correct answer, required explanation, shuffled position
3. **`groundQuiz()`** drops questions without token support from material; if all dropped → quiz rejected with clear message
4. **One question per slide**: pick A/B/C/D once → **locked** (`disabled`), correct/incorrect feedback + explanation → **Next question**
5. **See results**: score + per-question analysis (your answer, correct answer, explanation)
6. **Close** → card shrinks: "Quiz complete · answers locked"
7. Status `progress`/`done`/`scored` persisted → **cannot re-answer** even after app restart

### ⚡ Streaming + Performance
- SSE via `fetch` for OpenAI-compatible, Anthropic, Gemini (auto-fallback to Tauri proxy non-streaming on CORS block)
- Context trimmed: last 10 messages, max 7,000 chars/message, total ±24,000 chars
- **Time-to-first-token** & **total duration** shown under each answer

### 🔄 GitHub Releases Auto-Updater
- App automatically checks GitHub Releases API for newer versions
- Download & install updates without opening a browser
- Implemented via `src/updater.js` + `check_app_update` in `main.rs`

### 🛡 Security & Privacy
- **No telemetry**, no analytics, no calls to NORTH server
- API keys stored locally (localStorage) — backup/restore JSON in **Local Data** menu
- Tauri HTTP proxy (`src-tauri/src/main.rs`) via `reqwest` — bypasses CORS without exposing keys to frontend

---

## 📥 Download & Install

### 📦 v0.6.5 (Latest)

| Platform | File | Notes |
|----------|------|-------|
| **Windows 10/11 (x64)** | `NORTH-0.6.5-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.5-macos-apple-silicon.dmg` | DMG installer |

> Download from **Releases** on GitHub. If 404, grab from **Actions → Artifacts** (`NORTH-0.6.5-windows-x64` / `NORTH-0.6.5-macos-apple-silicon`).

### 🔄 Installation

#### Windows
1. Download `NORTH-0.6.5-windows-x64.exe`
2. Run installer (NSIS) → follow wizard
3. Open **NORTH** from Start Menu / Desktop

#### macOS (Apple Silicon M1/M2/M3)
1. Download `NORTH-0.6.5-macos-apple-silicon.dmg`
2. Open DMG → drag **NORTH.app** to **Applications**
3. Open from Launchpad / Applications
4. If "cannot be opened because the developer cannot be verified":  
   `System Settings → Privacy & Security → Open Anyway` or run:  
   ```bash
   xattr -d com.apple.quarantine /Applications/NORTH.app
   ```

### 🛠 Building from Source

**Prerequisites (both):** Node.js LTS (v20+) · Rust (`rustup` stable) · Git

**Windows:** add MSVC C++ Build Tools + WebView2 Runtime
```bash
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH
npm install
npm run tauri dev                          # development (hot reload)
npm run tauri build -- --bundles nsis       # production → NSIS
# Output: src-tauri/target/release/bundle/nsis/NORTH-0.6.5-windows-x64.exe
```

**macOS:** add Xcode Command Line Tools (`xcode-select --install`)
```bash
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH
npm install
npm run tauri dev                                                          # development
npm run tauri build -- --target aarch64-apple-darwin --bundles dmg,app      # production → DMG
# Output: src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/NORTH-0.6.5-macos-apple-silicon.dmg
```

> Installers are **not committed** to the repo. Build from source or download from **Actions Artifacts / Releases**.

---

## 📁 Project Structure

```
NORTH/
├── public/
│   ├── logo.png                 # High-res mountain logo (512×512)
│   ├── welcome-clean.jpg        # Clean native welcome background 2720×1530
│   ├── bg-setup.jpg             # Setup/Provider background 2720×1530
│   ├── bg-app.jpg               # Chat/App background 2720×1530
│   └── mountain-clean.png       # Clean mountain illustration
├── docs/screenshots/            # UI screenshots for README
├── src/
│   ├── App.jsx                  # Main UI: Welcome, Provider, Onboarding, Chat, Quiz, Progress, Account, Profile, Settings, Data
│   ├── MountainProgress.jsx     # SVG mountain path (Base Camp → Summit)
│   ├── QuizCard.jsx             # Slide quiz (one question, locked, feedback, results)
│   ├── markdown.jsx             # Markdown + KaTeX + highlight.js + Copy
│   ├── prompts.js               # Tutor system prompt, onboarding, roadmap parser, quiz grounding
│   ├── providers.js             # 13-provider registry, chat/stream adapters, response parser, Wikipedia search
│   ├── storage.js               # localStorage (north.*.v2), migration, backup/restore JSON
│   ├── updater.js               # GitHub Releases API check + Tauri updater
│   ├── i18n.js                  # 10 languages (ID, EN, JA, KO, ZH, ES, FR, DE, AR, PT)
│   ├── styles.css               # Sky & Glass design, animations, glassmorphism, responsive
│   └── main.jsx                 # React entry point
├── src-tauri/
│   ├── src/main.rs              # HTTP proxy backend (reqwest) + check_app_update
│   ├── build.rs                 # Build script
│   ├── tauri.conf.json          # productName "NORTH", version 0.6.5, CSP, NSIS + DMG + updater
│   ├── Cargo.toml / Cargo.lock
│   ├── capabilities/default.json
│   └── icons/
│       ├── icon.icns            # macOS Apple Silicon (Retina up to 1024px)
│       ├── icon.ico             # Windows (multi-res 16–256px)
│       └── icon.png / 128x128.png / 128x128@2x.png / 32x32.png
├── .github/workflows/
│   ├── windows.yml              # Windows x64 build (NSIS) + auto Release
│   └── macos.yml                # macOS Apple Silicon build (DMG) + auto Release
├── package.json                 # version 0.6.5
├── vite.config.js
├── index.html
├── .gitignore
└── README.md
```

---

## ⚙️ Technology

| Layer | Technology | Version |
|-------|-----------|---------|
| **UI Framework** | React | 18 |
| **Build Tool** | Vite | 5 |
| **Desktop Runtime** | Tauri | 2 |
| **Backend (Rust)** | reqwest, serde, tauri | latest |
| **Markdown Parser** | markdown-it | 15 |
| **Math Rendering** | KaTeX | 0.19 |
| **Syntax Highlight** | highlight.js | 11 |
| **Icons** | lucide-react | latest |
| **Fonts** | Figtree + Bricolage Grotesque | `@fontsource` (local) |
| **Storage** | localStorage (`north.*.v2`) | — |
| **Updater** | GitHub Releases API + Tauri updater | — |
| **CI/CD** | GitHub Actions | `windows-latest` + `macos-latest` |

> **Offline bundle**: All assets (fonts, KaTeX, sky backgrounds) are bundled. App runs offline except provider AI calls.

---

## ⚠️ Honest Limitations

- **No SQLite yet** — still `localStorage`; roadmap has its own key (`north.roadmaps.v2`), JSON export = migration path
- **Direct fetch streaming** — if provider blocks CORS, fallback to Tauri proxy non-streaming. Disable **Streaming answers** in Settings if slow/buggy
- **Quizzes outside material** — grounding uses token heuristics; short/different-language material may drop questions. Compliant models give best results
- **Web research is Wikipedia only** (ID+EN, no key) — not general search
- **No web images/diagrams** — prompt forbids inventing image URLs
- **Subscription ≠ API key** — ChatGPT Plus, Claude Pro, GitHub Copilot are **not** API keys
- **Installers must be built on Windows/macOS/CI** — no binaries in repo
- **macOS Gatekeeper** — CI builds are unsigned (`TAURI_SKIP_SIGNING=true`), user needs `xattr -d com.apple.quarantine` or "Open Anyway"

---

## 📄 License

**MIT License** — see `LICENSE`.

---

## 🙌 Contributing & Feedback

| Way | Link |
|-----|------|
| **Report Bug** | [GitHub Issues → Bug Report](https://github.com/Al-Ghifari-ai/NORTH/issues/new?template=bug_report.md) |
| **Request Feature** | [GitHub Issues → Feature Request](https://github.com/Al-Ghifari-ai/NORTH/issues/new?template=feature_request.md) |
| **Discussion** | [GitHub Discussions](https://github.com/Al-Ghifari-ai/NORTH/discussions) |
| **Pull Request** | Fork → branch → PR to `main` |

> PRs fixing bugs, adding providers, improving UI/UX, or docs are very welcome.

---

## 📦 Releases

### v0.6.5 (Latest)
- **Live Auto-Model Discovery (`/models`)** — automatically detects active models from your API key or custom router (Gemini, NVIDIA NIM, OpenAI, Claude, DeepSeek, OpenRouter, Ollama, LM Studio, and Custom / 9Router)
- **Self-Healing Model Fallback** — automatically switches to a working live model if a default/saved model is deprecated (`404`/`410`) or unconfigured
- **Scrollable Detected Model Selector** — pick from all detected models directly in the Provider card and Chat topbar with one-click `↻ Auto` refresh
- **Official Silent CLI Providers (Codex, Claude Code, Antigravity, OpenCode & Command Code)** — connect ChatGPT Plus/Pro (`codex`), Google AI Pro/Ultra (`agy`), `opencode`, and `command-code` (`cmdc`) via browser OAuth without API keys and with zero terminal window (`CREATE_NO_WINDOW` on Windows, piped stdio on macOS)
- **3-Tier Resilient Auto-Updater** — handles GitHub API rate limits and prereleases cleanly without false update failures

**Download:**
- Windows: `NORTH-0.6.5-windows-x64.exe`
- macOS: `NORTH-0.6.5-macos-apple-silicon.dmg`

### v0.6.2.7
- **Clean Welcome Screen** — replaced with `welcome-clean.jpg` (2720×1530), removed tagline, fixed overlapping Mulai button
- **Centered Onboarding** — onboarding card balanced vertically and horizontally
- **Redesigned My Account + Profile Photo Upload** — cleaner editorial profile layout with local image upload synced to the sidebar avatar
- **High-Res App Icons** — rebuilt Windows `.ico` (16–256px), macOS Retina `.icns` (16–1024px), `icon.png`, and `logo.png` from 2048×2048 source

### v0.6.2.6
- **Fixed AI provider connectivity** — Gemini, NVIDIA NIM, OpenAI streaming/chat
- **Full 10-language i18n** — switchable in Settings
- **Dark mode dropdown fix** — correct rendering in dark theme
- **Clickable My Account profile**
- Slide quiz locked & grounded + daily roadmap + Markdown/KaTeX renderer

### v0.6.2.5 — 2026-12-18
- Exact welcome wordmark, frosted glass light/dark mode, white Buat Kuis, chat animations, GitHub Releases auto-updater

### v0.6.2.4 — 2026-12-18
- macOS workflow fix (`macos-latest`), updated backgrounds & icons

### v0.6.2.3 — 2026-12-17
- 2720×1530 sharp backgrounds, SVG mountain progress, slide quiz, macOS Apple Silicon support

---

## 🏷 Artifact Names (GitHub Actions)

| Workflow | Artifact Name | File |
|----------|---------------|------|
| Windows installer (x64) | `NORTH-0.6.5-windows-x64` | `.exe` (NSIS) |
| macOS installer (Apple Silicon M-Series) | `NORTH-0.6.5-macos-apple-silicon` | `.dmg` |

---

<p align="center">
  <b>NORTH v0.6.5</b> — Built with Tauri 2 + React 18 + Vite 5 + Rust.<br>
  Mountain logo & design by the owner. AI tutor by professional <i>system prompt</i>.<br>
  <br>
  <a href="https://github.com/Al-Ghifari-ai/NORTH/issues">Report Bug</a> · 
  <a href="https://github.com/Al-Ghifari-ai/NORTH/discussions">Discussions</a> · 
  <a href="https://github.com/Al-Ghifari-ai/NORTH/releases">Releases</a>
</p>

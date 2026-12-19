# NORTH v0.6.6.1

Release of **NORTH — Personal AI Learning Platform** for Windows (x64) and macOS (Apple Silicon M-Series).

## ✨ What's New in v0.6.6.1 — Motion Polish Pack

- **Liquid Tab Transition**: Switching between Chat → Progres → Saved Materials → Profil Belajar → Akun Saya now uses a soft fade + slide + blur "liquid" transition instead of an abrupt swap.
- **Theme Orb Reveal**: Switching Light ↔ Dark (or System) now reveals the new theme with a circular clip-path animation expanding from the toggle (View Transitions API — instant fallback when unsupported).
- **Send-Bubble FLIP**: Sent message bubbles now fly from the composer to their slot in the chat before the AI starts answering — a real FLIP motion measured from the composer's rectangle.
- **Quiz Result Count-Up + Confetti**: The quiz result score now counts up smoothly, and scores ≥ 80% trigger a small confetti burst inside the result card (pure CSS, no extra library).
- **Press-Down Feedback**: Every button now gives a subtle 0.97 press-down scale on pointer-down for faster, more tactile feedback.
- **Reduced Motion Respected**: All new animations are disabled automatically when the OS requests `prefers-reduced-motion`.

## 📦 Downloads

| Platform | File | Type |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.6.1-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.6.1-macos-apple-silicon.dmg` | DMG installer |

> Download directly from the **Assets** section below.

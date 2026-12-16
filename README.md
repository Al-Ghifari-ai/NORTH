# Ridge — Personal AI Learning Platform (v0.2)

Desktop app (Tauri + React + Vite) untuk belajar dengan satu tutor chat.
Bawa API key sendiri (BYOK) — tidak ada server Ridge, tidak ada AI bawaan.

## Fitur yang berfungsi (v0.2)

- **Provider BYOK**: OpenAI, Anthropic (Claude), Google Gemini, DeepSeek, OpenRouter,
  Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM, Ollama lokal, LM Studio lokal,
  custom endpoint OpenAI-compatible (+ header kustom). Tes koneksi + ambil daftar
  model dari `/models`, pilih model, ganti provider tanpa kehilangan chat/progres.
- **Chat tutor asli**: prompt sistem terstruktur (level, tujuan, durasi harian,
  metode, kedalaman, preferensi visual/kuis) dari profil onboarding.
- **Onboarding ±10 soal** multiple-choice (multi-select + catatan bebas):
  minat, tujuan, level, durasi harian, metode, kedalaman, visual, kuis, jadwal, target.
- **20 kategori awal** + topik bebas (bukan pagar).
- **Kuis interaktif JSON**: model membalas JSON, app memvalidasi (tepat 4 pilihan,
  1 benar, tanpa duplikat, posisi jawaban diacak), tampil sebagai kartu A/B/C/D,
  penjelasan per soal, skor, dan tercatat ke progres.
- **Riset web**: Wikipedia ID+EN via API (tanpa key), ditempel ke prompt bila
  pertanyaan butuh fakta terbaru — model wajib menyebut URL apa adanya.
- **Progres & gamifikasi**: XP (benar +10, salah +2), streak, akurasi kuis,
  topik teruji, daftar kesalahan untuk diulang, badge.
- **Data lokal**: localStorage (profil, chat, progres, provider+key).
  Backup/restore JSON, hapus semua. API key hanya di perangkat ini.

## Belum / keterbatasan jujur

- **SQLite belum** — masih localStorage. Migrasi ke `tauri-plugin-sql`
  adalah langkah berikutnya; ekspor JSON = jalur pindah data.
- **Gambar web/diagram belum** — prompt sudah mengatur batasnya (dilarang
  fabricate URL). Integrasi image search adalah fase berikutnya.
- **CORS provider**: panggilan browser langsung. Sebagian provider (mis.
  beberapa deployment Anthropic/OpenAI) bisa menolak dari origin app —
  error ditampilkan apa adanya; Ollama perlu `OLLAMA_ORIGINS=*`.
- Langganan (ChatGPT Plus/Claude Code/dll) ≠ API key. Pakai API key resmi.

## Jalankan

Prasyarat: Node.js LTS, Rust (rustup), MSVC C++ Build Tools, WebView2.

    npm install
    npm run tauri dev      # pengembangan
    npm run tauri build    # installer NSIS di src-tauri\target\release\bundle\nsis

Tanpa install lokal: push ke GitHub, jalankan workflow **Windows installer**
di tab Actions, unduh artifact `Ridge-setup`.

## Cara pakai pertama

1. Menu **Penyedia AI** → tambah penyedia → tempel API key → **Tes koneksi**
   → **Ambil model** → pilih model → **Simpan & aktifkan**.
2. **Onboarding** → jawab ±10 soal → profil tersimpan.
3. Di chat: tanya materi, atau ketik “buat kuis 5 soal tentang …”.
   Tombol **Buat kuis** juga tersedia.
4. Menu **Progres** untuk XP/streak/akurasi; **Data lokal** untuk backup.

Arsitektur: `src/providers.js` (registry + adapter), `src/prompts.js`
(prompt tutor + onboarding + validasi kuis), `src/storage.js`,
`src/App.jsx` (UI). Satu model terpilih menangani chat+kuis+riset —
tanpa routing per tugas.

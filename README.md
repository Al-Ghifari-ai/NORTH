# Ridge untuk Windows (tahap 1)

## Pasang sekali
1. Node.js LTS (nodejs.org)
2. Rust (rustup.rs)
3. Microsoft C++ Build Tools, centang "Desktop development with C++"
4. WebView2 (umumnya sudah ada di Windows 10/11)

## Jalankan
Buka terminal di folder ini:

    npm install
    npm run tauri dev

## Buat installer (.exe)

    npm run tauri build

Hasilnya di `src-tauri\target\release\bundle\nsis\`.

Tanpa memasang apa pun: unggah folder ini ke GitHub, buka tab Actions,
jalankan "Windows installer", lalu unduh hasil "Ridge-setup".

## Yang masih simulasi
Jawaban AI, koneksi penyedia, pencarian web, unggah file, backup, dan data progres.
Pengaturan disimpan di localStorage; database SQLite dan API key aman ada di tahap berikutnya.

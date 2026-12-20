# NORTH v0.6.7.5

Hasil audit bug, animasi, dan keamanan atas laporan "error lagi" di panel Penyedia AI (v0.6.7.4).

## 🐞 Perbaikan

- **Footer Pengaturan tidak lagi melayang menutupi drawer Penyedia AI** (bug yang terlihat sebagai "error": bar gelap "Simpan" menimpa pilihan model & kartu provider). Footer kini mengalir normal di akhir konten — tidak ada elemen yang tertutup.

## 🔐 Keamanan

- **Link di jawaban AI kini terbuka di browser sistem** (`target="_blank"` + `rel="noreferrer noopener"`) — sebelumnya link eksternal menavigasi jendela aplikasi itu sendiri.
- **CSP diperkuat**: `object-src 'none'; base-uri 'self'; form-action 'self'` ditambahkan (pencegahan eksekusi objek/plugin, base-url hijacking, dan form-action injection).
- Hasil audit lain: rendering markdown sudah aman (`html: false`, semua HTML dari AI di-escape), tidak ada `eval`/`new Function`, updater tetap terverifikasi pubkey + endpoint https, validasi nama file update sudah ada, dan permission plugin Tauri sudah minimal.

## 📋 Catatan audit (tanpa perubahan)

- API key penyedia AI tersimpan di localStorage WebView2 (profil per-user di perangkat Anda). Rencana ke depan: migrasi ke penyimpanan terenkripsi khusus desktop.
- Animasi: semua animasi baru sudah menghormati `prefers-reduced-motion`; tidak ada kebocoran `setInterval`.

## 📦 Downloads

| Platform | File | Type |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.7.5-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.7.5-macos-apple-silicon.dmg` | DMG installer |

> Download directly from the **Assets** section below.

# NORTH v0.6.7.2

Perbaikan bug dari v0.6.7.1 (fitur sama): pembaca PDF/DOCX/PPTX/XLSX, tempel gambar Ctrl+V/⌘V, IndexedDB untuk foto profil & wallpaper 4K, portal dropdown model, dan seluruh animasi v0.6.6.1 tetap dipertahankan.

## 🐞 Perbaikan

- **Penyedia AI tidak lagi crash** (`ReferenceError: useCallback is not defined`): hook `useCallback` di `ProvidersHub.jsx` kini diimpor dengan benar, jadi layar Penyedia AI dan dropdown pilih model bisa dibuka normal.
- **Wallpaper kustom kini benar-benar tampil di semua halaman**: inline style `--custom-bg-image` di `.app-shell` yang memakai penanda `idb://custom_bg` (URL rusak) dihapus — sebelumnya inline style ini menimpa variabel CSS yang benar sehingga hanya tint Liquid Glass yang berubah.
- **Wallpaper & foto profil tidak hilang lagi setelah restart**: penanda `idb://` baru ditulis ke localStorage SETELAH asset benar-benar tersimpan di IndexedDB (sebelumnya ada race — app ditutup/relaunch di tengah penulisan membuat IndexedDB kosong tapi localStorage sudah menunjuk marker). Ditambah self-heal: saat state masih berisi marker, wallpaper/foto dimuat langsung dari IndexedDB.
- Efek wallpaper kini juga memuat ulang asset dari IndexedDB saat state masih marker, dan foto profil di Akun Saya otomatis dipulihkan dari IndexedDB.

## 📦 Downloads

| Platform | File | Type |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.7.2-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.7.2-macos-apple-silicon.dmg` | DMG installer |

> Download directly from the **Assets** section below.

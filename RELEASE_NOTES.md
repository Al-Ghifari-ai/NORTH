# NORTH v0.6.76

- **Liquid Glass bening ala macOS**: Menghapus lapisan warna pekat yang membuat kaca tampak butek saat memakai latar belakang kustom — kaca kini jernih dengan blur tinggi dan highlight tepi tipis.
- **Perbaikan ganti latar belakang 4K**: Gambar kustom kini dirender via `blob:` URL agar tidak terpotong batas ukuran CSS WebView2, langsung mengganti latar belakang Pengaturan & Chat pada ketajaman penuh.
- **Sidebar menyatu ala Gemini & desain ulang Profil Belajar**: Sidebar transparan menyatu mulus dengan latar belakang (tanpa kotak gelap/ungu mencolok), dan halaman Profil Belajar tampil bersih ala macOS System Settings.
- **Footer Pengaturan tidak lagi menutupi konten**: Bilah *Data tersimpan lokal di perangkat | Simpan* kini terkunci rapi di dasar panel Pengaturan sementara area isi di atasnya menggulir mulus.
- **Perbaikan pembacaan kuota Antigravity**: Sisa kuota `Remaining 100%` / `100% left` kini dibaca benar sebagai **0% terpakai** (lingkaran hijau), bukan penuh merah `100%`.
- **Popup "Yang Baru" dinamis & deteksi pembaruan lebih cepat**: Catatan rilis diambil otomatis sesuai versi yang terpasang dengan tampilan bersih, dan cek pembaruan saat buka aplikasi jauh lebih cepat dengan timeout & cache-busting.

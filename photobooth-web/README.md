# 📸 Potobox — Photobooth Web (8 Template Custom + Print PDF)

Aplikasi photobooth berbasis web statis (HTML, CSS, JavaScript) yang siap di-upload ke **GitHub Pages** agar bisa diakses publik. Pengunjung yang membuka link GitHub Pages akan otomatis menggunakan **kamera perangkat masing-masing** dan bisa langsung **Print ke PDF**.

---

## ✨ Fitur Utama
- **8 Template Foto Siap Pakai** (Strip 2×6 & Kartu 4R: 2, 3, 4, hingga 6 slot foto).
- **Mudah Diganti Desainnya**: Pemilik cukup mengganti file PNG di folder `assets/templates/`.
- **Kamera Pengunjung (WebRTC)**: Menggunakan kamera depan/belakang perangkat yang membuka link (wajib HTTPS, otomatis didukung oleh GitHub Pages).
- **Timer, Mirror & Filter**: Countdown 3/5 detik, toggle mirror, ganti kamera depan/belakang, serta filter Normal / Hitam Putih / Vintage / Cerah.
- **Retake per Slot**: Klik kotak thumbnail foto mana saja jika ingin mengulang satu pose tertentu.
- **Print ke PDF**: Mode cetak khusus (`@media print`) yang menyembunyikan tombol/menu sehingga hasil foto langsung rapi saat disimpan sebagai PDF.

---

## 🎨 Cara Mengganti 8 Template Sesuai Desain Pemilik

1. Buat desain frame di **Canva, Photoshop, atau Figma** dengan bagian kotak foto **transparan (berlubang)**.
2. Pastikan ukuran kanvas sesuai jenis template:
   - **Template 1 – 4 (Strip Vertikal):** `600 × 1800 px`
   - **Template 5 – 8 (Kartu 4R):** `1200 × 1800 px`
3. Export sebagai **PNG (Transparent Background)** dan timpa file yang ada di:
   ```
   assets/templates/template-1.png
   assets/templates/template-2.png
   ...
   assets/templates/template-8.png
   ```
4. *(Opsional)* Jika posisi kotak foto desain Anda berbeda, buka file [`js/templates.js`](js/templates.js) lalu sesuaikan angka `x`, `y`, `width`, `height` pada bagian `slots`, serta teks/warna `footer` atau `BOOTH_CONFIG`.

---

## 🚀 Cara Upload ke GitHub & Aktifkan Link Publik (GitHub Pages)

1. Buat repository baru di GitHub (misalnya `potobox`).
2. Upload seluruh isi folder proyek ini (`index.html`, `css/`, `js/`, `assets/`, `README.md`) ke repository tersebut.
3. Buka **Settings** → **Pages** di repository GitHub Anda.
4. Pada bagian **Build and deployment** → **Source**, pilih **Deploy from a branch**, lalu pilih branch `main` dan folder `/ (root)`, kemudian klik **Save**.
5. Tunggu 1–2 menit hingga muncul link publik seperti:
   `https://username-anda.github.io/potobox/`
6. Bagikan link tersebut! Karena GitHub Pages otomatis menggunakan **HTTPS**, browser pengunjung akan mengizinkan akses kamera.

---

## 🖨️ Cara Print ke PDF

1. Setelah semua slot foto terisi, klik tombol **🖨️ Print ke PDF**.
2. Pada jendela Print browser, pilih **Destination / Tujuan**: **Save as PDF** (Simpan sebagai PDF).
3. Klik **Save** untuk menyimpan hasil photobooth dalam format PDF.

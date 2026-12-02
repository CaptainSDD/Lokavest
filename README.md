<div align="center">

# Lokavest

**Pahami lokasi. Hitung kebutuhan modal. Simulasikan ketahanan usaha.**

Aplikasi Android untuk simulasi kelayakan finansial usaha mikro berbasis lokasi.

![Platform](https://img.shields.io/badge/platform-Android-3DDC84)
![Status](https://img.shields.io/badge/status-in_development-F2B134)
![TypeScript](https://img.shields.io/badge/language-TypeScript-3178C6)
[![License](https://img.shields.io/badge/license-Apache_2.0-blue)](LICENSE)

[Mulai Mengembangkan](#mulai-mengembangkan) · [Android](#pengembangan-android) · [Rencana Produk](docs/lokavest-scope.md)

</div>

## Tentang Lokavest

Lokavest dikembangkan untuk membantu calon pelaku usaha mikro menilai rencana
usaha sebelum mengalokasikan modal. Data lokasi menjadi dasar untuk memahami
potensi permintaan dan tekanan pesaing, kemudian dihubungkan dengan asumsi
penjualan, biaya operasional, dan struktur modal.

Tujuannya: membantu pengguna menjawab **berapa modal yang dibutuhkan, kapan
usaha berpotensi balik modal, dan seberapa besar risiko kas habis** berdasarkan
skenario yang dapat disesuaikan.

## Status Pengembangan

Lokavest berada pada tahap fondasi. Analisis lokasi sudah tersedia; alur aplikasi
Android dan simulasi keuangan sedang dikembangkan. APK belum divalidasi melalui
pengujian pada perangkat.

| Komponen | Status |
| --- | --- |
| Pemilihan titik dan kategori usaha | Tersedia |
| Analisis potensi lokasi, pesaing, dan kualitas data | Tersedia |
| API, autentikasi, dan laporan analisis lokasi | Tersedia |
| Onboarding tiga langkah: lokasi, modal, dan simulasi | Tersedia; pratinjau browser sudah diperiksa |
| Masuk/daftar email dan Google, pemulihan kata sandi | Integrasi tersedia; perlu konfigurasi Firebase |
| Proyek Android dengan Capacitor | Fondasi tersedia; belum diuji pada perangkat |
| Template biaya dan struktur modal | Tersedia; semua angka berlabel "contoh" |
| Monte Carlo arus kas 12-24 bulan dan grafik P10/P50/P90 | Tersedia, dengan slider langsung ([model](docs/finance.md)) |
| Titik impas, waktu balik modal, dan peluang kas habis | Tersedia |
| Sensitivitas, stress test, penjelasan LLM, dan ringkasan PDF finansial | Tersedia; belum diuji pengguna |

Rincian pengembangan tersedia di [rencana produk](docs/lokavest-scope.md).

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Aplikasi Android | Capacitor 8 |
| Antarmuka | React 19, TypeScript, Vite |
| API | NestJS 11 |
| Mesin analisis | Paket TypeScript bersama |
| Autentikasi dan penyimpanan | Firebase Authentication, Cloud Firestore |
| Peta | Leaflet / OpenStreetMap, integrasi Google Maps opsional |
| Pengujian | Vitest, Jest |

## Struktur Proyek

```text
Lokavest/
├── apps/
│   ├── mobile/       # Konfigurasi Capacitor dan proyek Android
│   ├── web/          # Antarmuka React
│   └── api/          # API dan layanan data lokasi
├── packages/
│   └── scoring/      # Mesin analisis lokasi
└── docs/             # Dokumentasi teknis dan rencana produk
```

## Mulai Mengembangkan

### Prasyarat

- Node.js 24 dan npm.
- Git.
- Konfigurasi Firebase untuk menggunakan autentikasi.
- Android Studio dan Android SDK untuk menjalankan aplikasi Android.

### Instalasi

```sh
git clone https://github.com/CaptainSDD/Framing.git
cd Lokavest
npm ci
```

Salin `.env.example` menjadi `.env` di root proyek. Pada PowerShell:

```powershell
Copy-Item .env.example .env
```

Isi variabel layanan yang diperlukan sesuai keterangan pada `.env.example`.

### Jalankan API dan Antarmuka

```sh
npm run dev
```

Antarmuka development berjalan di `http://localhost:5173`, sedangkan API secara
default menggunakan `http://localhost:3000`.

Saat pertama dibuka, Lokavest menampilkan onboarding. Setelah dilewati atau
diselesaikan, pengguna dapat masuk atau daftar. Pada pratinjau tanpa konfigurasi
Firebase, tombol **Masuk** melanjutkan tanpa perlu mengisi kredensial.
Untuk melihat
ulang ketiga layarnya, buka `http://localhost:5173/onboarding`.

Halaman akun tersedia di `/login`, `/signup` (alias `/register`), dan
`/lupa-sandi`. Lihat [pengaturan autentikasi](docs/authentication.md) untuk
mengaktifkan email, Google, dan mode tamu pada browser serta Android.

Setelah masuk, `/mulai` mengarahkan pengguna tanpa draft ke rencana pertama;
pengguna yang sudah punya draft menuju `/beranda`. **Nanti saja** membuka Beranda,
menyimpan isian sebagian sebagai draft jika ada. Contoh tersedia terpisah melalui
**Lihat contoh** di `/beranda/contoh`. Di `/beranda`: rencana terakhir, daftar rencana, ringkasan hasil
contoh, dan editor draft lokal. Draft disimpan setelah menekan **Simpan draft**;
belum tersinkron ke cloud. Rencana dan angka contoh diberi label. Mesin simulasi
finansial serta alur lengkap enam langkah masih dalam pengembangan.

Langkah lokasi tersedia di `/beranda/rencana/:id/lokasi`: cari alamat, pilih atau
geser pin, gunakan lokasi saat ini, lalu konfirmasi alamat dan koordinat ke draft.
Peta memakai OpenStreetMap; pencarian memakai Photon saat tombol Cari ditekan.
Endpoint pencarian bisa diganti melalui `VITE_GEOCODER_BASE_URL` (default
`https://photon.komoot.io`). Layanan peta/pencarian memerlukan koneksi internet.
Izin lokasi diminta saat tombol lokasi ditekan; pemilihan manual tetap tersedia.

Angka dan grafik pada onboarding merupakan ilustrasi, bukan hasil simulasi
usaha pengguna. Pengujian onboarding pada perangkat Android masih diperlukan.

## Pengembangan Android

Lokavest menggunakan aplikasi Android dengan ID `id.framing.app`. Antarmuka
React dibangun dan disalin ke proyek Android melalui Capacitor.

Pastikan Android SDK dan JDK yang kompatibel dengan proyek Gradle tersedia.
Proyek saat ini menggunakan `compileSdk` dan `targetSdk` 36 serta `minSdk` 24.

```sh
# Bangun antarmuka dan sinkronkan ke proyek Android
npm run mobile:sync

# Buka proyek di Android Studio
npm run mobile:open
```

Di Android Studio, pilih emulator atau perangkat Android dengan USB debugging,
lalu jalankan aplikasi melalui tombol **Run**.

Untuk membangun APK debug pada Windows setelah Android SDK siap:

```sh
npm run mobile:apk
```

APK debug dihasilkan di:

```text
apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

### Koneksi Backend

- Atur `VITE_API_BASE_URL` ke URL HTTPS backend yang dapat diakses perangkat.
- `localhost` pada HP mengarah ke HP itu sendiri, sehingga URL API development
  di komputer perlu disesuaikan saat menguji aplikasi Android.
- Izinkan origin aplikasi Capacitor pada `CORS_ORIGINS` backend; default origin
  Android adalah `https://localhost`.
- Jalankan kembali `npm run mobile:sync` setelah mengubah konfigurasi Vite atau
  antarmuka untuk memperbarui aset aplikasi.

Live reload pada Android belum dikonfigurasi. Perintah di atas menggunakan
antarmuka hasil build lokal.

## Perintah Pengembangan

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Jalankan mesin analisis, API, dan antarmuka |
| `npm run dev:web` | Jalankan antarmuka development |
| `npm run dev:api` | Jalankan API development |
| `npm run typecheck` | Periksa tipe TypeScript |
| `npm test` | Jalankan pengujian |
| `npm run build` | Bangun workspace |
| `npm run mobile:sync` | Bangun antarmuka dan sinkronkan Android |
| `npm run mobile:open` | Buka proyek Android Studio |
| `npm run mobile:apk` | Bangun APK debug pada Windows |

## Data dan Asumsi

Simulasi arus kas lokal tersedia setelah asumsi ditinjau. Model menjalankan 1.000
jalur selama 12 atau 24 bulan, dengan grafik P10/P50/P90, slider perubahan
pelanggan, peluang kas menyentuh nol/negatif, titik impas operasional, dan
perkiraan balik modal investasi. Batas distribusi pelanggan berasal dari input,
bukan prediksi permintaan lokasi. Metode dan biaya yang belum dimodelkan dijelaskan
di halaman. Hasil adalah proyeksi model, belum rekomendasi modal aman.

Langkah Tinjau Asumsi merangkum data tersimpan dari identitas sampai pendanaan,
menyediakan tautan edit, serta menandai isian yang belum lengkap. Pengguna dapat
menyimpan konfirmasi tinjauan; perubahan asumsi akan meminta pemeriksaan ulang.
Ringkasan tetap berstatus draft dan perhitungannya belum merupakan simulasi arus kas.

Langkah Modal & Pinjaman mencatat modal sendiri dan pinjaman opsional. Ringkasan
menampilkan total dana, kebutuhan investasi awal, sisa atau kekurangan dana,
serta estimasi cicilan anuitas dari bunga tahunan dan tenor. Asumsi bunga dan
biaya yang belum dihitung ditampilkan di halaman. Pendanaan tersimpan di draft
lokal dan belum merupakan rekomendasi modal aman atau persetujuan pinjaman.

Biaya Usaha kini memisahkan investasi awal, HPP per transaksi, dan biaya tetap
bulanan. Ringkasan menampilkan omzet, HPP, biaya tetap, serta laba/rugi operasional
untuk asumsi sepi dan ramai. Investasi awal dicatat terpisah; hasil operasional
belum memasukkan pajak, bunga, atau penyusutan. Bantuan biaya memakai contoh
berlabel, bukan harga pasar. Angka dapat diubah dan disimpan ke draft lokal.

Alur draft kini mencakup identitas usaha, konfirmasi lokasi, dan perkiraan
penjualan, lalu berlanjut ke isian biaya. Perkiraan penjualan menampilkan rentang
omzet bulanan dari harga rata-rata per transaksi, pelanggan harian, dan hari buka.
Pilihan bantuan mengisi contoh awal yang diberi label dan bisa diubah; angkanya
belum berasal dari analisis lokasi. Draft disimpan di perangkat setelah tombol
simpan ditekan. Perhitungan omzet ini belum mencakup biaya atau simulasi arus kas.

Alur rencana sudah mencakup pemilihan lokasi dan perkiraan penjualan dengan
harga transaksi, rentang pelanggan harian, dan hari buka. Rentang omzet bulanan
berubah mengikuti input dan tersimpan di draft lokal setelah disimpan. Bantuan
isian memakai contoh awal yang diberi label, belum berasal dari analisis lokasi.
Pengguna dapat melanjutkan ke editor biaya operasional yang tersedia.

Sinyal fasilitas sekitar digunakan untuk analisis lokasi. Skor lokasi tidak
langsung menunjukkan jumlah pelanggan atau menjamin omzet. Model finansial
akan menyajikan rentang hasil berdasarkan asumsi yang dapat diperiksa dan
diubah oleh pengguna.

Lihat [sumber data](docs/data-sources.md) dan [metodologi analisis
lokasi](docs/methodology.md) untuk penjelasan fondasi analisis.

## Lisensi

Lokavest menggunakan [Apache License 2.0](LICENSE). Ketentuan lisensi dan atribusi
data mengikuti sumber masing-masing.

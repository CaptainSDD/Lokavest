# Framing

Simulator kelayakan finansial berbasis lokasi untuk calon pelaku usaha mikro.
Target utama: aplikasi Android untuk SEVENT X Software Development, dengan
subtema Decent Work and Economic Growth (SDG 8).

## Status

Repository ini merupakan fondasi pengembangan, belum merupakan MVP Framing
yang selesai. API, mesin analisis lokasi, dan antarmuka web diadaptasi dari
GAYATAMA/LOKABIS. Antarmuka warisan masih menampilkan identitas dan alur LOKABIS.
Konfigurasi Android menggunakan Capacitor dengan nama aplikasi Framing.

Monte Carlo arus kas, template biaya, struktur modal, dan metrik kelayakan
finansial belum diimplementasikan. Lihat [rencana produk](docs/framing-scope.md)
dan [asal kode](docs/provenance.md).

## Struktur

- `apps/mobile`: proyek dan konfigurasi aplikasi Android (Capacitor).
- `apps/web`: antarmuka React yang menjadi dasar aplikasi.
- `apps/api`: API NestJS untuk data dan analisis lokasi.
- `packages/scoring`: mesin analisis permintaan, pesaing, dan kualitas data.
- `docs`: dokumentasi fondasi teknis dan rencana Framing.

## Menjalankan

Gunakan Node.js 24 dan npm. Salin `.env.example` menjadi `.env`, lalu isi
konfigurasi layanan yang diperlukan. File kredensial tidak disimpan di Git.

```sh
npm ci
npm run dev
```

Untuk Android, gunakan Android Studio dan JDK yang kompatibel dengan Capacitor 8.
Isi `VITE_API_BASE_URL` dengan URL HTTPS backend yang dapat diakses perangkat;
`localhost` pada perangkat Android mengarah ke perangkat itu sendiri.
Konfigurasi Firebase Authentication untuk aplikasi juga perlu disiapkan.

```sh
npm run mobile:sync
npm run mobile:open
# Setelah Android SDK siap:
npm run mobile:apk
```

Untuk pengembangan web lokal, contoh `.env` masih memakai origin localhost.
Saat menghubungkan Android, sesuaikan `CORS_ORIGINS` backend dengan origin
aplikasi Capacitor (default `https://localhost`).

## Pemeriksaan

```sh
npm run typecheck
npm test
npm run build
```

## Pengumpulan SEVENT X

Target artefak: APK Android yang dapat dipasang, repository GitHub publik,
proposal sesuai template panitia (maksimal 25 halaman di luar cover, daftar
pustaka, dan lampiran), surat orisinalitas, serta video demonstrasi YouTube
maksimal 5 menit. IPA iOS bersifat opsional.

Status penggunaan ulang kode terhadap ketentuan karya SEVENT X perlu
dikonfirmasi sebelum pengajuan. Repository ini tidak menyatakan bahwa seluruh
fondasi kode dibuat khusus untuk SEVENT X.

## Lisensi dan data

Apache-2.0. Pemberitahuan hak cipta dan atribusi sumber dipertahankan.
Lihat [sumber data](docs/data-sources.md) untuk ketentuan data geospasial.
Dokumentasi teknis warisan menjelaskan analisis lokasi, bukan model keuangan
Framing yang masih direncanakan.

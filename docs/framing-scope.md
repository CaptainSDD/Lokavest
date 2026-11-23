# Rencana MVP Framing

## Tujuan

Membantu calon pelaku usaha mikro memahami hubungan lokasi, asumsi penjualan,
biaya, modal, dan ketahanan kas sebelum membuka usaha. Target utama Android;
subtema SEVENT X: Decent Work and Economic Growth (SDG 8).

## Fondasi tersedia

- Pemilihan titik dan kategori usaha.
- Sinyal permintaan dari fasilitas sekitar, analisis tekanan pesaing, dan
  indikator kelengkapan/kepercayaan data.
- API, autentikasi, antarmuka web, dan ekspor laporan analisis lokasi.

Skor lokasi bukan jumlah pelanggan. Konversi sinyal lokasi menjadi rentang
pelanggan per hari memerlukan model dan asumsi yang dinyatakan secara terbuka.
Ekspor laporan yang ada belum merupakan ringkasan simulasi finansial.

## Wajib dikembangkan

- Rentang pelanggan per hari dan dampak pesaing pada pangsa serta ramp-up.
- Lebar ketidakpastian yang mempertimbangkan kelengkapan data lokasi.
- Template investasi awal, HPP, dan biaya tetap dengan sumber atau label contoh.
- Input manual yang menimpa default dan asumsi yang dapat ditelusuri.
- Modal sendiri, pinjaman, bunga, tenor, dan jadwal pembayaran.
- Monte Carlo arus kas 12-24 bulan dengan grafik P10/P50/P90 dan slider interaktif.
- Titik impas, waktu balik modal, dan peluang kas habis; hasil yang tidak
  mencapai balik modal dalam horizon harus dinyatakan secara eksplisit.
- Sensitivitas dan stress test, termasuk penjualan turun 30%.
- Penjelasan LLM berdasarkan hasil hitung dan ekspor ringkasan PDF finansial.
- Alur Android, pengujian pada perangkat, dan APK siap dipasang.

Perhitungan berasal dari mesin deterministik dan simulasi; LLM hanya
menjelaskan hasil. Semua hasil menggambarkan skenario berdasarkan asumsi.

## Tambahan jika waktu cukup

- Risiko lokasi menjadi skenario hari tutup.
- Perbandingan dua lokasi berdasarkan waktu balik modal.
- Rekomendasi modal aman berdasarkan ambang peluang kas habis yang dinyatakan.
- Pemeriksaan omzet aktual bulanan terhadap rentang proyeksi.

## Pengumpulan

- APK Android; IPA opsional.
- Repository publik dan aktif selama perlombaan.
- Proposal sesuai struktur template panitia, maksimal 25 halaman di luar
  cover, daftar pustaka, dan lampiran.
- Surat pernyataan orisinalitas sesuai template.
- Video YouTube maksimal 5 menit dengan judul
  `Nama Tim | SoftDev - SEVENT X National Competition`.

Penggunaan fondasi GAYATAMA perlu diklarifikasi terhadap syarat karya yang
belum pernah dibuat dan dipublikasikan sebelumnya sebelum pengajuan.

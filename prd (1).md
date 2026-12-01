# PRD — Lokavest

Simulator kelayakan finansial usaha mikro berbasis lokasi, Kota Semarang.

| | |
|---|---|
| Status | Draft 2 · 28 November 2026 |
| Acuan | Proposal Software Development SEVENT X 2026; [lokavest-scope.md](docs/lokavest-scope.md) |
| Target rilis MVP | 30 November 2026 |
| Platform | Website responsif (Android/Capacitor di luar MVP) |

---

## 1. Executive Summary

### Problem Statement

Calon pelaku UMKM di Semarang memilih lokasi dan mengalokasikan modal berdasarkan
intuisi. Mereka tidak punya alat yang menghubungkan potensi lokasi dengan
kebutuhan modal, waktu balik modal, dan risiko kas habis.

### Proposed Solution

Lokavest menggabungkan mesin analisis lokasi berbasis lima indikator dengan simulator keuangan Monte Carlo. 
Hasil analisis mencakup rentang proyeksi kas, titik impas, waktu balik modal, peluang kas habis, 
Return on Investment (ROI), Profit Margin, dan Margin of Safety. 
Seluruh parameter dan asumsi perhitungan dapat ditelusuri serta disesuaikan oleh pengguna.

### Success Criteria

KPI teknis:

1. **Kebenaran hitung.** Titik impas, balik modal, arus kas deterministik, Return on Investment (ROI), Profit Margin, dan 
    Margin of Safety sesuai dengan hasil perhitungan manual menggunakan spreadsheet acuan dalam toleransi ±1% untuk 
    tujuh kasus uji, masing-masing mewakili satu kategori usaha.
2. **Responsivitas.** 1.000 run Monte Carlo × 24 bulan selesai dalam ≤ 300 ms di
   browser (Chrome, laptop i5/Ryzen 5). Grafik ikut berubah ≤ 100 ms setelah
   slider dilepas.
3. **Reprodusibilitas.** Input dan seed yang sama menghasilkan P10/P50/P90 identik
   bit-per-bit.
4. **Aksesibilitas.** Skor Lighthouse Accessibility ≥ 95 pada halaman beranda,
   wizard, dan hasil.

KPI pengguna, diuji dengan 5–10 calon pelaku UMKM:

5. Dengan akun uji yang sudah masuk, ≥ 80% peserta menyelesaikan alur
   "pilih titik → unduh PDF" tanpa bantuan, dengan median waktu ≤ 5 menit.
6. Skor SUS (System Usability Scale) rata-rata ≥ 70.
7. ≥ 80% peserta dapat menjelaskan arti "peluang kas habis" dengan kata-kata
   sendiri setelah membaca halaman hasil.

KPI tambahan, untuk dashboard dan akun:

8. **Sinkronisasi.** Rencana yang disimpan di satu perangkat muncul di perangkat
   lain setelah masuk dan memuat ulang, tanpa rencana hilang atau terhapus yang
   muncul kembali, diuji pada 5 skenario (baru, edit, hapus, konflik, offline).
9. **Dashboard.** Halaman `/beranda` dengan 10 rencana tersimulasi selesai dirender
   dalam ≤ 1,5 detik di laptop i5/Ryzen 5, dan semua kartu menampilkan angka yang
   sama dengan halaman hasil rencana itu.

---

## 2. User Experience & Functionality

### User Personas

| Persona | Gambaran | Kebutuhan utama |
|---|---|---|
| **Calon wirausaha** (utama) | Usia 20–40 tahun, punya tabungan Rp10–100 juta, belum pernah membuka usaha, literasi finansial dasar | "Cukup tidak modal saya, dan kapan balik modal?" |
| **Pelaku UMKM yang ekspansi** | Sudah punya satu gerai dan ingin membuka cabang | Membandingkan dua lokasi dari sisi balik modal |
| **Juri / pendamping UMKM** | Menilai metodologi | Asumsi dan sumber data dapat ditelusuri |

### Kategori usaha

Tujuh kategori sesuai proposal, yang sama dengan `BusinessType` di
`packages/scoring`: `laundry`, `beverages` (minuman/kedai kopi), `food` (warung
makan/cepat saji), `stationery` (fotokopi/percetakan/ATK), `minimarket`, `salon`
(salon/barbershop), dan `pharmacy` (apotek).

### Alur pengguna

```
Landing publik → Daftar / Masuk → Beranda akun (dashboard, US-14)
        → [1] Identitas usaha (nama + 1 dari 7 kategori)
        → [2] Lokasi: pilih titik di peta Semarang → analisis lokasi (API)
        → [3] Penjualan: rentang pelanggan/hari dari lokasi, bisa ditimpa
        → [4] Biaya: template kategori (investasi awal, HPP, biaya tetap), bisa ditimpa
        → [5] Modal: modal sendiri, pinjaman, bunga, tenor
        → [6] Tinjau asumsi → Jalankan simulasi
        → Hasil: grafik P10/P50/P90 + slider, metrik, uji tekanan, penjelasan hasil dan urutan saran AI
        → Unduh PDF  /  Bandingkan dengan lokasi lain
```

Landing, pendaftaran, dan halaman masuk tersedia untuk pengunjung. Akun diperlukan
untuk membuat, membuka, atau melanjutkan rencana, termasuk untuk mengakses
dashboard, simulasi, perbandingan, dan PDF. Pengunjung yang membuka tautan rencana
langsung diarahkan ke halaman masuk (US-15).

### User Stories dan Acceptance Criteria

Fitur bertanda **[W]** wajib ada untuk MVP. Perbandingan dua lokasi (US-13)
ditargetkan untuk MVP dan menjadi fitur pertama yang dipotong jika jadwal tidak
memungkinkan.

#### US-1 · Pilih titik dan jenis usaha [W]

*As a calon wirausaha, I want to memilih titik di peta dan jenis usaha so that
analisis memakai lokasi yang sebenarnya.*

- Dropdown kategori berisi tepat 7 kategori proposal. Empat kategori umum yang ada
  sekarang dihapus.
- Titik di luar batas administratif Kota Semarang ditolak dengan pesan yang
  menyebut alasannya.
- Setelah titik dikonfirmasi, langkah lokasi memanggil `POST /api/v1/analysis`
  dengan token akun. Skor, komponen, dan confidence disimpan ke rencana.
- Saat analisis gagal, termasuk `504` dan `422 INSUFFICIENT_DATA`, tampilkan
  penyebab yang diketahui. Pengguna tetap bisa mengisi perkiraan pelanggan
  secara manual. Hasil dan PDF diberi label "tanpa data lokasi".

#### US-2 · Rentang pelanggan per hari dari lokasi [W]

*As a calon wirausaha, I want to melihat perkiraan pelanggan per hari dari
fasilitas sekitar so that saya tidak menebak dari nol.*

- Sistem menghasilkan rentang `[rendah, tinggi]` pelanggan per hari dari Demand
  Fit dan kategori usaha. Modelnya ada di `packages/scoring`.
- Rumus dan parameter konversi ditampilkan di UI dan didokumentasikan di
  [metodologi keuangan](docs/finance.md). Parameter yang belum didukung data
  diberi label "asumsi simulasi".
- Lokasi dengan Demand Fit lebih tinggi tidak pernah menghasilkan median
  pelanggan lebih rendah jika input lain sama. Hal ini dibuktikan dengan unit test
  monotonisitas.

#### US-3 · Tekanan pesaing mengurangi pangsa dan memperpanjang ramp-up [W]

- Rasio saturasi dari `analyzeCompetition` menurunkan pangsa pelanggan dan
  memperpanjang durasi ramp-up, yaitu bulan sampai omzet mencapai kondisi stabil.
- Lokasi dengan saturasi tinggi menghasilkan ramp-up ≥ lokasi dengan saturasi
  rendah. Dibuktikan dengan unit test.
- UI menyebut jumlah pesaing setara dan dampaknya dalam satu kalimat.

#### US-4 · Kelengkapan data menentukan lebar band [W]

- Pada perkiraan otomatis, `confidenceScore` yang lebih rendah memperlebar
  rentang pelanggan yang masuk ke Monte Carlo jika parameter lokasi lainnya sama.
  P10–P90 kas tetap dihitung dari hasil simulasi.
- Confidence di bawah 60 memunculkan label "data lokasi terbatas" di halaman
  hasil dan PDF.

#### US-5 · Template biaya per kategori [W]

- Setiap kategori punya template investasi awal, HPP (% omzet atau Rp/transaksi),
  dan biaya tetap bulanan (sewa, gaji, utilitas, lain-lain).
- Saat memakai template, seluruh item investasi awal, termasuk stok awal dan
  perizinan, ditampilkan dan masuk ke total investasi. Total yang sama dipakai
  untuk validasi modal, kas awal, balik modal, ROI, dashboard, dan PDF.
- Setiap baris menampilkan sumber (judul + tautan/tahun) atau label **"contoh"**
  jika belum bersumber. Tidak ada angka tanpa salah satu dari keduanya.

#### US-6 · Input manual menimpa default [W]

- Setiap nilai template dan nilai hasil lokasi dapat ditimpa.
- Nilai yang ditimpa ditandai "diubah", dan ada tombol "kembalikan ke default".
- Perubahan batas pelanggan hanya mengubah rentang dan sumber nilai yang diedit.
  Durasi ramp-up dipertahankan. Pengguna dapat mengubah atau mengembalikannya
  melalui kontrol terpisah. Default ramp-up berasal dari analisis lokasi jika
  tersedia. Tanpa analisis, default adalah 0 bulan dan dinyatakan saat tinjau.
- Halaman tinjau asumsi (langkah 6) menampilkan setiap angka beserta sumbernya,
  termasuk durasi ramp-up yang dipakai dan apakah nilainya berasal dari lokasi,
  template, contoh, atau input manual.

#### US-7 · Struktur modal [W]

- Input: modal sendiri (Rp), pinjaman (Rp), bunga (% per tahun), tenor (bulan),
  dan metode angsuran (anuitas).
- Sistem menampilkan angsuran bulanan dan total bunga. Angsuran masuk ke arus kas
  keluar bulanan.
- Validasi: modal sendiri + pinjaman ≥ investasi awal. Jika kurang, tampilkan
  selisihnya dan blokir simulasi.

#### US-8 · Monte Carlo arus kas 12–24 bulan [W]

- Horizon dapat dipilih: 12, 18, atau 24 bulan.
- Default 1.000 run dengan seed tetap per rencana.
- Variabel acak minimal: pelanggan per hari dan harga rata-rata. Distribusi dan
  parameternya ditampilkan di halaman tinjau.
- HPP dalam Rp/transaksi tetap konstan saat harga transaksi berubah dalam undian
  Monte Carlo atau karena slider harga. HPP dalam persentase omzet mengikuti
  pendapatan pada masing-masing jalur.
- Berjalan di browser, dengan fungsi murni dari `packages/scoring`, tanpa
  panggilan API.

#### US-9 · Grafik kas P10/P50/P90 dengan slider [W]

- Grafik saldo kas bulanan menampilkan tiga garis: P10 = **konservatif**,
  P50 = **moderat**, P90 = **optimistis**. Penamaan ini menjembatani istilah di
  proposal.
- Slider minimal untuk harga, pelanggan per hari, dan biaya tetap. Grafik diperbarui
  sesuai KPI #2.
- Grafik punya alternatif teks (tabel per bulan) untuk pembaca layar.

#### US-10 · Titik impas, balik modal, peluang kas habis [W]

As a calon wirausaha, I want to mengetahui tingkat pengembalian investasi, profitabilitas, batas aman penjualan, waktu balik modal, dan risiko kehabisan kas so that saya dapat mengevaluasi kelayakan finansial usaha tanpa memerlukan pengetahuan akuntansi.

Acceptance Criteria

- Titik impas (Break-Even Point): jumlah transaksi minimum per hari agar pendapatan mampu menutup HPP, biaya tetap, dan angsuran pinjaman.

- Waktu balik modal (Payback Period) adalah bulan pertama ketika akumulasi
  arus operasi setelah HPP dan biaya tetap, sebelum cicilan dan pajak, menutup
  investasi awal. Hasil ditampilkan untuk skenario konservatif, moderat, dan
  optimistis. Jika gagal tercapai, tampilkan "tidak balik modal dalam N bulan".

- Peluang kas habis (Cash Depletion Probability) adalah persentase jalur
  simulasi dengan saldo kas negatif pada akhir setidaknya satu bulan dalam
  horizon. Hasil dan PDF menyebutkan waktu pemeriksaan ini. Kekurangan kas di
  tengah bulan berada di luar perhitungan. Balik modal tetap memakai arus
  operasi sesuai definisinya, sehingga perlu dibaca bersama risiko kas habis.

- Return on Investment (ROI): persentase akumulasi laba operasional terhadap total investasi awal selama horizon simulasi 12, 18, atau 24 bulan. Sistem mencantumkan periode pengukuran dan basis perhitungan ROI.

- Profit Margin: persentase laba operasional terhadap total pendapatan pada periode yang dianalisis. Apabila pendapatan bernilai nol, sistem menampilkan keterangan bahwa margin keuntungan tidak dapat dihitung.

- Margin of Safety: persentase selisih antara proyeksi penjualan dan penjualan pada titik impas kas terhadap proyeksi penjualan. Nilai negatif menunjukkan bahwa proyeksi penjualan belum mencapai titik impas. Apabila penjualan bernilai nol atau titik impas tidak dapat dicapai, sistem menampilkan keterangan yang sesuai.

Ketiga indikator tambahan ditampilkan berdasarkan skenario moderat sebagai nilai utama pada halaman hasil.

Seluruh indikator diperbarui ketika pengguna mengubah parameter simulasi melalui slider atau input manual.

Setiap indikator dilengkapi interpretasi dalam bahasa Indonesia sederhana dan definisi teknis melalui tooltip.

Seluruh nilai dihasilkan oleh mesin perhitungan finansial, bukan oleh LLM.

Seluruh hasil bersifat estimatif dan bergantung pada parameter serta asumsi simulasi yang digunakan.

#### US-11 · Sensitivitas dan uji tekanan [W]

- Preset uji tekanan: penjualan −30%, biaya tetap +20%, dan ramp-up +3 bulan.
- Setiap preset menampilkan metrik US-10 sebelum dan sesudah tekanan,
  berdampingan.
- Diagram sensitivitas (tornado) menunjukkan variabel mana yang paling menggeser
  waktu balik modal P50 pada perubahan ±20%.
- Setiap preset uji tekanan menampilkan perubahan ROI, Profit Margin, dan Margin of Safety sebelum dan sesudah perubahan parameter.
- Sistem memberikan interpretasi mengenai dampak perubahan penjualan, biaya tetap, dan durasi ramp-up 
  terhadap profitabilitas serta batas aman penjualan.

#### US-12 · Penjelasan hasil, saran AI, dan ringkasan PDF [W]

- Halaman hasil langsung menampilkan penjelasan bawaan dalam bahasa Indonesia
  dari hasil hitung final. Jika server AI tersedia, AI menulis paragraf penjelasan
  tentang arti hasil itu. AI tidak boleh menulis angka: ia memakai penanda yang
  diisi server dari hasil hitung, dan teks yang berisi digit, penanda asing, atau
  klaim kepastian ditolak. Risiko dan langkah berikutnya tetap disusun secara
  deterministik dengan urutan tetap. Kegagalan jaringan, timeout, atau respons
  tidak valid mempertahankan penjelasan bawaan.
- PDF berisi identitas usaha, lokasi dan skor, asumsi beserta sumbernya, grafik P10/P50/P90, 
  seluruh metrik US-10 termasuk ROI, Profit Margin, dan Margin of Safety, hasil uji tekanan, 
  interpretasi finansial, serta disclaimer estimatif. Penjelasan hasil analisis menggunakan bahasa Indonesia 
  sederhana yang menjelaskan tingkat pengembalian investasi, persentase keuntungan, dan batas 
  aman penjualan berdasarkan hasil perhitungan sistem.
- PDF dibuat di sisi klien, memakai ulang `report-export.ts`, ukuran ≤ 2 MB.
  Jika analisis lokasi gagal, PDF menampilkan label "tanpa data lokasi" pada
  bagian skor.

#### US-13 · Bandingkan dua lokasi dari sisi balik modal [T, target MVP]

*As a pelaku UMKM yang ekspansi, I want to membandingkan dua titik dengan asumsi
biaya yang sama so that saya tahu lokasi mana yang lebih cepat balik modal.*

- Pengguna menduplikasi rencana dan mengganti titik. Biaya dan modal tetap sama
  kecuali diubah.
- Tampilan berdampingan: skor lokasi, rentang pelanggan, balik modal P10/P50/P90,
  dan peluang kas habis.
- Sistem menyebut lokasi yang lebih unggul hanya jika balik modal P50 berbeda ≥ 2
  bulan. Jika selisihnya lebih kecil, sistem menyatakan "setara dalam
  ketidakpastian".

#### US-14 · Dashboard ringkasan rencana [W]

*As a calon wirausaha dengan beberapa ide usaha, I want to melihat semua rencanaku
dalam satu layar so that saya bisa menilai mana yang paling layak tanpa membuka
satu per satu.*

- Setelah masuk, halaman `/beranda` menampilkan dashboard bila pengguna punya
  minimal satu rencana. Jika belum ada, tampilkan ajakan membuat rencana pertama.
- Empat kartu ringkasan: jumlah rencana (tersimulasi vs draft), rata-rata balik
  modal skenario moderat, peluang kas habis tertinggi beserta nama rencananya, dan
  total investasi awal.
- Grafik arus kas P10/P50/P90 untuk rencana terpilih, dengan tooltip per bulan
  (konservatif, moderat, optimistis) dan tabel angka per bulan sebagai alternatif
  teks.
- Donat rincian investasi awal rencana terpilih, dengan legenda nilai per item dan
  tautan ke langkah biaya.
- Dua kartu wawasan dari hasil hitung (bukan dari model bahasa): ringkasan hasil
  dan satu risiko utama beserta langkah berikutnya.
- Tabel rencana terbaru: jenis, modal awal, balik modal, peluang kas habis, dan
  status. Draft menampilkan langkah terakhir yang diselesaikan.
- Pengguna dapat berganti rencana terpilih tanpa memuat ulang halaman.
- Angka hasil pada dashboard berasal dari rencana pengguna dan memakai model,
  asumsi, pengaturan tersimpan, seed, dan jumlah run yang sama dengan halaman
  hasil saat rencana dibuka. Rencana draft hanya menampilkan angka yang sudah
  tersimpan pada langkah isian terkait.
- Layout satu kolom di layar sempit, tanpa gulir horizontal pada halaman.

#### US-15 · Rencana tersimpan di akun [W]

*As a calon wirausaha, I want to rencanaku tersimpan di akunku so that saya bisa
melanjutkannya dari perangkat lain dan tidak kehilangannya.*

- Lindungi rute dashboard, rencana, simulasi, dan perbandingan dengan sesi akun.
  Jika pengguna belum masuk, arahkan ke halaman masuk. Setelah berhasil masuk,
  buka kembali tujuan internal awal jika dapat diakses akun tersebut. Gunakan
  `/beranda` jika tujuan kosong, sudah dihapus, atau tidak dapat diakses.
- Muat rencana dari akun, gabungkan dengan salinan perangkat yang terkait UID
  akun tersebut, dan kirim setiap simpanan ke akun di latar belakang.
- Bila perangkat dan akun berbeda untuk rencana yang sama, salinan dengan
  `updatedAt` terbaru menang; bila sama, salinan akun menang.
- Rencana yang dihapus tidak muncul kembali, walau penghapusan ke akun gagal
  karena jaringan; penghapusan dicoba ulang pada pemuatan berikutnya.
- Saat jaringan putus dan sesi akun masih dikenali, pengguna dapat memakai
  salinan kerja akun di perangkat. Simpan perubahan secara lokal. Coba ulang
  sinkronisasi saat koneksi pulih atau saat halaman dimuat kembali. Tampilkan
  status "Tersimpan di akunmu", "Menyinkronkan ke akun…",
  "Belum tersinkron, dicoba lagi nanti", atau "Tersimpan di perangkat ini"
  sesuai kondisi.
- Draft tamu dari versi sebelumnya tetap ada di penyimpanan perangkat. Draft
  tersebut tidak muncul di dashboard akun dan tidak diimpor atau disinkronkan
  otomatis.
- Batas 50 rencana per akun. Rencana ke-51 ditolak dengan pesan yang jelas.
- Rencana hanya dapat dibaca dan ditulis oleh pemiliknya lewat API dengan token
  login yang diverifikasi; aturan Firestore menolak semua akses langsung dari
  klien.
- Data yang disimpan divalidasi di server: kunci tak dikenal dibuang dan setiap
  angka dibatasi rentangnya.

### Non-Goals (MVP)

- Aplikasi Android/APK dan pengujian pada perangkat.
- Rencana tamu, halaman rencana contoh bawaan, dan impor draft tamu lama ke akun.
- Fitur [T] lain: risiko lokasi sebagai hari tutup, rekomendasi modal aman, dan
  cek kesehatan bulanan.
- Wilayah di luar Kota Semarang.
- Pencatatan transaksi, pembukuan, persediaan, dan operasional usaha (sesuai
  Batasan 1.6.4 proposal).
- Sinkronisasi waktu nyata antarperangkat, penyuntingan bersama, dan berbagi
  rencana antarakun. Sinkronisasi ke akun hanya terjadi saat memuat dan saat
  menyimpan (US-15).
- Pajak, depresiasi, dan inflasi.
- Routing jarak jalan dan data banjir InaRISK (lihat [roadmap.md](docs/roadmap.md)).

---

## 3. AI System Requirements

### Tool Requirements

| Kebutuhan | Pemakaian |
|---|---|
| Groq API, `openai/gpt-oss-20b` | Mengurutkan risiko dan langkah berikutnya. Panggilan dan kunci berada di server. |
| Template deterministik | Menyusun judul, ringkasan, risiko, dan saran dari hasil hitung. Urutan bawaan dipakai ketika Groq tidak tersedia atau keluarannya tidak valid. |
| `POST /api/v1/finance/narrative` | Menerima angka hasil dan ID kategori serta preset yang dikenali. Mengembalikan `{ headline, summary, risks, nextSteps, generatedBy }`. |

Model mengembalikan dua daftar indeks. Server memilih kalimat berdasarkan
indeks tersebut. Isi kalimat, tanda, satuan, dan nilai selalu berasal dari
hasil simulasi dan template deterministik.

### Evaluation Strategy

1. **Validasi urutan dan isi.** Setiap daftar harus memuat semua indeks yang sah
   tepat sekali. Jika bentuk, panjang, atau indeks tidak valid, pakai urutan
   bawaan. Pastikan judul, ringkasan, dan setiap kalimat tetap identik setelah
   pengurutan sehingga angka, tanda, satuan, dan skenario terjaga.
2. **Golden set.** 21 kasus (7 kategori × kondisi sehat/berisiko/tidak balik
   modal). Kriteria lulus:
   - 100% menjaga angka dan makna hasil hitung, termasuk ketika memakai urutan bawaan;
   - ≥ 90% menyebut status balik modal dengan benar, termasuk "tidak balik modal";
   - 0 kasus berisi janji keuntungan ("pasti untung", "dijamin").
3. **Keterbacaan.** Rata-rata kalimat ≤ 20 kata dan tidak ada istilah P10/P50/P90
   tanpa penjelasan. Diperiksa manual pada golden set.
4. **Latensi.** Target p95 Groq ≤ 8 detik. UI menampilkan urutan bawaan sejak awal. Server memakai urutan itu ketika permintaan melebihi timeout.

---

## 4. Technical Specifications

### Architecture Overview

```
apps/web (React 19 + Vite)                     apps/api (NestJS 11)
┌──────────────────────────────┐   HTTP   ┌──────────────────────────────┐
│ Wizard /beranda (6 langkah)  │ ───────► │ /analysis  (sudah ada)       │
│ Hasil + slider + PDF         │ ◄─────── │ /finance/narrative (baru)    │
│ Dashboard ringkasan          │          │ Groq + template cadangan     │
│ Monte Carlo di browser ──┐   │          │ /plans (baru) → Firestore    │
└──────────────────────────┼───┘          └──────────────┬───────────────┘
                           ▼                             ▼
              packages/scoring (TypeScript murni, tanpa I/O)
              ├── lokasi: 5 komponen, confidence (sudah ada)
              └── finance/ (baru): templates, demand-to-customers,
                  loan, cashflow, monteCarlo, metrics, stress
```

- **Modul baru `packages/scoring/src/finance/`** mengikuti aturan paket: tanpa
  dependensi runtime, tanpa I/O, dan semua konstanta di satu file.
  - **Financial Metrics**: Modul `metrics` mencakup perhitungan titik impas,
  balik modal, peluang kas habis, Return on Investment (ROI), Profit Margin,
  dan Margin of Safety.
- **ROI**: Persentase akumulasi laba operasional terhadap total investasi awal
  selama horizon simulasi.
- **Profit Margin**: Persentase laba operasional terhadap total pendapatan
  selama horizon simulasi.
- **Margin of Safety**: Persentase selisih antara proyeksi penjualan dan
  penjualan pada titik impas kas terhadap proyeksi penjualan pada periode
  yang sama.
- Ketiga indikator tambahan dihitung pada setiap run Monte Carlo dan
  diagregasi menggunakan median (P50).
- Perhitungan menangani kondisi keuntungan, kerugian, pembagi bernilai nol,
  dan titik impas yang tidak dapat dicapai. Nilai yang tidak dapat dihitung
  tidak ditampilkan sebagai 0%.
- **RNG**: PRNG ber-seed yang ditulis di paket (mis. mulberry32), bukan
  `Math.random`.
- **Simulasi di browser** supaya slider responsif dan API tidak terbebani. API
  dipakai untuk data lokasi, pengurutan saran, dan sinkronisasi rencana.
- **Penyimpanan rencana**: tipe `Plan` di `apps/web/src/features/home/plans.ts`
  diperluas dengan `signal`, `costs`, `capital`, `seed`, dan `updatedAt`.
  Validasi saat baca tetap dipertahankan. `localStorage` per UID adalah salinan
  kerja perangkat. `users/{uid}/plans/{planId}` adalah salinan akun jangka
  panjang. Penggabungan kedua salinan memakai `updatedAt` (US-15).
- **Dashboard** menghitung ulang simulasi di browser dengan seed dan jumlah run
  yang sama dengan halaman hasil. Angka dihitung dari pengaturan rencana yang tersimpan.

### Integration Points

| Integrasi | Status | Catatan |
|---|---|---|
| `POST /api/v1/analysis` | Ada | Dipanggil dari langkah lokasi wizard; butuh login |
| `POST /api/v1/compare-locations` | Ada | Tidak dipakai US-13: skor kedua lokasi sudah tersimpan di rencana, balik modal dihitung di klien |
| `POST /api/v1/finance/narrative` | Ada | Token akun, skema Zod, throttling 10 per menit. Urutan bawaan tetap tersedia saat permintaan gagal. |
| `GET/PUT/DELETE /api/v1/plans` | Ada | Rencana milik pemanggil (US-15); token diverifikasi, Zod, batas 50 rencana, edit terbaru menang |
| Geoapify / Overpass / snapshot OSM | Ada | Sumber POI; snapshot menjaga demo saat jaringan gagal |
| Photon geocoder | Ada | Pencarian alamat di langkah lokasi |
| Firebase Auth | Ada | Login email/Google. Jika layanan belum dikonfigurasi, landing tetap dapat dibuka dan workspace rencana meminta login. |
| Firestore | Ada | Cache POI, profil, dan rencana pengguna (`users/{uid}/plans`); semua lewat Admin SDK, klien ditolak aturan |
| Hosting | TBD | `architecture.md` menyebut Firebase Hosting + Cloud Run; perlu konfirmasi tim |

### Security & Privacy

- Kunci Groq, Geoapify, Google Places, dan Firebase Admin hanya di server. Hanya
  variabel `VITE_*` yang boleh masuk bundle.
- Payload ke LLM berisi ringkasan angka, label kategori dan preset yang baku,
  serta saran deterministik. Nama usaha, alamat, email, dan UID dikecualikan.
- Rencana tersimpan di `localStorage` per UID. Untuk pengguna yang sudah masuk,
  rencana juga dikirim ke akunnya sendiri (US-15). Akses rencana dibatasi pada
  akun pemilik.
- Semua input API divalidasi Zod di batas server. Input wizard divalidasi di klien
  (rentang angka, bilangan bulat, batas atas).
- Setiap halaman hasil dan PDF memuat disclaimer: hasil bersifat estimatif dan
  tidak menggantikan survei lapangan, konsultasi profesional, atau perizinan
  (Batasan 1.6.7 proposal).

### Testing

- Unit test (Vitest) untuk setiap fungsi `finance/`: anuitas, arus kas
  deterministik, metrik, monotonisitas, reprodusibilitas seed, dan kasus "tidak
  balik modal".
- Verifikasi manual: 7 kasus acuan dihitung di spreadsheet dan dicocokkan (KPI
  #1).
- Tes fungsional mencakup login lalu pembuatan rencana, akses langsung ke tautan
  rencana sebelum login, serta kembali ke tujuan yang berhak diakses setelah
  login. Uji juga batas antar-akun, alur titik → simulasi → PDF, dan perbandingan.
- Tes pemulihan mencakup sesi akun yang dikenali saat offline, penyuntingan dan
  penghapusan lokal, serta sinkronisasi saat koneksi kembali. Uji fallback
  input manual saat analisis lokasi gagal dan urutan bawaan saat AI gagal.
- Tes regresi finansial mencakup total template tujuh kategori, validasi modal
  dengan seluruh investasi awal, override pelanggan yang mempertahankan
  ramp-up, HPP tetap dalam Rp/transaksi saat harga berubah, serta kesesuaian
  definisi risiko kas habis antara hasil dan PDF.
- Pemeriksaan aksesibilitas dengan Lighthouse dan navigasi keyboard.

---

## 5. Risks & Roadmap

### Phased Rollout

| Fase | Waktu | Isi |
|---|---|---|
| **Sprint 1** | 26–27 Nov | `finance/` + test; wizard 7 kategori; langkah biaya, modal, tinjau; hasil Monte Carlo + slider; dashboard ringkasan (US-14); rencana tersimpan di akun (US-15) |
| **Sprint 2** | 27–28 Nov | Integrasi `/analysis` ke wizard (US-1–4); uji tekanan; narasi LLM; PDF keuangan; perbandingan dua lokasi |
| **Sprint 3 / MVP** | 28–30 Nov | UI/UX, aksesibilitas, uji pengguna, deployment, README, video demo |
| **v1.1** | Setelah lomba | Risiko lokasi → hari tutup; rekomendasi modal aman (ambang peluang kas habis); cek kesehatan bulanan; berbagi rencana dan sinkronisasi waktu nyata |
| **v2.0** | TBD | Aplikasi Android (Capacitor); InaRISK; routing jaringan jalan; kalibrasi model dengan data UMKM nyata |

### Technical Risks

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Model skor → pelanggan belum tervalidasi empiris | Proyeksi bisa bias sistematis | Label "asumsi simulasi"; input manual menimpa; band dilebarkan saat confidence rendah |
| Template biaya tanpa sumber yang memadai | Kredibilitas di mata juri | Wajib sumber atau label "contoh" (US-5); kumpulkan sumber sebelum Sprint 2 |
| Waktu 4 hari | Fitur terpotong | MoSCoW: US-13 dipotong pertama jika Sprint 2 molor |
| Overpass/Geoapify lambat atau gagal saat demo | Langkah lokasi gagal | Snapshot OSM untuk area demo; fallback input manual |
| Groq gagal, lambat, atau mengirim urutan yang tidak valid | Prioritas saran tidak tersedia | Validasi indeks dan urutan bawaan; timeout 8 detik |
| Monte Carlo lambat di HP kelas bawah | Slider tersendat | Kurangi run saat slider digeser (mis. 200), lalu jalankan 1.000 run saat dilepas |
| Dua perangkat mengedit rencana yang sama sebelum sempat sinkron | Edit lama tertimpa | Edit dengan `updatedAt` terbaru menang; server menolak menimpa salinan yang lebih baru; batas 50 rencana |
| Firestore atau koneksi sinkronisasi gagal | Rencana belum tersinkron | Sesi yang masih dikenali memakai salinan kerja perangkat. Tampilkan status dan coba ulang saat koneksi pulih atau halaman dimuat. |
| Firebase Auth tidak tersedia sebelum login | Pengguna belum dapat membuka workspace | Siapkan akun uji dan sesi aktif sebelum demo. Tampilkan pesan ketika proses masuk gagal. |
| Nama paket `@framing/*`, ID Android `id.framing.app`, kunci localStorage lama, dan nama repo GitHub masih memakai Framing | Tidak terlihat pengguna, tetapi tidak seragam | Sengaja dipertahankan; ganti hanya bersama migrasi |

---

## Skenario demo juri

1. Siapkan akun uji, pastikan sesi aktif dan data peta untuk titik Semarang
   tersedia. Demonstrasikan pembuatan rencana, analisis titik, konfirmasi
   asumsi, simulasi, uji tekanan, dan ekspor PDF dari rencana tersebut.
2. Saat sumber peta gagal, gunakan snapshot OSM jika tersedia. Jika skor tetap
   tidak dapat dihitung, lanjutkan dengan estimasi pelanggan manual dan
   perlihatkan label "tanpa data lokasi".
3. Jika AI gagal, lanjutkan dengan penjelasan dan urutan saran bawaan.
4. Jika sinkronisasi gagal pada sesi aktif, tunjukkan status simpan perangkat.
   Setelah koneksi pulih, muat ulang pada perangkat kedua untuk menunjukkan
   rencana tersinkron ke akun.

## Pertanyaan terbuka

1. Sumber referensi biaya per kategori: siapa yang mengumpulkan, dan dari mana
   (literatur, survei harga, marketplace)?
2. Target hosting final dan domain untuk link aplikasi di proposal.

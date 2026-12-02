# Model keuangan

Mesin ada di [packages/scoring/src/finance/](../packages/scoring/src/finance/):
TypeScript murni, tanpa I/O, dijalankan di browser. Semua konstanta ada di
`constants.ts`. Rancangan produk ada di [prd.md](prd.md).

Semua angka di bawah adalah **asumsi simulasi**, bukan hasil pengukuran. Layar
dan PDF menyebutnya demikian.

## Dari lokasi ke pelanggan per hari

```
pangsa  = 1 / (1 + 0,3 × rasio saturasi)           (minimum 0,35)
tengah  = kapasitas kategori × Demand Fit/100 × pangsa
rentang = tengah × (1 ± lebar)
lebar   = 0,20 + 0,004 × (100 − keyakinan data)    (maksimum 0,60)
ramp-up = bulan dasar kategori + 1,5 × min(rasio saturasi, 2)
```

- Demand Fit, rasio saturasi, dan keyakinan data berasal dari `/analysis`.
- Keyakinan data yang rendah melebarkan rentang, sesuai fitur "kelengkapan data
  menentukan lebar band".
- Tanpa data lokasi, pengguna mengisi rentang sendiri dan hasil diberi label
  "tanpa data lokasi".

## Monte Carlo

Per skenario (default 1.000, benih tetap per rencana):

1. Tingkat penjualan ditarik sekali dari distribusi segitiga `[rendah, tengah, tinggi]`.
2. Faktor harga: normal(1; 0,05).
3. Setiap bulan: derau normal(1; 0,08), dikali kurva ramp-up (mulai 40%).
4. `arus operasi = omzet × (1 − HPP) − biaya tetap`; angsuran dikurangkan selama tenor.
5. Kas awal = modal sendiri + pinjaman − investasi awal.

Keluaran: kas bulanan P10 (konservatif), P50 (moderat), P90 (optimistis).

## Metrik

| Metrik | Definisi |
|---|---|
| Titik impas | pelanggan/hari saat margin menutup biaya tetap + angsuran |
| Balik modal | bulan pertama laba operasi kumulatif (sebelum angsuran) ≥ investasi awal. `null` = tidak tercapai, ditulis "tidak balik modal dalam N bulan" |
| Peluang kas habis | porsi skenario dengan saldo kas < 0 di bulan mana pun |

Balik modal skenario konservatif membaca persentil ke-90 bulan (lambat), bukan P10.

### ROI, Profit Margin, Margin of Safety (US-10)

Dihitung per simulasi (`packages/scoring/src/finance/metrics.ts`), lalu diringkas
sebagai P10 / P50 / P90 di `FinanceResult.metrics`. Nilai utama di halaman hasil
adalah **P50 (skenario moderat)**. Semua berupa rasio (0,25 = 25%); pembulatan
hanya di tampilan.

Laba operasional = `omzet × (1 − HPP) − biaya tetap` per bulan, sebelum angsuran
pinjaman (basis yang sama dengan balik modal). Total dijumlahkan selama horizon
(12, 18, atau 24 bulan).

| Metrik | Rumus | Tidak tersedia (`null`) bila |
|---|---|---|
| ROI | Σ laba operasional ÷ investasi awal | investasi awal ≤ 0 |
| Profit Margin | Σ laba operasional ÷ Σ omzet | omzet ≤ 0 |
| Margin of Safety | (omzet bulanan proyeksi − omzet bulanan impas) ÷ omzet bulanan proyeksi | omzet proyeksi ≤ 0, atau titik impas tak terhingga (HPP 100%) |

- Omzet proyeksi = tingkat penjualan simulasi × hari buka × harga × faktor harga,
  pada kondisi mapan (tanpa ramp-up dan derau bulanan).
- Omzet impas = `(biaya tetap + angsuran) ÷ (1 − HPP)`, sama dengan titik impas
  pelanggan/hari dikali harga dan hari buka. Nilai negatif berarti proyeksi di bawah impas.
- Pembagian nol, NaN, dan Infinity menghasilkan `null`, bukan 0%. Ringkasan P10/P50/P90
  hanya memakai simulasi yang bisa dihitung; `computableShare` menunjukkan porsinya.
  Bila tak ada yang bisa dihitung, semua persentil `null` dan UI menulis "tidak tersedia".
- Uji tekanan memakai fungsi yang sama, jadi sebelum/sesudah dapat dibandingkan.
- Batas: ROI memakai laba sebelum angsuran, tidak mencakup pajak, depresiasi, atau inflasi (di luar MVP).

## Uji tekanan dan sensitivitas

- Preset: penjualan −30%, biaya tetap +20%, ramp-up +3 bulan. Memakai benih yang
  sama dengan kasus dasar, jadi selisih berasal dari tekanan, bukan keberuntungan.
- Sensitivitas (diagram tornado): tiap variabel dibuat 20% lebih buruk dan 20%
  lebih baik, satu per satu, lalu dibaca balik modal P50-nya. Setiap variasi
  memakai Monte Carlo dengan seed dan jumlah run yang sama dengan kasus dasar.
- Batang "Harga jual" mengubah harga tetapi membiarkan HPP per pembeli dalam
  Rupiah tetap, sama seperti slider harga di halaman hasil. Jadi porsi HPP
  terhadap harga ikut bergeser (40% pada harga awal menjadi 33,3% saat harga
  +20%). Sebelum 2 Desember 2026 porsi itu ikut tetap, sehingga HPP dalam Rupiah
  ikut naik bersama harga dan batang harga selalu sama dengan batang pembeli.

## Penjelasan LLM

`POST /api/v1/finance/narrative` menerima angka dan ID kategori serta preset yang
dibatasi skema. Judul, ringkasan, risiko, dan langkah berikutnya selalu disusun
server dari hasil simulasi. Model bahasa hanya menulis satu paragraf penjelasan
(`explanation`) tentang arti hasil itu, dengan aturan berikut
(`fillExplanation` di `packages/scoring/src/finance/narrative.ts`):

- Model tidak boleh menulis angka. Ia memakai penanda seperti `{pembeli_minimal}`
  dan server mengisinya dengan angka dari hasil simulasi.
- Penanda yang tidak dikenal, kata janji ("pasti", "dijamin"), istilah teknis
  ("titik impas", "ROI"), atau lebih dari enam kalimat membuat penjelasan ditolak.
- Jika ditolak atau layanan gagal, penjelasan bawaan (template) yang tampil.

Halaman hasil, narasi, dan PDF memakai skenario yang sama. Uji tekanan dan
sensitivitas berjalan di Web Worker jika tersedia. Diagram sensitivitas memakai
balik modal P50 dari simulasi dengan seed dan jumlah run yang sama untuk setiap
variasi ±20%. Versi model dicantumkan pada pengaturan tersimpan dan PDF.

## Dasar literatur

Seperti skor lokasi (lihat [methodology.md](methodology.md#what-the-structure-rests-on)),
rujukan di bawah mendukung **bentuk** model, bukan angkanya. Kapasitas
pelanggan, template biaya, lebar rentang, dan besar derau adalah asumsi
Lokavest sendiri.

| Bagian model | Gagasan yang diikuti | Rujukan |
|---|---|---|
| Ribuan skenario acak untuk menilai rencana usaha | Analisis risiko investasi dengan simulasi Monte Carlo: hasil ditampilkan sebagai sebaran, bukan satu angka | Hertz (1964) |
| Rentang sepi–sedang–ramai sebagai distribusi segitiga | Distribusi segitiga sebagai pengganti distribusi beta ketika data hanya berupa perkiraan rendah, tengah, dan tinggi | Johnson (1997) |
| Derau bulanan dan faktor harga normal | Pembangkitan bilangan acak normal | Box & Muller (1958) |
| Tingkat penjualan diambil sekali per skenario, derau diambil tiap bulan | Memisahkan ketidakpastian yang menetap (perkiraan kita bisa salah) dari variasi bulanan, supaya ketidakpastian tidak hilang dirata-rata | Hertz (1964) |
| Pangsa = 1 / (1 + k × rasio saturasi) | Model Huff dan MCI: pangsa sebuah toko = daya tariknya ÷ daya tarik semua toko. Bentuk Lokavest adalah kasus daya tarik toko sendiri = 1 dan daya tarik pesaing = k × rasio | Huff (1964); Nakanishi & Cooper (1974) |
| Uji tekanan memakai seed yang sama | *Common random numbers*: membandingkan skenario dengan bilangan acak yang sama agar selisihnya berasal dari perubahan, bukan keberuntungan | Law (2015) |
| Diagram tornado ±20% | Analisis sensitivitas satu variabel sekaligus. Batasnya: tidak menangkap efek gabungan beberapa variabel | Eschenbach (1992); Saltelli & Annoni (2010) |
| Titik impas, Margin of Safety, Profit Margin | Analisis biaya–volume–laba | Buku teks akuntansi manajemen, misalnya Horngren dkk., *Cost Accounting* |
| Balik modal, ROI, cicilan anuitas | Penilaian investasi dasar | Buku teks keuangan perusahaan, misalnya Brealey, Myers & Allen, *Principles of Corporate Finance* |
| Peluang kas habis | Usaha kecil jarang menyimpan banyak kas: median 27 hari pengeluaran, restoran 16 hari (data AS, 2016) | JPMorgan Chase Institute (2016) |

Metode ini masih dipakai sekarang untuk keputusan yang mirip:

- Fabianová dkk. (2023) menyusun langkah penilaian proyek investasi berbasis
  Monte Carlo: peramalan input, simulasi NPV, dan analisis sensitivitas.
- Crum & Rayhorn (2019) memakai Monte Carlo untuk memproyeksikan laporan keuangan
  dan kebutuhan dana tambahan sebuah **usaha kecil**.

Keduanya menunjukkan metodenya lazim, bukan memvalidasi angka Lokavest.

### Batas yang diakui

- Tidak ada pola musiman (Ramadan, Lebaran, libur kampus). Derau bulanan saling bebas.
- Pajak tidak dihitung. Untuk usaha perorangan, omzet sampai Rp500 juta setahun
  tidak dikenai PPh final 0,5% (PP 55/2022), jadi kebanyakan rencana kecil tidak terdampak.
- Gaji pemilik tidak dihitung sebagai biaya.
- Balik modal dan ROI tidak didiskonto (nilai waktu uang diabaikan).
- Deposit sewa dan stok awal dihitung sebagai investasi yang harus kembali,
  walaupun sebagian bisa diambil lagi. Balik modal karenanya cenderung konservatif.
- Kapasitas pelanggan per kategori dan semua template biaya masih `contoh`.

### Rujukan

- Box, G. E. P., & Muller, M. E. (1958). A note on the generation of random
  normal deviates. *The Annals of Mathematical Statistics, 29*(2), 610–611.
- Crum, M., & Rayhorn, C. (2019). Using Monte Carlo simulation for pro forma
  financial statements. *Journal of Accounting and Finance, 19*(5).
- Eschenbach, T. G. (1992). Spiderplots versus tornado diagrams for sensitivity
  analysis. *Interfaces, 22*(6), 40–46. https://doi.org/10.1287/inte.22.6.40
- Fabianová, J., Janeková, J., Fedorko, G., & Molnár, V. (2023). A comprehensive
  methodology for investment project assessment based on Monte Carlo
  simulation. *Applied Sciences, 13*(10), 6103. https://doi.org/10.3390/app13106103
- Hertz, D. B. (1964). Risk analysis in capital investment. *Harvard Business
  Review*, January–February 1964, 95–106.
- Huff, D. L. (1964). Defining and estimating a trading area. *Journal of
  Marketing, 28*(3), 34–38. https://doi.org/10.1177/002224296402800307
- JPMorgan Chase Institute. (2016). *Cash is king: Flows, balances, and buffer
  days*. https://www.jpmorganchase.com/institute/all-topics/business-growth-and-entrepreneurship/report-cash-flows-balances-and-buffer-days
- Johnson, D. (1997). The triangular distribution as a proxy for the beta
  distribution in risk analysis. *The Statistician, 46*.
  https://doi.org/10.1111/1467-9884.00091
- Law, A. M. (2015). *Simulation modeling and analysis* (5th ed.). McGraw-Hill.
- Nakanishi, M., & Cooper, L. G. (1974). Parameter estimation for a
  multiplicative competitive interaction model: Least squares approach.
  *Journal of Marketing Research, 11*(3), 303–311. https://doi.org/10.2307/3151146
- Republik Indonesia. (2022). *Peraturan Pemerintah Nomor 55 Tahun 2022*.
- Saltelli, A., & Annoni, P. (2010). How to avoid a perfunctory sensitivity
  analysis. *Environmental Modelling & Software, 25*(12), 1508–1517.

## Data biaya

Semua baris di `constants.ts` berlabel `contoh`: titik awal ilustratif tanpa
sumber. Ganti `source` menjadi `literatur` dan isi `reference` hanya bila ada
rujukan nyata. UI menampilkan labelnya apa adanya.

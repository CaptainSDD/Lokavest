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
- Sensitivitas: tiap variabel ±20% pada jalur tengah tanpa keacakan.

## Penjelasan LLM

`POST /api/v1/finance/narrative` menerima angka dan ID kategori serta preset yang
dibatasi skema. Model bahasa mengembalikan urutan indeks untuk risiko dan langkah
berikutnya. Server menyusun setiap kalimat, angka, dan interpretasi dari hasil
simulasi. Setiap indeks harus muncul tepat sekali. Jika layanan gagal, saran
tampil dengan urutan bawaan.

Halaman hasil, narasi, dan PDF memakai skenario yang sama. Uji tekanan dan
sensitivitas berjalan di Web Worker jika tersedia. Diagram sensitivitas memakai
balik modal P50 dari simulasi dengan seed dan jumlah run yang sama untuk setiap
variasi ±20%. Versi model dicantumkan pada pengaturan tersimpan dan PDF.

## Data biaya

Semua baris di `constants.ts` berlabel `contoh`: titik awal ilustratif tanpa
sumber. Ganti `source` menjadi `literatur` dan isi `reference` hanya bila ada
rujukan nyata. UI menampilkan labelnya apa adanya.

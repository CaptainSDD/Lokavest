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

## Uji tekanan dan sensitivitas

- Preset: penjualan −30%, biaya tetap +20%, ramp-up +3 bulan. Memakai benih yang
  sama dengan kasus dasar, jadi selisih berasal dari tekanan, bukan keberuntungan.
- Sensitivitas: tiap variabel ±20% pada jalur tengah tanpa keacakan.

## Penjelasan LLM

`POST /api/v1/finance/narrative` menerima angka hasil, bukan rencana. Teks model
dipakai hanya jika:

1. semua angkanya ada di ringkasan (`narrativeNumbersAreGrounded`), dan
2. tidak berisi janji untung ("pasti", "dijamin", …).

Jika tidak, template deterministik yang dipakai. Batas pemeriksaan: angka
dicocokkan tanpa memperhatikan satuan, jadi "5 bulan" lolos bila "Rp5 juta" ada
di ringkasan.

## Data biaya

Semua baris di `constants.ts` berlabel `contoh`: titik awal ilustratif tanpa
sumber. Ganti `source` menjadi `literatur` dan isi `reference` hanya bila ada
rujukan nyata. UI menampilkan labelnya apa adanya.

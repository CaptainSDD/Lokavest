# PRD — Lokavest

Simulator kelayakan finansial usaha mikro berbasis lokasi, Kota Semarang.

| | |
|---|---|
| Status | Draft 1 · 26 November 2026 |
| Acuan | Proposal Software Development SEVENT X 2026; [lokavest-scope.md](lokavest-scope.md) |
| Target rilis MVP | 30 November 2026 |
| Platform | Website responsif (Android/Capacitor di luar MVP) |

---

## 1. Executive Summary

### Problem Statement

Calon pelaku UMKM di Semarang memilih lokasi dan mengalokasikan modal berdasarkan
intuisi. Mereka tidak punya alat yang menghubungkan potensi lokasi dengan
kebutuhan modal, waktu balik modal, dan risiko kas habis.

### Proposed Solution

Lokavest menggabungkan mesin analisis lokasi yang sudah ada (lima indikator)
dengan simulator keuangan Monte Carlo. Hasilnya berupa rentang proyeksi kas,
titik impas, waktu balik modal, dan peluang kas habis. Semua asumsi dapat
ditelusuri dan diubah pengguna.

### Success Criteria

KPI teknis:

1. **Kebenaran hitung.** Titik impas, balik modal, dan arus kas deterministik
   cocok dengan hitungan manual (spreadsheet acuan) dalam toleransi ±1% untuk
   7 kasus uji, satu per kategori.
2. **Responsivitas.** 1.000 run Monte Carlo × 24 bulan selesai dalam ≤ 300 ms di
   browser (Chrome, laptop i5/Ryzen 5). Grafik ikut berubah ≤ 100 ms setelah
   slider dilepas.
3. **Reprodusibilitas.** Input dan seed yang sama menghasilkan P10/P50/P90 identik
   bit-per-bit.
4. **Aksesibilitas.** Skor Lighthouse Accessibility ≥ 95 pada halaman beranda,
   wizard, dan hasil.

KPI pengguna, diuji dengan 5–10 calon pelaku UMKM:

5. ≥ 80% peserta menyelesaikan alur "pilih titik → unduh PDF" tanpa bantuan,
   dengan median waktu ≤ 5 menit.
6. Skor SUS (System Usability Scale) rata-rata ≥ 70.
7. ≥ 80% peserta dapat menjelaskan arti "peluang kas habis" dengan kata-kata
   sendiri setelah membaca halaman hasil.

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
Beranda → [1] Identitas usaha (nama + 1 dari 7 kategori)
        → [2] Lokasi: pilih titik di peta Semarang → analisis lokasi (API)
        → [3] Penjualan: rentang pelanggan/hari dari lokasi, bisa ditimpa
        → [4] Biaya: template kategori (investasi awal, HPP, biaya tetap), bisa ditimpa
        → [5] Modal: modal sendiri, pinjaman, bunga, tenor
        → [6] Tinjau asumsi → Jalankan simulasi
        → Hasil: grafik P10/P50/P90 + slider, metrik, uji tekanan, penjelasan LLM
        → Unduh PDF  /  Bandingkan dengan lokasi lain
```

### User Stories dan Acceptance Criteria

Fitur bertanda **[W]** wajib ada untuk MVP. Perbandingan dua lokasi ikut masuk MVP.

#### US-1 · Pilih titik dan jenis usaha [W]

*As a calon wirausaha, I want to memilih titik di peta dan jenis usaha so that
analisis memakai lokasi yang sebenarnya.*

- Dropdown kategori berisi tepat 7 kategori proposal. Empat kategori umum yang ada
  sekarang dihapus.
- Titik di luar batas administratif Kota Semarang ditolak dengan pesan yang
  menyebut alasannya.
- Setelah titik dikonfirmasi, langkah lokasi memanggil `POST /api/v1/analysis`.
  Skor, komponen, dan confidence disimpan ke rencana.
- Kegagalan API (`504`, `422 INSUFFICIENT_DATA`) ditampilkan dengan penjelasan.
  Pengguna masih bisa lanjut memakai input manual, dan hasilnya diberi label
  "tanpa data lokasi".

#### US-2 · Rentang pelanggan per hari dari lokasi [W]

*As a calon wirausaha, I want to melihat perkiraan pelanggan per hari dari
fasilitas sekitar so that saya tidak menebak dari nol.*

- Sistem menghasilkan rentang `[rendah, tinggi]` pelanggan per hari dari Demand
  Fit dan kategori usaha. Modelnya ada di `packages/scoring`.
- Rumus dan parameter konversi ditampilkan di UI dan didokumentasikan di
  `methodology.md`. Parameter yang belum didukung data diberi label "asumsi
  simulasi".
- Lokasi dengan Demand Fit lebih tinggi tidak pernah menghasilkan median
  pelanggan lebih rendah jika input lain sama. Hal ini dibuktikan dengan unit test
  monotonisitas.

#### US-3 · Tekanan pesaing menurunkan pangsa dan ramp-up [W]

- Rasio saturasi dari `analyzeCompetition` menurunkan pangsa pelanggan dan
  memperpanjang durasi ramp-up, yaitu bulan sampai omzet mencapai kondisi stabil.
- Lokasi dengan saturasi tinggi menghasilkan ramp-up ≥ lokasi dengan saturasi
  rendah. Dibuktikan dengan unit test.
- UI menyebut jumlah pesaing setara dan dampaknya dalam satu kalimat.

#### US-4 · Kelengkapan data menentukan lebar band [W]

- Lebar sebaran pelanggan dalam Monte Carlo diturunkan dari `confidenceScore`.
  Confidence yang lebih rendah menghasilkan band P10–P90 yang lebih lebar.
- Confidence di bawah 60 memunculkan label "data lokasi terbatas" di halaman
  hasil dan PDF.

#### US-5 · Template biaya per kategori [W]

- Setiap kategori punya template investasi awal, HPP (% omzet atau Rp/transaksi),
  dan biaya tetap bulanan (sewa, gaji, utilitas, lain-lain).
- Setiap baris menampilkan sumber (judul + tautan/tahun) atau label **"contoh"**
  jika belum bersumber. Tidak ada angka tanpa salah satu dari keduanya.

#### US-6 · Input manual menimpa default [W]

- Setiap nilai template dan nilai hasil lokasi dapat ditimpa.
- Nilai yang ditimpa ditandai "diubah", dan ada tombol "kembalikan ke default".
- Halaman tinjau asumsi (langkah 6) menampilkan sumber setiap angka: lokasi,
  template, contoh, atau manual.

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

- **Titik impas operasional**: transaksi per hari agar omzet = HPP + biaya tetap
  + angsuran.
- **Waktu balik modal**: bulan pertama kas kumulatif ≥ investasi awal, ditampilkan
  untuk P10/P50/P90. Jika tidak tercapai, tampilkan **"tidak balik modal dalam N
  bulan"** secara eksplisit, bukan angka kosong.
- **Peluang kas habis**: % run yang saldo kasnya < 0 di bulan mana pun dalam
  horizon.

#### US-11 · Sensitivitas dan uji tekanan [W]

- Preset uji tekanan: penjualan −30%, biaya tetap +20%, dan ramp-up +3 bulan.
- Setiap preset menampilkan metrik US-10 sebelum dan sesudah tekanan,
  berdampingan.
- Diagram sensitivitas (tornado) menunjukkan variabel mana yang paling menggeser
  waktu balik modal P50 pada perubahan ±20%.

#### US-12 · Penjelasan LLM dan ringkasan PDF [W]

- Penjelasan dalam bahasa Indonesia sederhana, dibuat dari hasil hitung yang
  sudah final.
- PDF berisi identitas usaha, lokasi dan skor, asumsi beserta sumbernya, grafik
  P10/P50/P90, metrik US-10, hasil uji tekanan, penjelasan, dan disclaimer
  estimatif.
- PDF dibuat di sisi klien, memakai ulang `report-export.ts`, ukuran ≤ 2 MB.

#### US-13 · Bandingkan dua lokasi dari sisi balik modal [T, masuk MVP]

*As a pelaku UMKM yang ekspansi, I want to membandingkan dua titik dengan asumsi
biaya yang sama so that saya tahu lokasi mana yang lebih cepat balik modal.*

- Pengguna menduplikasi rencana dan mengganti titik. Biaya dan modal tetap sama
  kecuali diubah.
- Tampilan berdampingan: skor lokasi, rentang pelanggan, balik modal P10/P50/P90,
  dan peluang kas habis.
- Sistem menyebut lokasi yang lebih unggul hanya jika balik modal P50 berbeda ≥ 2
  bulan. Jika selisihnya lebih kecil, sistem menyatakan "setara dalam
  ketidakpastian".

### Non-Goals (MVP)

- Aplikasi Android/APK dan pengujian pada perangkat.
- Fitur [T] lain: risiko lokasi sebagai hari tutup, rekomendasi modal aman, dan
  cek kesehatan bulanan.
- Wilayah di luar Kota Semarang. Contoh Malang/Surabaya dihapus dari UI.
- Pencatatan transaksi, pembukuan, persediaan, dan operasional usaha (sesuai
  Batasan 1.6.4 proposal).
- Sinkronisasi rencana ke cloud. Draft tetap di `localStorage`.
- Pajak, depresiasi, dan inflasi.
- Routing jarak jalan dan data banjir InaRISK (lihat [roadmap.md](roadmap.md)).

---

## 3. AI System Requirements

### Tool Requirements

| Kebutuhan | Pemakaian |
|---|---|
| Groq API, `llama-3.1-8b-instant` (sudah ada) | Penjelasan hasil keuangan; dipanggil dari `apps/api`, kunci hanya di server |
| Template deterministik | Cadangan saat Groq tidak dikonfigurasi, lambat (> `GROQ_TIMEOUT_MS`), atau keluarannya tidak valid |
| Endpoint baru `POST /api/v1/finance/narrative` | Menerima ringkasan hasil simulasi (angka saja, tanpa identitas pengguna) dan mengembalikan `{ headline, summary, risks, nextSteps }` |

Aturan: **LLM hanya menjelaskan.** LLM tidak boleh menghitung, mengubah, atau
menambah angka. Semua angka berasal dari mesin deterministik dan simulasi.

### Evaluation Strategy

1. **Validasi angka otomatis.** Validasi ini belum ada di `narrative.service.ts`
   saat ini dan wajib ditambahkan. Ekstrak setiap angka dari keluaran LLM. Jika
   ada angka yang tidak ada di input (setelah normalisasi format Rp/%/bulan),
   tolak keluaran dan pakai template.
2. **Golden set.** 20 kasus (7 kategori × kondisi sehat/berisiko/tidak balik
   modal). Kriteria lulus:
   - 100% lolos validasi angka, atau jatuh ke template;
   - ≥ 90% menyebut status balik modal dengan benar, termasuk "tidak balik modal";
   - 0 kasus berisi janji keuntungan ("pasti untung", "dijamin").
3. **Keterbacaan.** Rata-rata kalimat ≤ 20 kata dan tidak ada istilah P10/P50/P90
   tanpa penjelasan. Diperiksa manual pada golden set.
4. **Latensi.** p95 ≤ 8 detik. Lewat dari itu, template dipakai dan UI tidak
   menunggu lebih lama.

---

## 4. Technical Specifications

### Architecture Overview

```
apps/web (React 19 + Vite)                     apps/api (NestJS 11)
┌──────────────────────────────┐   HTTP   ┌──────────────────────────────┐
│ Wizard /beranda (6 langkah)  │ ───────► │ /analysis  (sudah ada)       │
│ Hasil + slider + PDF         │ ◄─────── │ /finance/narrative (baru)    │
│ Monte Carlo di browser ──┐   │          │ Groq + template cadangan     │
└──────────────────────────┼───┘          └──────────────┬───────────────┘
                           ▼                             ▼
              packages/scoring (TypeScript murni, tanpa I/O)
              ├── lokasi: 5 komponen, confidence (sudah ada)
              └── finance/ (baru): templates, demand-to-customers,
                  loan, cashflow, monteCarlo, metrics, stress
```

- **Modul baru `packages/scoring/src/finance/`** mengikuti aturan paket: tanpa
  dependensi runtime, tanpa I/O, dan semua konstanta di satu file.
- **RNG**: PRNG ber-seed yang ditulis di paket (mis. mulberry32), bukan
  `Math.random`.
- **Simulasi di browser** supaya slider responsif dan API tidak terbebani. API
  hanya dipakai untuk data lokasi dan narasi.
- **Penyimpanan rencana**: tipe `Plan` di `apps/web/src/features/home/plans.ts`
  diperluas dengan `analysis`, `costs`, `capital`, `simulation`, dan `seed`.
  Validasi saat baca tetap dipertahankan.

### Integration Points

| Integrasi | Status | Catatan |
|---|---|---|
| `POST /api/v1/analysis` | Ada | Dipanggil dari langkah lokasi wizard; saat ini belum dipanggil |
| `POST /api/v1/compare-locations` | Ada | Skor dua lokasi untuk US-13; balik modal dihitung di klien |
| `POST /api/v1/finance/narrative` | Baru | Zod schema, throttling sama dengan `/analysis` |
| Geoapify / Overpass / snapshot OSM | Ada | Sumber POI; snapshot menjaga demo saat jaringan gagal |
| Photon geocoder | Ada | Pencarian alamat di langkah lokasi |
| Firebase Auth | Ada | Login email/Google; app tetap jalan jika tidak dikonfigurasi |
| Firestore | Ada | Hanya cache POI dan profil; rencana tidak disimpan di sini (MVP) |
| Hosting | TBD | `architecture.md` menyebut Firebase Hosting + Cloud Run; perlu konfirmasi tim |

### Security & Privacy

- Kunci Groq, Geoapify, Google Places, dan Firebase Admin hanya di server. Hanya
  variabel `VITE_*` yang boleh masuk bundle.
- Payload ke LLM hanya berisi angka hasil dan kategori usaha: tanpa nama usaha,
  alamat, email, atau UID.
- Data rencana keuangan tidak dikirim ke server kecuali ringkasan untuk narasi.
  Rencana tersimpan di `localStorage` per UID.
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
- Functional test alur utama: titik → simulasi → PDF, serta alur perbandingan.
- Pemeriksaan aksesibilitas dengan Lighthouse dan navigasi keyboard.

---

## 5. Risks & Roadmap

### Phased Rollout

| Fase | Waktu | Isi |
|---|---|---|
| **Sprint 1** | 26–27 Nov | `finance/` + test; wizard 7 kategori; langkah biaya, modal, tinjau; hasil Monte Carlo + slider |
| **Sprint 2** | 27–28 Nov | Integrasi `/analysis` ke wizard (US-1–4); uji tekanan; narasi LLM; PDF keuangan; perbandingan dua lokasi |
| **Sprint 3 / MVP** | 28–30 Nov | UI/UX, aksesibilitas, uji pengguna, deployment, README, video demo |
| **v1.1** | Setelah lomba | Risiko lokasi → hari tutup; rekomendasi modal aman (ambang peluang kas habis); cek kesehatan bulanan; sinkronisasi rencana ke Firestore |
| **v2.0** | TBD | Aplikasi Android (Capacitor); InaRISK; routing jaringan jalan; kalibrasi model dengan data UMKM nyata |

### Technical Risks

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Model skor → pelanggan belum tervalidasi empiris | Proyeksi bisa bias sistematis | Label "asumsi simulasi"; input manual menimpa; band dilebarkan saat confidence rendah |
| Template biaya tanpa sumber yang memadai | Kredibilitas di mata juri | Wajib sumber atau label "contoh" (US-5); kumpulkan sumber sebelum Sprint 2 |
| Waktu 4 hari | Fitur terpotong | MoSCoW: US-13 dipotong pertama jika Sprint 2 molor |
| Overpass/Geoapify lambat atau gagal saat demo | Langkah lokasi gagal | Snapshot OSM untuk area demo; fallback input manual |
| Groq gagal, lambat, atau mengarang angka | Penjelasan salah | Validasi angka + template cadangan; timeout 8 detik |
| Monte Carlo lambat di HP kelas bawah | Slider tersendat | Kurangi run saat slider digeser (mis. 200), lalu jalankan 1.000 run saat dilepas |
| Nama paket `@framing/*`, ID Android `id.framing.app`, kunci localStorage lama, dan nama repo GitHub masih memakai Framing | Tidak terlihat pengguna, tetapi tidak seragam | Sengaja dipertahankan; ganti hanya bersama migrasi |

---

## Pertanyaan terbuka

1. Sumber referensi biaya per kategori: siapa yang mengumpulkan, dan dari mana
   (literatur, survei harga, marketplace)?
2. Target hosting final dan domain untuk link aplikasi di proposal.
3. Apakah login wajib untuk demo juri, atau mode tanpa akun cukup?

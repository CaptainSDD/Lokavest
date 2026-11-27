---
name: Lokavest — Sistem Desain
description: Satu sistem visual untuk semua halaman Lokavest. Biru tenang, tipografi tegak, dan interaksi piksel yang bisa disentuh.
version: 2.0
status: berlaku untuk halaman baru; halaman lama dimigrasikan bertahap (lihat bagian 11)
colors:
  brand: "#1B3769"
  brand-hover: "#264879"
  soft: "#D7E3F0"
  background: "#F6F8FB"
  card: "#FFFFFF"
  text: "#142033"
  success: "#1F8A70"
  warning: "#E3A13B"
  danger: "#D65C41"
typography:
  sans: "Geist Variable"
  mono: "Geist Mono Variable"
---

# Lokavest — Sistem Desain

Dokumen ini adalah acuan tunggal untuk tampilan semua halaman: landing, masuk/daftar,
beranda, wizard rencana, simulasi, dan akun. Bila halaman lama berbeda, dokumen ini yang
benar.

## 1. Prinsip

1. **Jelas dulu, indah kemudian.** Pembaca utama adalah calon pelaku UMKM. Setiap angka
   punya label, setiap istilah punya penjelasan satu kalimat.
2. **Tegak, tidak miring.** Tidak ada huruf italic di mana pun. Penekanan memakai bobot,
   warna, atau label mono.
3. **Piksel yang bisa disentuh.** Informasi penting boleh dibungkus interaksi kecil:
   karakter yang menyala saat didekati kursor, angka yang berhitung, struk yang tercentang.
   Interaksi selalu menambah pemahaman, tidak hanya hiasan.
4. **Jujur soal angka.** Angka contoh diberi label "contoh". Tidak ada statistik,
   testimoni, atau klaim tanpa sumber.
5. **Gerak yang bisa dimatikan.** Semua animasi berhenti saat
   `prefers-reduced-motion: reduce`.

## 2. Warna

| Token CSS | Nilai | Peran |
|---|---|---|
| `--lv-brand` | `#1B3769` | Tombol utama, tautan aktif, panel gelap, garis data utama |
| `--lv-brand-hover` | `#264879` | Hover tombol utama dan permukaan brand |
| `--lv-soft` | `#D7E3F0` | Sorotan lembut, latar tag, area band grafik, hover baris |
| `--lv-bg` | `#F6F8FB` | Latar halaman |
| `--lv-card` | `#FFFFFF` | Kartu, panel, input |
| `--lv-text` | `#142033` | Teks utama; juga permukaan tergelap (header, footer, panel gelap) |
| `--lv-success` | `#1F8A70` | Hasil sehat, balik modal tercapai |
| `--lv-warning` | `#E3A13B` | Peringatan, titik aksen (indikator), angka contoh |
| `--lv-danger` | `#D65C41` | Kas habis, error, rugi |

**Hanya sembilan warna ini yang boleh dipakai, di semua halaman.** Tidak ada abu-abu, teal,
bata, atau warna turunan lain. Yang diizinkan hanya transparansi dari salah satu warna ini
(mis. `rgb(20 32 51 / .4)` untuk bayangan, `rgb(246 248 251 / .62)` untuk teks sekunder di
permukaan gelap). Satu-satunya pengecualian adalah logo Google di tombol masuk dengan Google,
yang warnanya diatur oleh pedoman merek Google, serta ubin peta OpenStreetMap.

Nama peran yang dipakai di CSS:

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--lv-muted` | `#142033` | Teks sekunder; hierarki dibuat dengan ukuran dan bobot, bukan warna abu-abu |
| `--lv-line` | `#D7E3F0` | Garis tabel, pembatas, garis putus-putus dekoratif |
| garis input | `#264879` / `#1B3769` | Garis input dan kontrol (kontras ≥ 8:1 terhadap putih) |
| `--lv-on-dark` | `#F6F8FB` | Teks di atas `#142033` atau `#1B3769` |

### Pasangan teks yang lulus kontras (WCAG AA)

| Latar | Teks yang boleh | Kontras |
|---|---|---|
| `#FFFFFF` / `#F6F8FB` / `#D7E3F0` | `#142033` atau `#1B3769` | ≥ 9:1 |
| `#1B3769` / `#264879` / `#142033` | `#F6F8FB` atau `#FFFFFF` | ≥ 8.6:1 |
| `#E3A13B` | `#142033` saja | 7.3:1 |
| `#1F8A70`, `#D65C41` | jangan untuk teks kecil (maks. 4.26:1 dengan warna apa pun) | — |

Aturan:
- `#1F8A70` dan `#D65C41` hanya untuk grafik, garis tepi, ikon, titik status, dan teks
  besar (≥ 24px, kontras ≥ 3:1 terhadap latar terang). Teks kecil berstatus tetap
  `#142033` dan diberi penanda warna di sampingnya.
- Teks di atas `#E3A13B` selalu `#142033`.
- Warna tidak pernah menjadi satu-satunya penanda; selalu ada teks ("kas habis", "balik modal").
- Skala nilai (tone) di peta dan laporan: sangat baik `#1F8A70`, baik `#1B3769`, cukup
  `#264879`, kurang `#D65C41`, buruk `#142033`; tanpa data `#D7E3F0`.
- Mode gelap memakai sembilan warna yang sama dengan pasangan di tabel atas.

## 3. Tipografi

Font dipasang lokal lewat `@fontsource-variable/geist` dan `@fontsource-variable/geist-mono`
(lisensi SIL OFL, tanpa gaya italic).

| Peran | Font | Ukuran | Bobot | Catatan |
|---|---|---|---|---|
| Display (hero) | Geist | `clamp(2.5rem, 6vw, 4.75rem)` | 500 | `letter-spacing: -0.035em`, `line-height: 1.02` |
| Judul seksi (h2) | Geist | `clamp(2rem, 4vw, 3rem)` | 500 | `letter-spacing: -0.03em` |
| Judul kecil (h3) | Geist | `1.25rem` | 550 | |
| Isi | Geist | `1.0625rem` | 400 | `line-height: 1.6`, lebar baris maks. `62ch` |
| Label / eyebrow / tombol | Geist Mono | `0.8125rem` | 450 | HURUF BESAR, `letter-spacing: 0.04em` |
| Angka besar | Geist | `clamp(5rem, 16vw, 13rem)` | 600 | `font-variant-numeric: tabular-nums` |
| Angka data | Geist Mono | sesuai konteks | 450 | tabular |

Bahasa: Indonesia sehari-hari, kalimat pendek, sapaan "kamu". Hindari jargon; bila perlu
(P10, HPP), jelaskan di tempat.

## 4. Jarak, grid, bentuk

- Satuan dasar 4px. Skala: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Kontainer: `max-width: 80rem`, gutter `clamp(1rem, 4vw, 2.5rem)`.
- Seksi landing: padding vertikal `clamp(5rem, 12vw, 9rem)`.
- Sudut: tombol dan tag **0–4px** (tegas, gaya terminal); kartu **8px**; panel besar 12px.
- Bingkai putus-putus `1px dashed var(--lv-line)` (dari Isidor) dipakai untuk membingkai
  header, footer, dan "struk".
- Bayangan hanya untuk elemen melayang (menu, tooltip): `0 12px 32px -16px rgb(20 32 51 / .35)`.

## 5. Komponen

### Header situs (pola Isidor)
- Bilah setinggi 56px, latar `--lv-text`, garis bawah putus-putus `--lv-on-dark-muted`.
- Kiri: logo Lokavest. Tengah/kanan: tautan jangkar sebagai **tag mono** (latar
  `rgb(246 248 251 / .08)`, padding 6×10px, sudut 2px). Tag aktif sesuai seksi yang sedang
  terlihat diberi latar `--lv-soft` dan teks `--lv-text`.
- Paling kanan: tombol CTA **Masuk/Daftar** berlatar `--lv-brand` dengan sel panah terpisah
  oleh garis putus-putus. Teksnya bergantian **Masuk ↔ Daftar setiap 3 detik** dengan efek
  acak huruf; tujuan tautan ikut berganti (`/login` ↔ `/signup`).
- Mobile (< 48rem): tautan jangkar masuk ke menu yang dibuka tombol "MENU".

### Tombol
| Varian | Gaya | Hover |
|---|---|---|
| Utama terbelah (pola contentarchitecture) | Dua blok mono berlatar `--lv-brand`, celah 4px | Latar `--lv-brand-hover`; huruf **bergulir seperti odometer** (520ms, `cubic-bezier(.23,1,.32,1)`) |
| Sekunder | Latar `--lv-soft`, teks `--lv-text` | Latar sedikit lebih gelap, odometer |
| Ikon-panah (pola Isidor) | Label + sel panah, dibatasi garis putus-putus | Huruf diacak lalu kembali ("shuffle", ±400ms); latar berubah 300ms `ease-in-out` |

Tinggi minimum target sentuh 44px.

### Tag
Mono, huruf besar, 11–13px, latar `--lv-soft`, sudut 2px. Titik aksen 6px `--lv-warning`
untuk menarik perhatian (mis. "BARU").

### Kartu
Latar `--lv-card`, sudut 8px, garis `1px solid --lv-line`. Tanpa bayangan. Hover pada
kartu yang bisa diklik: garis menjadi `--lv-brand`, angkat 2px.

### Struk (receipt)
Kotak bergaris putus-putus dengan baris mono `LABEL ........ NILAI`. Baris menyala satu per
satu saat di-scroll (latar `--lv-text`, teks terang), meniru struk contentarchitecture.

### Medan piksel
Kanvas berisi kata-kata domain (LOKASI, PELANGGAN, MODAL, …) dalam huruf mono kecil.
Karakter di dekat kursor membesar opasitasnya dan berganti huruf. Dipakai sebagai latar
seksi gelap; teks di atasnya tetap kontras ≥ 4.5:1.

### Grafik
- Band P10–P90: isi `--lv-soft` atau arsiran 45° `--lv-brand` 35%.
- Garis P50: `--lv-brand`, 2.5px. Garis nol: putus-putus `--lv-text` 50%.
- Grafik piksel (bar dari kotak-kotak): kotak 10–14px, celah 2px; hover kolom memunculkan
  angka bulan itu.
- Selalu ada alternatif teks: `role="img"` + label, dan tabel per bulan di `<details>`.
- Grafik piksel wajib bersumbu: sumbu tegak berlabel nilai (`+Rp86 jt`, `Rp0 · NOL`, `−Rp34 jt`) dengan garis nol tebal, sumbu datar berlabel bulan, dan keterangan "di atas garis nol = kamu punya uang tunai; di bawah = kas minus".

### Formulir (masuk/daftar dan wizard)
- Label di atas input, 14px, bobot 550.
- Input: latar `#FFFFFF`, garis `1px solid #264879`, sudut 4px, tinggi 48px. Fokus:
  garis `--lv-brand` + `outline: 2px solid --lv-brand` offset 2px.
- Pesan error di bawah input, `--lv-danger`, diawali ikon, diumumkan `role="alert"`.

### Footer situs (pola Isidor)
- **Menempel langsung di bawah section terakhir**, tanpa jarak. Footer berada di alur halaman, jadi
  tertutup (di luar layar) sampai pengguna menggulir ke dasar; baris © muncul pertama tepat di bawah
  section terakhir, lalu garis gelombang. Tinggi `clamp(28rem, 84svh, 50rem)`.
- Bingkai putus-putus; baris: © kiri, logo tengah, tag tautan kanan.
- Kanvas **garis gelombang** mengisi sisa tinggi: garis vertikal rapat (7px) yang mengalir ke
  **kanan** otomatis di atas beberapa gelombang acak berfrekuensi berbeda. Garis bertetangga
  berfase hampir sama sehingga tidak bersilangan. Saat kursor digerakkan, **riak seperti air**
  menyebar dari kursor dan memudar pelan setelah kursor pergi. Tulisan "Lokavest" raksasa terbentuk
  dari garis yang meredup. Tepi atas bergradasi dari `#1B3769` ke `#142033`.
- Kanvas hanya menggambar saat footer terlihat; di bawah "kurangi animasi" digambar satu frame diam.

## 6. Gerak

| Gerak | Durasi | Easing | Pemicu |
|---|---|---|---|
| Transisi warna/latar | 300ms | `ease-in-out` | hover/fokus |
| Odometer tombol | 520ms | `cubic-bezier(.23,1,.32,1)` | hover/fokus |
| Shuffle teks | ±400ms (12 frame) | linear | hover, pergantian Masuk/Daftar |
| Muncul saat terlihat | 600ms | `cubic-bezier(.2,.7,.2,1)` | `IntersectionObserver`, sekali |
| Angka berhitung | 1200ms | ease-out | saat terlihat |
| Selam hero | mengikuti scroll (±520svh, sengaja pelan) | — | Hero `sticky`, tiga tahap berurutan yang tidak tumpang tindih. **1 (0–22%)**: panel gelap melebar sampai layar penuh sambil teks hero memudar bertahap (`opacity = 1 − --dive`). **2 (22–62%)**: teks spiral terus membesar, belum ada lingkaran. **3 (62–93%)**: lingkaran terang tumbuh dari tengah, sudah berisi cuplikan bagian berikutnya (diperbesar lalu mengecil), pelan lalu cepat (`radius = reveal·150px + reveal³·82vmax`) sampai masuk ke "Banyak usaha tutup…". 93–99%: struk menyala. Hanya `opacity`, `transform`, dan `clip-path` yang dianimasikan lewat `--dive`, `--reveal`, `--reveal3`; tanpa render ulang React per frame |

Kanvas berjalan dengan `requestAnimationFrame` dan berhenti saat tidak terlihat. Aturan performa: kanvas tidak pernah di-resize saat scroll (dipotong dengan `clip-path`), huruf digambar dari atlas bitmap (bukan `fillText`), lapisan statis di-cache, dan DPR dibatasi 1.5. Target: median frame ≤ 10 ms, 95% frame ≤ 17 ms saat scroll di laptop i5/Ryzen 5.
`prefers-reduced-motion: reduce`: semua gerak berhenti, kanvas menggambar satu frame diam,
odometer dan shuffle langsung menampilkan teks akhir.

## 7. Aksesibilitas

- Kontras teks ≥ 4.5:1 (teks besar ≥ 3:1). Semua pasangan di bagian 2 sudah memenuhi.
- Fokus selalu terlihat (`outline` 2px).
- Teks yang dianimasikan (odometer, shuffle) memiliki salinan untuk pembaca layar
  (`.sr-only`) dan versi animasinya `aria-hidden`.
- Kanvas dekoratif `aria-hidden="true"`; kanvas yang membawa informasi punya teks
  alternatif dan tabel.
- Navigasi jangkar memakai `<a href="#id">`; seksi punya `id` dan `scroll-margin-top`
  setinggi header.

## 8. Penerapan per halaman

| Halaman | Rute | Pola utama |
|---|---|---|
| Landing | `/` | Header Isidor, hero contentarchitecture (tanpa kartu navigasi tengah), seksi PRD, footer Isidor |
| Masuk / daftar | `/login`, `/signup`, `/lupa-sandi` | Latar `--lv-bg`, kartu formulir putih, tombol utama `--lv-brand`, tautan kembali ke `/` |
| Beranda & dashboard | `/beranda` | Kartu putih di `--lv-bg`, angka mono, grafik sesuai bagian 5 |
| Wizard rencana | `/beranda/rencana/:id/*` | Satu kolom formulir + panel ringkasan; progres 6 langkah sebagai bar piksel |
| Simulasi | `/beranda/rencana/:id/simulasi` | Grafik band, metrik dalam kartu, struk asumsi |

## 9. Kata-kata

- Tombol: kata kerja + hasil ("Mulai simulasi", "Lihat cara kerja").
- Label mono pendek, huruf besar.
- Angka contoh selalu diberi tag `CONTOH`.
- Hindari: "AI canggih", "revolusioner", "dijamin untung".

## 10. Sumber referensi

| Sumber | Yang diambil | Bukti |
|---|---|---|
| contentarchitecture.dev (diambil 27 Nov 2026, viewport 1440×900) | Tata letak hero terbelah, panel spiral teks, tombol odometer, angka berhitung, struk putus-putus, medan karakter. Kartu navigasi melayang di tengah **tidak** dipakai. | `.firecrawl/ca-v*.png`; font Geist/Geist Mono; transisi `.3s cubic-bezier(.4,0,.2,1)`; odometer `520ms cubic-bezier(.23,1,.32,1)` (dari HTML tombol) |
| isidor.ai (diambil 27 Nov 2026) | Header hitam dengan tag mono dan CTA bersel panah, efek shuffle saat hover, bingkai putus-putus, footer dengan kanvas garis gelombang | `.firecrawl/is-*.png`; atribut `shuffle` pada tautan; transisi `.3s ease-in-out` |

Tangkapan layar bukti disimpan lokal di `.firecrawl/` (tidak di-commit, ada di `.gitignore`).

Tidak ada logo, teks, gambar, atau kode dari kedua situs yang disalin. Yang diambil adalah
pola tata letak dan perilaku gerak, dibuat ulang dengan warna dan konten Lokavest.

## 11. Migrasi

Halaman lama (`/tentang`, `/app/*`, wizard di `/beranda`) masih memakai gaya krem/bata
(Onest, `#bc3925`). Saat halaman itu disentuh, ganti token warnanya ke bagian 2 dan
fontnya ke bagian 3. Token lama tidak boleh dipakai di halaman baru.

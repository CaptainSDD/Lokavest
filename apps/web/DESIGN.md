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
Kotak bergaris putus-putus dengan **dua kolom rata tepi**: kiri nama biaya (Geist 16px tebal) di atas
penjelasan satu kalimat (14px, muted); kanan jumlah rupiah (Geist Mono, tabular, rata kanan,
"/bulan" di bawahnya). Angka selalu ada: struk tanpa angka hanya dekorasi. Isinya contoh laundry
dari `exampleCosts('Laundry')`, sama dengan simulator dan nota di Cara kerja. Footer menjumlah
baris yang sudah menyala ("Harus siap sebelum buka" dan "Keluar tiap bulan, walau sepi"), jadi
menyalanya baris punya arti: total tumbuh seiring scroll. Mono hanya untuk angka dan tag, bukan
untuk label.

### Kertas rencana (latar "Cara kerja")
Kanvas `BlueprintField`: kisi titik tenang seperti kertas denah, tanpa ikon atau elemen melayang.
Titik di dekat kursor menyala dan membesar; yang paling dekat berwarna `--lv-warning`. Bitmap
dasar di-cache, tidak ada gambar ulang saat kursor diam.

### Cara kerja: satu jalan, enam perhentian
Bukan grid kartu. Satu jalan (badan jalan `--lv-soft` 10%, marka putus-putus) menurun zig-zag di
tengah; jalur `--lv-warning` tergambar mengikuti scroll dan titik oranye "rencanamu" berjalan di
atasnya (posisi dari `getPointAtLength`, ditulis langsung ke DOM). Perhentian menyala saat titik
sampai: gambar dari 38% ke penuh, aksen berubah dari biru muda ke oranye, nomor terisi. Satu cerita
dengan angka contoh simulator: toko laundry, potongan peta dengan bundaran Simpang Lima, orang
berjalan ke toko (12–28/hari), nota biaya awal (Rp25 jt), tumpukan tabungan vs pinjaman, grafik
dengan bendera balik modal bulan 9. Gambar adalah SVG buatan sendiri dengan satu sistem garis
(`HowRoad.tsx`). Di layar < 56rem jalan lurus di kiri, gambar di atas teks.

### Fitur: bento gambar, satu pertanyaan satu gambar
Delapan pertanyaan sehari-hari ("Lokasinya bagus nggak?", "Kapan modalku balik?") masing-masing
dengan **gambar jawabannya** (`FeatureViz.tsx`, SVG buatan sendiri): jam skor 72 dari 100 dengan
lima penilaian, peta pesaing dengan cincin 800 m dan 1,5 km, histogram pembeli 12–28/hari, batang
biaya awal, kipas 1.500 jalur kas, grafik titik impas (rugi/untung), deretan dompet (3 dari 10 kas
habis), dan alur isi-simpan-lanjut. Grid sengaja **tidak seragam** (12 kolom: 4/4/4, 5/7, 4/5/3);
tile "Nanti untung atau rugi?" paling lebar dan satu-satunya yang gelap, jadi pusat perhatian.
Kata teknis tidak jadi judul; judul pertanyaan, isi satu-dua kalimat. Gambar memakai angka contoh
laundry (sama dengan simulator). Gambar bergerak hanya saat
tile masuk layar (busur menyapu, batang tumbuh, garis tergambar) dan gaya diamnya adalah gambar
akhir. Setelah menggambar diri, tiap gambar **hidup pelan** (gerak kecil dan cahaya lembut, bukan
perhatian-merebut): busur skor dan garis tengah berpendar, cincin pesaing berjalan dan titik tokomu
berdenyut dengan gelombang, kolom pembeli "bernapas", batang biaya berkilau bergantian, garis
kipas berkedip, dompet kosong berkedip, langkah draft berpendar bergantian. Hanya transform,
opacity, dan glow; mati total di bawah "kurangi animasi". Warna `--lv-danger` dan `--lv-success`
hanya untuk isi bidang, tidak untuk teks.

### Pola highseat (Cara kerja, Istilah, footer)
- **Badge pill**: `.lv-pill`, mono huruf besar, sudut penuh.
- **Judul dua warna**: baris pertama warna teks, baris kedua `.lv-dim` (teks 50%, hanya untuk
  judul besar ≥ 24px agar kontras ≥ 3:1).
- **Kartu = ilustrasi + baris fitur**: bagian atas mock UI kecil (bukan paragraf), bagian bawah
  kotak ikon 34px + judul 2–4 kata + satu kalimat ≤ 10 kata. **Chip melayang**
  (`.lv-float-chip`) hanya di kartu Istilah; kartu Cara kerja tanpa chip.
- Animasi mock mulai saat kartu `is-in`; gaya diamnya adalah gambar akhir, jadi "kurangi
  animasi" tetap menampilkan gambar lengkap. Visual istilah berulang tiap 6 detik.

### Peta hero (Simpang Lima)
- Data: `npm run build:hero-map -w @framing/web` membaca snapshot OSM
  `apps/api/data/osm-snapshots/semarang-central.json.gz` dan menulis
  `src/features/site/hero-map.json` (jalan sampai 3,4 km supaya tepi layar lebar tidak kosong;
  ±100 KB gzip, dimuat lazy). Jarak tiap ruas dihitung dengan Dijkstra multi-sumber dari cincin
  Simpang Lima (≤160 m) di jaringan jalan, sehingga penelusuran menyebar melingkar. Ruas yang
  terjangkau penelusuran disimpan per segmen dengan jarak; jalan lain sebagai polyline yang
  disederhanakan 6 m. Di UI disebut "menelusuri jalan".
- Gaya: latar `--lv-text`, jalan `--lv-soft` alfa 0,14–0,34 (arteri lebih tebal), jalur yang
  sudah ditelusuri dan titik depan `--lv-warning`, cincin putus-putus tipis di radius penelusuran.
  Saat pin muncul, jalur penelusuran meredup.
- Pin: satu tempat bernama per kategori (7), 350–1.150 m dari pusat (laundry dan apotek boleh
  sampai 1,4 km karena OSM tidak punya yang lebih dekat), usaha lokal diutamakan dari waralaba.
  Dipilih dengan pencarian mundur sehingga kotak label tidak bertumpuk pada zoom akhir
  (|Δx| ≥ 820 m atau |Δy| ≥ 300 m).
- Kamera akhir dipusatkan ke kotak batas semua pin (bukan tepat di Simpang Lima), jadi zoom
  tetap dekat (±0,33 px/m di 1440×844). Lingkaran pembuka tetap keluar dari Simpang Lima
  (`--ox`, `--oy` ditulis oleh peta).
- **Pengecualian palet, khusus peta hero gelap**: tiap kategori punya warna neon sendiri
  (`PIN_COLORS` di `HeroMap.tsx`: makan `#FF4D6D`, kopi `#FF8A3D`, fotokopi `#FACC15`,
  minimarket `#34D399`, laundry `#22D3EE`, apotek `#A78BFA`, salon `#F472B6`). Jalan dalam 320 m
  dari pin menyala dengan warna itu (glow), ada halo radial, titik pin berdenyut, chip gelap
  bertepi warna pin. Warna ini tidak dipakai di luar peta atau untuk teks di latar terang.
- Sebelum scroll, titik Simpang Lima **menyala dan berdenyut**: inti `--lv-warning` yang
  membesar-mengecil dengan glow (1,6 s) plus dua cincin yang melebar bergantian (2,4 s). Labelnya
  mengambang pelan (3,2 s). Keduanya memudar saat penelusuran dimulai.
- Di layar < 40rem chip hanya menampilkan ikon.
- Wajib atribusi "© OpenStreetMap" kecil di pojok peta (ODbL). Daftar tempat juga tersedia
  untuk pembaca layar.

### Grafik
- Band P10–P90: isi `--lv-soft` atau arsiran 45° `--lv-brand` 35%.
- Garis P50: `--lv-brand`, 2.5px. Garis nol: putus-putus `--lv-text` 50%.
- Grafik piksel (bar dari kotak-kotak): kotak 10–14px, celah 2px; hover kolom memunculkan
  angka bulan itu.
- Selalu ada alternatif teks: `role="img"` + label, dan tabel per bulan di `<details>`.
- Grafik piksel wajib bersumbu: sumbu tegak berlabel nilai (`+Rp86 jt`, `Rp0`, `−Rp34 jt`); garis nol adalah baris tersendiri setebal 3px `--lv-text` yang tidak terputus; sumbu datar bergaris dasar 3px dengan label bulan mono 13px tebal; keterangan "di atas garis nol = kamu punya uang tunai; di bawah = kas minus".
- Hover sel memunculkan **kartu melayang** (latar `--lv-text`) di samping kolom: Bulan N, kas tengah (P50), rentang P10–P90, dan "Kas minus: Tidak / Mungkin, di kondisi berat / Ya, di kondisi tengah". Legenda di bawah grafik tetap ada.
- Grafik "Coba" berjalan sendiri (**demo otomatis**, slider bergeser tiap 700 ms) selama terlihat; hover grafik menjedanya. Begitu pengguna menyentuh slider, demo berhenti permanen dan badge berganti "MODE KAMU" dengan tombol "Putar demo lagi". Tidak ada demo di bawah "kurangi animasi".

### Formulir (masuk/daftar dan wizard)
- Label di atas input, 14px, bobot 550.
- Input: latar `#FFFFFF`, garis `1px solid #264879`, sudut 4px, tinggi 48px. Fokus:
  garis `--lv-brand` + `outline: 2px solid --lv-brand` offset 2px.
- Pesan error di bawah input, `--lv-danger`, diawali ikon, diumumkan `role="alert"`.

### Footer situs (Isidor + highseat, model tirai)
- **Blok tautan menempel langsung di bawah section terakhir**: dua kolom pendek gaya highseat
  (Halaman, Akun), lalu baris "© 2026 Lokavest" + tag "KE ATAS". Tanpa logo, tanpa catatan.
- **Tirai**: kanvas gelombang adalah saudara `<footer>` dengan `position: sticky; bottom: 0;
  z-index: 0`, sedangkan `main` dan `footer` ber-`z-index: 1` dengan latar opak. Wordmark diam di
  dasar layar di belakang halaman; scroll ke bawah mengangkat halaman darinya, scroll naik
  menutupnya lagi. Tinggi `clamp(16rem, 56svh, 34rem)`.
- Kanvas **garis gelombang**: garis vertikal rapat (7px) yang mengalir ke **kanan** otomatis di
  atas beberapa gelombang acak berfrekuensi berbeda; garis bertetangga berfase hampir sama
  sehingga tidak bersilangan. Tulisan "Lokavest" raksasa terbentuk dari garis yang meredup. Tepi
  atas bergradasi dari `#1B3769` ke `#142033`.
- **Riak**: hover memicu satu ledakan **5 gelombang** yang menyebar lalu berhenti (±2 detik).
  Ledakan baru hanya muncul setelah kursor bergeser ≥80px dari asal ledakan sebelumnya (maks. 2
  bersamaan).
- Kanvas hanya menggambar setelah akhir halaman tercapai (sentinel `.lv-page-end`); di bawah
  "kurangi animasi" digambar satu frame diam.

## 6. Gerak

| Gerak | Durasi | Easing | Pemicu |
|---|---|---|---|
| Transisi warna/latar | 300ms | `ease-in-out` | hover/fokus |
| Odometer tombol | 520ms | `cubic-bezier(.23,1,.32,1)` | hover/fokus |
| Shuffle teks | ±400ms (12 frame) | linear | hover, pergantian Masuk/Daftar |
| Muncul saat terlihat | 600ms | `cubic-bezier(.2,.7,.2,1)` | `IntersectionObserver`, sekali |
| Angka berhitung | 1200ms | ease-out | saat terlihat |
| Selam hero | mengikuti scroll (±860svh, sengaja pelan) | — | Hero `sticky`, tahap berurutan yang tidak tumpang tindih. **0–12%**: panel peta melebar sampai layar penuh, teks hero memudar (`opacity = 1 − --dive`). **18–50%**: penelusuran jalan menyebar dari Simpang Lima sambil kamera menjauh. **50–56%**: penelusuran berhenti. **56–70%**: 7 pin muncul satu per satu (`--pins`). **72–87%**: lingkaran terang tumbuh dari Simpang Lima, berisi cuplikan bagian berikutnya (`radius = reveal·150px + reveal³·82vmax`). **88–99%**: baris struk menyala satu per satu (rentang panjang, supaya tidak aktif terlalu cepat). Hanya `opacity`, `transform`, dan `clip-path` lewat `--dive`, `--pins`, `--reveal`, `--reveal3`; tanpa render ulang React per frame |
| Kartu ilustrasi | 0,45–1,6s (masuk), 6s berulang (istilah) | `--lv-ease` | kartu `is-in` |

Kanvas berjalan dengan `requestAnimationFrame` dan berhenti saat tidak terlihat. Aturan performa: kanvas tidak pernah di-resize saat scroll (dipotong dengan `clip-path`), ukuran bitmap hanya diset ulang bila benar-benar berubah, geometri statis dibangun sekali sebagai `Path2D` (jalan per kelas, jalur penelusuran dalam 64 ember jarak), gambar ulang dilewati bila kunci keadaan sama, dan DPR dibatasi 1.5. Target: median frame ≤ 10 ms, 95% frame ≤ 17 ms saat scroll di laptop i5/Ryzen 5 (terukur 28 Nov 2026: median 8,4 ms, p95 11 ms).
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
| Landing | `/` | Header Isidor, hero contentarchitecture dengan peta Simpang Lima, Cara kerja & Istilah gaya highseat, footer tirai Isidor + highseat |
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
| highseat.com (diambil 28 Nov 2026, viewport 1440×900) | Badge pill, judul dua warna (baris kedua redup), kartu berisi mock UI dengan chip melayang, baris fitur berikon kotak, footer kolom tautan + wordmark besar di dasar. Dipakai di Cara kerja, Istilah, footer. | tangkapan layar agent-browser (lokal, tidak di-commit) |

Tangkapan layar bukti disimpan lokal di `.firecrawl/` (tidak di-commit, ada di `.gitignore`).

Tidak ada logo, teks, gambar, atau kode dari kedua situs yang disalin. Yang diambil adalah
pola tata letak dan perilaku gerak, dibuat ulang dengan warna dan konten Lokavest.

## 11. Migrasi

Halaman lama (`/tentang`, `/app/*`, wizard di `/beranda`) masih memakai gaya krem/bata
(Onest, `#bc3925`). Saat halaman itu disentuh, ganti token warnanya ke bagian 2 dan
fontnya ke bagian 3. Token lama tidak boleh dipakai di halaman baru.

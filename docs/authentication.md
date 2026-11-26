# Autentikasi Lokavest

Lokavest menyediakan email/kata sandi dan Google Sign-In. Alamat
Gmail bisa digunakan pada form email atau tombol Google; Gmail bukan provider
OAuth yang terpisah.

Integrasi kode tersedia. Konfigurasi Firebase lokal masih perlu diisi.
Tombol **Coba tanpa akun** di halaman masuk/daftar telah dihapus. Saat Firebase
belum dikonfigurasi, tombol **Masuk** aktif tanpa kredensial dan hanya membuka
pratinjau lokal melalui `/mulai`; tidak membuat sesi autentikasi atau mengakses API.
Tanpa rencana sendiri, pengguna membuka form rencana pertama. Jika sudah ada
draft miliknya, pengguna membuka Beranda. Rencana contoh tidak ikut dihitung.
Saat Firebase aktif, masuk tetap memerlukan kredensial valid.
Pengujian memakai mock provider; belum ada verifikasi akun sungguhan atau
Google Sign-In pada perangkat Android.

## Firebase dan browser

1. Daftarkan aplikasi web pada proyek Firebase Lokavest. Isi `.env` di root:

   ```dotenv
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_APP_ID=
   ```

2. Aktifkan **Email/Password**, **Google**, dan **Anonymous** di Authentication
   > Sign-in method. Anonymous diperlukan untuk akses tamu ke API.
3. Tambahkan hostname development/hosting pada Authorized domains, termasuk
   `localhost` atau `127.0.0.1` bila digunakan. Periksa daftarnya di console.
4. Jalankan API dengan Firebase Admin dan Firestore dari proyek yang sama.
   Atur `FIREBASE_PROJECT_ID` dan kredensial server di `.env` atau secret
   deployment. File kredensial server tidak dimasukkan ke Git.
5. Restart development server setelah mengubah `.env`.

Browser memakai popup Firebase. Pembatalan pemilih akun bukan keberhasilan
login. Popup yang diblokir ditangani dengan pesan untuk mencoba kembali.

## Android

Android memakai `@capacitor-firebase/authentication` untuk memperoleh token
Google melalui alur native, lalu `signInWithCredential` untuk sesi Firebase
JavaScript yang digunakan antarmuka dan API. Email serta tamu menggunakan
Firebase JavaScript SDK.

1. Daftarkan aplikasi Android **`id.framing.app`** pada proyek Firebase yang sama.
2. Tambahkan SHA-1 sertifikat debug/release yang dipakai. Untuk Google Play,
   periksa juga sertifikat Play App Signing.
3. Setelah Google aktif dan fingerprint tersimpan, unduh konfigurasi Android
   terbaru dan letakkan di `apps/mobile/android/app/google-services.json`.
4. File tersebut diabaikan Git. Konfigurasi Capacitor memasukkan plugin native
   hanya ketika file tersedia. Tanpa file, preview tidak memuat plugin Firebase
   yang membutuhkan default Firebase app saat startup; Google native akan
   melaporkan layanan belum tersedia.
5. Dengan JDK 21 dan Android SDK yang sesuai proyek, jalankan:

   ```sh
   npm run mobile:sync
   npm run mobile:open
   ```

`rgcfaIncludeGoogle` dan dependensi Credential Manager sudah disiapkan pada
`android/variables.gradle`. `skipNativeAuth: true` memakai satu sumber sesi di
Firebase JavaScript. Jangan mengganti jalur Android dengan popup di WebView.

## Profil dan pemulihan

- Profil yang ada dibaca sebelum penulisan; login tidak mereset pengaturan.
- Email meminta nama pengguna; Google memakai handle internal berbasis UID.
- Kegagalan menyimpan profil dapat dicoba ulang tanpa membuat akun kedua.
- Status email verifikasi mengikuti hasil pengiriman, dengan opsi kirim ulang.
- Pemulihan kata sandi tidak mengungkap apakah sebuah email terdaftar.
- Form tidak menyimpan password/token provider atau memasukkannya ke profil.

## Tamu dan tujuan berikutnya

Tamu memakai Firebase Anonymous Authentication saat dikonfigurasi. API tetap
memverifikasi token; tidak ada bypass otorisasi. Pendaftaran email dari sesi
anonim menautkan kredensial ke identitas itu. Google atau masuk ke akun yang
sudah ada dapat berganti UID; migrasi draft/cloud data belum diimplementasikan.

Tanpa konfigurasi Firebase, tamu hanya membuka antarmuka lokal; analisis melalui
API tetap memerlukan konfigurasi dan token valid. Setelah masuk atau mencoba
tanpa akun, pengguna membuka `/beranda`. Rencana contoh diberi label; draft
disimpan lokal berdasarkan UID (atau identitas pratinjau jika Firebase belum
diatur). Penyimpanan cloud dan migrasi antar-identitas belum tersedia. `/app`
tetap menyediakan analisis lokasi yang sudah ada. Mesin simulasi finansial
dan alur lengkap enam langkah belum tersedia.

## Referensi

- [Firebase: Google Sign-In web](https://firebase.google.com/docs/auth/web/google-signin)
- [Capawesome: Firebase Authentication](https://capawesome.io/docs/sdks/capacitor/firebase/authentication/)
- [Setup Google Android](https://github.com/capawesome-team/capacitor-firebase/blob/main/packages/authentication/docs/setup-google.md)

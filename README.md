# Cookies & Session Manager

Actor ini memeriksa dan memperbarui cookie autentikasi untuk **X**, **Instagram**, dan **Threads**. Tujuannya adalah menjaga session yang digunakan actor scraper lain tetap aktif tanpa perlu login ulang pada setiap proses scraping.

Actor membuka setiap platform menggunakan cookie yang tersimpan di Apify Key-Value Store. Jika session masih valid, cookie terbaru akan disimpan kembali beserta waktu pemeriksaannya. Actor ini tidak melakukan scraping konten.

## Platform yang didukung

| Platform | URL validasi | Record key |
| --- | --- | --- |
| X | `https://x.com/home` | `x-main` |
| Instagram | `https://www.instagram.com/` | `ig-main` |
| Threads | `https://www.threads.net/` | `threads-main` |

Semua record berada di Key-Value Store dengan ID `QdwAFnccD309n9eTFyLAB`.

## Cara kerja

Untuk setiap platform, actor akan:

1. Membuka browser Chromium dengan konfigurasi proxy.
2. Mengambil session dari Key-Value Store berdasarkan record key platform.
3. Memasukkan cookie yang tersimpan ke browser context.
4. Membuka halaman platform dan memeriksa apakah browser diarahkan ke halaman login.
5. Jika tidak diarahkan ke halaman login, session dianggap valid.
6. Cookie terbaru dan waktu validasi disimpan kembali ke record yang sama.

Session yang tidak ditemukan akan dilewati. Session yang diarahkan ke URL yang mengandung `login` dianggap tidak valid dan tidak akan ditimpa.

## Format session di Key-Value Store

Setiap record harus menggunakan struktur berikut:

```json
{
  "cookies": [
    {
      "name": "session-cookie-name",
      "value": "session-cookie-value",
      "domain": ".example.com",
      "path": "/",
      "expires": 1798761600,
      "httpOnly": true,
      "secure": true,
      "sameSite": "Lax"
    }
  ],
  "capturedAt": "2026-07-20T08:30:00.000Z"
}
```

Field `cookies` harus berisi cookie yang kompatibel dengan format cookie Playwright. Nilai `sameSite` yang kosong atau bernilai `no_restriction` akan dinormalisasi menjadi `None`; nilai lain yang tidak dikenal akan diubah menjadi `Lax`.

> Cookie adalah data autentikasi sensitif. Jangan menyimpan cookie di source control, log, README, atau membagikannya kepada pihak yang tidak berkepentingan.

## Konfigurasi proxy

Actor membaca konfigurasi proxy dari environment variable berikut:

| Variable | Keterangan | Contoh |
| --- | --- | --- |
| `SERVER_PROXY` | URL server proxy | `http://proxy.example.com:8000` |
| `USERNAME_PROXY` | Username proxy | `proxy-user` |
| `PASSWORD_PROXY` | Password proxy | `proxy-password` |

Contoh file `.env` untuk pengembangan lokal:

```dotenv
SERVER_PROXY=http://proxy.example.com:8000
USERNAME_PROXY=proxy-user
PASSWORD_PROXY=proxy-password
```

Jangan commit file `.env` yang berisi kredensial. Pada deployment, simpan nilai tersebut melalui environment variable atau secret manager yang tersedia.

## Menjalankan secara lokal

Persyaratan:

- Node.js 22 atau versi yang kompatibel dengan dependency proyek
- npm
- Google Chrome/Chromium
- Akses ke session store dan proxy yang digunakan actor

Install dependency:

```bash
npm ci
```

Jalankan dalam mode development:

```bash
npm run start
```

Build TypeScript dan jalankan hasil build:

```bash
npm run build
npm run start:prod
```

Semua perintah tersebut dijalankan dari direktori `CookiesSession`.

## Menjalankan dengan Docker

Build image:

```bash
docker build -t cookies-session .
```

Jalankan container:

```bash
docker run --rm \
  -e SERVER_PROXY=http://proxy.example.com:8000 \
  -e USERNAME_PROXY=proxy-user \
  -e PASSWORD_PROXY=proxy-password \
  cookies-session
```

Saat dijalankan di luar Apify Platform, pastikan konfigurasi storage Apify mengarah ke Key-Value Store yang berisi session yang diperlukan.

## Input actor

Input schema saat ini menampilkan field berikut di Apify Console:

- `mode`
- `platform`
- `storageKey`
- `username`
- `password`
- `headless`

Namun, implementasi saat ini **belum membaca input tersebut**. Setiap run selalu:

- menggunakan mode validasi;
- memproses X, Instagram, dan Threads;
- berjalan secara headless;
- menggunakan store ID dan record key yang tercantum di atas.

Jangan mengandalkan field input untuk mengubah perilaku actor sebelum implementasi input ditambahkan ke `src/main.ts`.

## Hasil run

Actor tidak menghasilkan dataset. Hasil validasi tersedia melalui log dan pembaruan record di Key-Value Store.

Contoh log ketika session valid:

```text
--- Validating x ---
Result x: VALID
--- Validating instagram ---
Result instagram: VALID
--- Validating threads ---
Result threads: VALID
```

Contoh ketika record session tidak ditemukan:

```text
--- Validating instagram ---
[!] Session for instagram not found.
```

Jika session valid, record platform akan diperbarui menjadi:

```json
{
  "cookies": ["cookie terbaru dari browser"],
  "capturedAt": "waktu validasi dalam format ISO 8601"
}
```

## Batasan saat ini

- Status autentikasi ditentukan dari URL hasil navigasi. URL yang tidak mengandung `login` dianggap valid.
- Actor belum melakukan login atau capture session baru secara otomatis.
- Store ID, platform, URL, dan record key masih ditentukan langsung di source code.
- Error pada salah satu proses dapat menghentikan validasi platform berikutnya dan akan ditulis sebagai `Critical Error` di log.
- Script `npm test` masih berupa placeholder dan belum menyediakan automated test.

## Troubleshooting

### `Session for ... not found`

Pastikan store `QdwAFnccD309n9eTFyLAB` mempunyai record `x-main`, `ig-main`, atau `threads-main` dengan format session yang benar.

### Session selalu `INVALID`

Cookie kemungkinan sudah kedaluwarsa, dicabut oleh platform, berasal dari akun yang sudah logout, atau tidak sesuai dengan domain tujuan. Masukkan session baru ke record terkait, kemudian jalankan actor kembali.

### Browser gagal membuka platform

Periksa URL dan kredensial proxy, koneksi jaringan, timeout navigasi, serta ketersediaan Chrome/Chromium. Timeout navigasi saat ini adalah 45 detik per platform.

### Session valid tetapi scraper lain gagal menggunakannya

Pastikan scraper membaca Key-Value Store dan record key yang sama. Periksa juga apakah format cookie yang dibutuhkan scraper kompatibel dengan cookie Playwright yang disimpan actor ini.

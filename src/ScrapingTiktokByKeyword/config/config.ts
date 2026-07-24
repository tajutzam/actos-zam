import { join } from 'node:path';

// Batas maksimal data yang diizinkan untuk di-scrape agar tidak berlebihan
export const MAX_LIMIT = 100;

// Menentukan apakah browser akan berjalan di background (true) atau terlihat (false)
// Untuk TikTok disarankan false atau menggunakan mode stealth agar tidak terdeteksi sebagai bot
export const HEADLESS = false;

// Direktori untuk menyimpan sesi browser (cache, dll)
export const PROFILE_DIR = join(process.cwd(), 'storage', 'tiktok-profile');

// Lokasi spesifik untuk file cookies jika dibutuhkan
export const COOKIE_FILE = join(PROFILE_DIR, 'cookies.json');

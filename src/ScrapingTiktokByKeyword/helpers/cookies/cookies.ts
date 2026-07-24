import { Actor } from 'apify';
import type { BrowserContext, Cookie } from 'playwright';

interface StoredSession {
    cookies: Cookie[];
    capturedAt: string;
}

/**
 * Memuat cookies dari penyimpanan Apify (KeyValueStore) ke dalam sesi browser (BrowserContext) saat ini.
 * Hal ini membuat scraper bisa menggunakan sesi login yang sudah ada.
 */
export async function loadCookies(context: BrowserContext): Promise<void> {
    try {
        const store = await Actor.openKeyValueStore("cookie-sessions");
        const session = await store.getValue<StoredSession>("tiktok-main");

        if (session && session.cookies) {
            // Memasukkan cookies ke dalam konteks browser yang sedang berjalan
            await context.addCookies(
                session.cookies.map((c: any) => {
                    let sameSite = c.sameSite;
                    if (sameSite === "no_restriction" || !sameSite) {
                        sameSite = "None";
                    }
                    const validSameSite = ["Lax", "Strict", "None"].includes(sameSite)
                        ? sameSite
                        : "Lax";

                    return {
                        ...c,
                        sameSite: validSameSite,
                    };
                }),
            );
            console.log(`[+] Cookies TikTok berhasil dimuat dari sesi (captured at: ${session.capturedAt}).`);
        } else {
            console.warn(`[!] Tidak ada session TikTok ('tiktok-main') yang tersimpan. Scraping berjalan tanpa login.`);
        }
    } catch (e) {
        console.error(`[!] Gagal memuat cookies dari Apify KeyValueStore:`, e);
    }
}

/**
 * Menyimpan cookies dari sesi browser saat ini ke dalam Apify KeyValueStore.
 * Berguna untuk memperbarui sesi login jika terjadi perubahan.
 */
export async function saveCookies(context: BrowserContext): Promise<void> {
    try {
        const store = await Actor.openKeyValueStore("cookie-sessions");
        const newCookies = await context.cookies();
        
        await store.setValue("tiktok-main", {
            cookies: newCookies,
            capturedAt: new Date().toISOString(),
        });
        console.log(`[+] Cookies TikTok berhasil diperbarui dan disimpan.`);
    } catch (e) {
        console.error(`[!] Gagal menyimpan cookies ke Apify KeyValueStore:`, e);
    }
}

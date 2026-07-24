import type { Page } from 'playwright';

/**
 * Menutup popup login atau dialog lain yang mungkin muncul saat membuka TikTok.
 * Sangat berguna karena TikTok sering menampilkan popup "Log in to TikTok"
 * yang menutupi konten utama.
 */
export async function dismissDialogs(page: Page): Promise<void> {
    try {
        // Mencari tombol 'Close' atau 'Continue as guest'
        const closeBtn = page.locator('[data-e2e="modal-close-inner-button"]');
        if (await closeBtn.isVisible({ timeout: 2000 })) {
            await closeBtn.click();
        }
    } catch (e) {
        // Abaikan jika tidak ada popup yang muncul
    }
}

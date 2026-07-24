import type { Page } from 'playwright';

/**
 * Mengambil atribut dari elemen dengan aman tanpa menyebabkan error
 * jika elemen tersebut tidak ditemukan di halaman.
 */
export async function safeAttribute(
    page: Page,
    selector: string,
    attribute: string,
): Promise<string | null> {
    try {
        const element = await page.$(selector);
        if (element) {
            return await element.getAttribute(attribute);
        }
    } catch (e) {
        // Abaikan jika pencarian atribut gagal
    }
    return null;
}

/**
 * Mengambil teks dari elemen dengan aman.
 */
export async function safeText(
    page: Page,
    selector: string,
): Promise<string> {
    try {
        const element = await page.$(selector);
        if (element) {
            return (await element.innerText()).trim();
        }
    } catch (e) {
        // Abaikan jika pencarian teks gagal
    }
    return '';
}

/**
 * Membersihkan URL video dari parameter pencarian (query)
 * yang tidak diperlukan seperti ?is_from_webapp=1 dll.
 */
export function cleanVideoUrl(url: string): string {
    return url.split('?')[0];
}

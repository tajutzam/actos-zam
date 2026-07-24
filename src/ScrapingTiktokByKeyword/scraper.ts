import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

import { PlaywrightCrawler } from 'crawlee';
import type { Page } from 'playwright';
import { Actor } from 'apify';

import { MAX_LIMIT, HEADLESS, PROFILE_DIR } from './config/config.js';
import { loadCookies, saveCookies } from './helpers/cookies/cookies.js';
import { dismissDialogs } from './helpers/dialogs/dialogs.js';
import { cleanVideoUrl, safeText } from './helpers/parsers/parsers.js';
import type { TiktokVideo, ScrapeResult } from './interfaces/interfaces.js';

// ─── Video URL Collector ───────────────────────────────────────────────────────

/**
 * Scroll halaman pencarian TikTok dan kumpulkan URL video
 * hingga mencapai limit yang diminta.
 */
async function collectVideoUrls(page: Page, limit: number): Promise<string[]> {
    const urls = new Set<string>();
    let stagnantRounds = 0;

    for (
        let round = 0;
        round < 30 && urls.size < limit && stagnantRounds < 5;
        round++
    ) {
        const previousTotal = urls.size;

        const found = await page
            .locator('a[href*="/video/"]')
            .evaluateAll(anchors =>
                anchors.map(a => (a as HTMLAnchorElement).href),
            )
            .catch(() => []);

        for (const rawUrl of found) {
            const clean = cleanVideoUrl(rawUrl);
            if (clean.includes('tiktok.com/')) urls.add(clean);
            if (urls.size >= limit) break;
        }

        stagnantRounds = urls.size === previousTotal ? stagnantRounds + 1 : 0;

        if (urls.size >= limit) break;

        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(2000 + Math.floor(Math.random() * 1000));
    }

    return Array.from(urls).slice(0, limit);
}

// ─── Video Data Extractor ──────────────────────────────────────────────────────

/**
 * Membaca data lengkap dari halaman detail sebuah video TikTok.
 */
async function extractVideoData(
    page: Page,
    videoUrl: string,
    keyword: string,
): Promise<TiktokVideo> {
    await page.waitForTimeout(1500);

    try {
        await page.waitForSelector('[data-e2e="video-desc"], [data-e2e="browse-video-desc"]', { timeout: 15000 });
    } catch (e) {
        throw new Error(`Gagal memuat halaman video (timeout). URL: ${videoUrl}`);
    }

    // Username selalu bisa diambil secara akurat dari URL (contoh: /@username/video/...)
    let username = videoUrl.includes('/@') ? videoUrl.split('/@')[1].split('/')[0] : '';
    if (!username) {
        username = await safeText(page, '[data-e2e="browse-username"]');
    }

    const nicknameRaw = await safeText(page, '[data-e2e="browser-nickname"]');
    let description = await safeText(page, '[data-e2e="video-desc"]') || await safeText(page, '[data-e2e="browse-video-desc"]');
    
    // Ekstrak Hashtags (kumpulan link yang mengarah ke halaman tagar)
    const hashtags = await page.evaluate(() => {
        const anchors = document.querySelectorAll('[data-e2e="video-desc"] a[href*="/tag/"], [data-e2e="browse-video-desc"] a[href*="/tag/"]');
        return Array.from(anchors).map(a => a.textContent?.trim() || '').filter(Boolean);
    }).catch(() => []);

    // Bersihkan description dari hashtag dan enter berlebih
    for (const tag of hashtags) {
        description = description.replace(tag, '');
    }
    // Hapus simbol '#' sisa dan enter (\n) yang menumpuk
    description = description.replace(/#\s*/g, ' ').replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim();

    const likes = await safeText(page, '[data-e2e="like-count"]') || await safeText(page, '[data-e2e="browse-like-count"]') || '0';
    const comments = await safeText(page, '[data-e2e="comment-count"]') || await safeText(page, '[data-e2e="browse-comment-count"]') || '0';
    const views = await safeText(page, '[data-e2e="browse-video-views"]') || '0';

    // Memisahkan nickname dan waktu upload (biasanya formatnya "Nickname · 22 m yang lalu")
    let nickname = nicknameRaw;
    let postTime = new Date().toISOString();
    
    if (nicknameRaw.includes('·')) {
        const parts = nicknameRaw.split('·');
        nickname = parts[0].trim();
        postTime = parts[1].trim() + ` (scraped: ${new Date().toISOString()})`;
    } else {
        // Coba ekstrak timestamp dari text jika menggunakan layout standalone
        const feedText = await safeText(page, '[data-e2e="feed-video"]');
        if (feedText.includes('·')) {
            const timePart = feedText.split('·')[1]?.split(' ')[1]; // "1d ago" dll
            if (timePart) postTime = timePart.trim() + ` (scraped: ${new Date().toISOString()})`;
        }
    }

    const cleanUrl = cleanVideoUrl(videoUrl);

    return {
        url: cleanUrl,
        username,
        nickname,
        description,
        hashtags,
        likes,
        comments,
        views,
        timestamp: postTime,
        keyword,
        scrapedAt: new Date().toISOString(),
    };
}

// ─── Core Scraper ──────────────────────────────────────────────────────────────

/**
 * Menjalankan seluruh proses scraping TikTok berdasarkan keyword menggunakan PlaywrightCrawler.
 * Akan menggunakan cookies yang sudah disimpan dari script login utama.
 */
export async function runScraper(
    keyword: string,
    limit: number,
): Promise<ScrapeResult> {
    const finalLimit = Math.min(limit, MAX_LIMIT);
    const startedAt = new Date().toISOString();
    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const searchUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(keyword)}`;

    const videos = new Map<string, TiktokVideo>();
    const failedUrls = new Set<string>();

    await mkdir(PROFILE_DIR, { recursive: true });

    // Harus inisialisasi Actor karena kita menggunakan Apify KV Store di cookies helper
    await Actor.init();

    try {
        const crawler = new PlaywrightCrawler({
            maxConcurrency: 1,
            minConcurrency: 1,
            maxRequestRetries: 3,
            maxRequestsPerCrawl: finalLimit + 1,
            navigationTimeoutSecs: 90,
            requestHandlerTimeoutSecs: 240,
            sameDomainDelaySecs: 3,
            useSessionPool: false,

            launchContext: {
                launchOptions: {
                    headless: HEADLESS,
                    viewport: { width: 1366, height: 768 },
                },
            },

            // Memuat cookies sebelum navigasi ke halaman
            preNavigationHooks: [
                async ({ page }) => {
                    await loadCookies(page.context());
                },
            ],

            requestHandler: async ({ page, request, log }) => {
                const label = String(request.userData.label ?? '');

                // ── SEARCH ─────────────────────────────────────────────────────────
                if (label === 'SEARCH') {
                    await page.waitForLoadState('domcontentloaded');
                    await page.waitForTimeout(3000);
                    await dismissDialogs(page);

                    log.info(`Mengambil video untuk keyword "${keyword}"`);

                    const videoUrls = await collectVideoUrls(page, finalLimit);

                    if (videoUrls.length === 0) {
                        throw new Error(
                            `Tidak ada video ditemukan untuk keyword "${keyword}".`,
                        );
                    }

                    const sources = videoUrls.map(videoUrl => ({
                        url: videoUrl,
                        uniqueKey: `${videoUrl}:${runId}`,
                        userData: { label: 'VIDEO', keyword },
                    }));

                    const addResult = await crawler.addRequests(sources);
                    await addResult.waitForAllRequestsToBeAdded;

                    log.info(`${videoUrls.length} video ditambahkan ke antrean.`);
                    return;
                }

                // ── VIDEO ──────────────────────────────────────────────────────────
                if (label === 'VIDEO') {
                    await page.waitForLoadState('domcontentloaded');
                    await page.waitForTimeout(2000);
                    await dismissDialogs(page);

                    const video = await extractVideoData(
                        page,
                        request.loadedUrl ?? request.url,
                        keyword,
                    );

                    videos.set(video.url, video);
                    
                    // Simpan ulang cookies jika berubah
                    await saveCookies(page.context());

                    log.info(`Berhasil: ${video.url}`);
                }
            },

            failedRequestHandler: async ({ request, log }) => {
                failedUrls.add(request.url);
                log.error(`Gagal melakukan scrape pada: ${request.url}`);
            },
        });

        await crawler.run([
            {
                url: searchUrl,
                uniqueKey: `tiktok-search:${keyword}:${runId}`,
                userData: { label: 'SEARCH', keyword },
            },
        ]);

        const data = Array.from(videos.values()).slice(0, finalLimit);

        return {
            keyword,
            requestedLimit: finalLimit,
            total: data.length,
            failedTotal: failedUrls.size,
            failedUrls: Array.from(failedUrls),
            data,
            startedAt,
            completedAt: new Date().toISOString(),
        };

    } finally {
        // Jangan panggil Actor.exit() di sini jika berjalan sebagai API Server, 
        // karena akan mematikan proses utama Node.js (ECONNRESET di Postman).
    }
}

import { fileURLToPath } from 'node:url';

// ─── CONTOH PENGGUNAAN ───────────────────────────
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const keyword = process.argv[2] || 'programming humor';
    // Mengambil limit dari argumen kedua (jika ada), default 5
    const limit = process.argv[3] ? parseInt(process.argv[3], 10) : 5;
    
    console.log(`Menjalankan scraper untuk keyword: "${keyword}" dengan limit: ${limit}`);
    runScraper(keyword, limit).then(async results => {
        console.log('\n--- Hasil Scraping ---');
        console.log(JSON.stringify(results, null, 2));
        await Actor.exit(); // Exit hanya dipanggil jika script dijalankan dari terminal
    });
}

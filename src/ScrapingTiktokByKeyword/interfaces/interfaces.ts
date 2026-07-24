/**
 * Struktur data untuk setiap video TikTok yang berhasil di-scrape
 */
export interface TiktokVideo {
    url: string;
    username: string;
    nickname: string;
    description: string;
    hashtags: string[];
    likes: string;
    comments: string;
    views: string;
    timestamp: string;
    keyword: string;
    scrapedAt: string;
}

/**
 * Hasil akhir dari proses scraping secara keseluruhan
 */
export interface ScrapeResult {
    keyword: string;
    requestedLimit: number;
    total: number;
    failedTotal: number;
    failedUrls: string[];
    data: TiktokVideo[];
    startedAt: string;
    completedAt: string;
}

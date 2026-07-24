import { chromium } from 'playwright-extra';
import stealth from 'puppeteer-extra-plugin-stealth';

// Add stealth plugin and use defaults (all evasion techniques)
chromium.use(stealth());

export async function scrapeTiktokByKeyword(keyword: string, maxItems: number = 20) {
    console.log(`Starting scraper for keyword: "${keyword}"`);
    
    // Launch browser in non-headless mode to avoid bot detection better (optional)
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36'
    });
    
    const page = await context.newPage();
    
    // Encode keyword for URL
    const searchUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(keyword)}`;
    
    try {
        console.log(`Navigating to ${searchUrl}...`);
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
        
        // Wait for search results container to load
        // Note: TikTok selectors change frequently. 
        // These selectors might need adjustment based on the current TikTok DOM.
        await page.waitForSelector('[data-e2e="search_video-item"], .search-result-video', { timeout: 15000 });
        
        const videos: any[] = [];
        let previousHeight = 0;
        
        // Scroll and collect videos
        while (videos.length < maxItems) {
            const videoElements = await page.$$('[data-e2e="search_video-item"]');
            
            for (const el of videoElements) {
                if (videos.length >= maxItems) break;
                
                try {
                    // Extract data from each element
                    const linkEl = await el.$('a');
                    const url = await linkEl?.getAttribute('href') || '';
                    
                    const descEl = await el.$('[data-e2e="search-card-video-caption"], .video-desc');
                    const description = await descEl?.innerText() || '';
                    
                    const authorEl = await el.$('[data-e2e="search-card-user-unique-id"], .author-uniqueId');
                    const author = await authorEl?.innerText() || '';
                    
                    const viewsEl = await el.$('[data-e2e="search-card-video-views"], .video-count');
                    const views = await viewsEl?.innerText() || '';
                    
                    // Prevent duplicates
                    if (!videos.some(v => v.url === url) && url) {
                        videos.push({
                            url,
                            author,
                            description,
                            views
                        });
                        console.log(`Found video: ${url}`);
                    }
                } catch (e) {
                    console.warn('Error extracting data for an element', e);
                }
            }
            
            if (videos.length >= maxItems) {
                break;
            }
            
            // Scroll down
            previousHeight = await page.evaluate('document.body.scrollHeight') as number;
            await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
            
            // Wait for new items to load
            await page.waitForTimeout(2000);
            
            const newHeight = await page.evaluate('document.body.scrollHeight') as number;
            // If height didn't change, we might be at the bottom or hit a captcha
            if (newHeight === previousHeight) {
                console.log('Reached the bottom of the page or blocked by captcha.');
                break;
            }
        }
        
        console.log(`Successfully scraped ${videos.length} videos.`);
        return videos;
        
    } catch (error) {
        console.error('Error during scraping:', error);
        return [];
    } finally {
        await browser.close();
    }
}

// Example usage if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const keyword = process.argv[2] || 'programming humor';
    scrapeTiktokByKeyword(keyword, 10).then(results => {
        console.log('\n--- Final Results ---');
        console.log(JSON.stringify(results, null, 2));
    });
}

import * as http from 'node:http';
import { URL } from 'node:url';
import { runScraper } from './scraper.js';

const PORT = 3000;

const server = http.createServer(async (req, res) => {
    // Header agar terbaca sebagai JSON yang rapi di Postman
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*'); // Opsional untuk CORS

    // Cek apakah endpoint yang dipanggil benar
    if (req.method === 'GET' && req.url?.startsWith('/api/scrape')) {
        const url = new URL(req.url, `http://${req.headers.host}`);
        const keyword = url.searchParams.get('keyword');
        const limitStr = url.searchParams.get('limit');
        
        // Konversi limit menjadi angka, default 5 jika tidak diset
        const limit = limitStr ? parseInt(limitStr, 10) : 5;

        if (!keyword) {
            res.writeHead(400);
            res.end(JSON.stringify({ error: "Parameter 'keyword' wajib disertakan di URL." }));
            return;
        }

        try {
            console.log(`[API] Memulai proses scrape untuk keyword: "${keyword}" (limit: ${limit})`);
            
            // Panggil scraper utama yang ada di scraper.ts
            const result = await runScraper(keyword, limit);
            
            // Kembalikan hasilnya langsung ke Postman
            res.writeHead(200);
            res.end(JSON.stringify(result, null, 2));
            
            console.log(`[API] Selesai mengirim data ke Postman!`);
        } catch (error: any) {
            console.error(`[API] Error:`, error);
            res.writeHead(500);
            res.end(JSON.stringify({ error: error.message }));
        }
    } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: "Endpoint tidak ditemukan. Coba gunakan: GET /api/scrape?keyword=..." }));
    }
});

server.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`🚀 API Scraper TikTok berjalan di port ${PORT}`);
    console.log(`=========================================`);
    console.log(`Buka Postman dan kirim request GET ke:`);
    console.log(`http://localhost:${PORT}/api/scrape?keyword=kucing+lucu&limit=3\n`);
});

import "dotenv/config";
import { Actor } from "apify";
import { chromium } from "playwright-extra";
import stealth from "puppeteer-extra-plugin-stealth";
import { Cookie } from "playwright";

chromium.use(stealth());

await Actor.init();

interface StoredSession {
  cookies: Cookie[];
  capturedAt: string;
}

const store = await Actor.openKeyValueStore("cookie-sessions");

const PLATFORMS = [
  { name: "x", key: "x-main", url: "https://x.com/home" },
  { name: "instagram", key: "ig-main", url: "https://www.instagram.com/" },
  { name: "threads", key: "threads-main", url: "https://www.threads.net/" },
];

const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  for (const p of PLATFORMS) {
    console.log(`--- Validating ${p.name} ---`);

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    });

    const page = await context.newPage();
    const session = await store.getValue<StoredSession>(p.key);

    if (!session) {
      console.log(`[!] Session for ${p.name} not found.`);
      await context.close();
      continue;
    }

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

    await page.goto(p.url, { waitUntil: "domcontentloaded", timeout: 45000 });

    const isAuth = !page.url().includes("login");
    console.log(`Result ${p.name}: ${isAuth ? "VALID" : "INVALID"}`);

    if (isAuth) {
      const newCookies = await context.cookies();
      await store.setValue(p.key, {
        cookies: newCookies,
        capturedAt: new Date().toISOString(),
      });
    }

    /* implementasi login di sini ke social media yang invalid, lalu ambil cookiesnya
      untuk username dan password akun yang digunakan, gunakan lewat username misal
      process.env.USERNAME_THREADS
      process.env.USERNAME_PASSWORD
    */ 
    

    await context.close();
  }
} catch (error) {
  console.error("Critical Error:", error);
} finally {
  await browser.close();
  await Actor.exit();
}

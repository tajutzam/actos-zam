import "dotenv/config";
import { Actor } from "apify";
import { chromium } from "playwright-extra";
import stealth from "puppeteer-extra-plugin-stealth";
import { Cookie } from "playwright";
import { performLogin, getCredentials } from "./login.js";

chromium.use(stealth());

await Actor.init();

interface StoredSession {
  cookies: Cookie[];
  capturedAt: string;
}

const store = await Actor.openKeyValueStore("cookie-sessions");

const PLATFORMS = [
  { name: "x", key: "x-main", url: "https://x.com/home", loginUrl: "https://x.com/i/flow/login" },
  { name: "instagram", key: "ig-main", url: "https://www.instagram.com/", loginUrl: "https://www.instagram.com/accounts/login/" },
  { name: "threads", key: "threads-main", url: "https://www.threads.net/", loginUrl: "https://www.threads.net/login" },
];

const browser = await chromium.launch({ channel: "chrome", headless: false });

try {
  for (const p of PLATFORMS) {
    console.log(`\n--- Validating ${p.name} ---`);

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    });

    try {
      const page = await context.newPage();
      const session = await store.getValue<StoredSession>(p.key);

      // Helper: coba login otomatis dan simpan cookie jika berhasil
      const tryAutoLogin = async () => {
        const credentials = getCredentials(p.name);

        if (!credentials) {
          console.log(`[!] No credentials found for ${p.name}. Skipping auto-login.`);
          return;
        }

        console.log(`[*] Attempting auto-login for ${p.name}...`);
        const loginSuccess = await performLogin(
          page,
          p.name,
          credentials.username,
          credentials.password,
          credentials.phone
        );

        if (loginSuccess) {
          console.log(`[✓] Login ${p.name} successful! Saving new cookies...`);
          const newCookies = await context.cookies();
          await store.setValue(p.key, {
            cookies: newCookies,
            capturedAt: new Date().toISOString(),
          });
        } else {
          console.log(`[✗] Login ${p.name} failed.`);
        }
      };

      if (!session) {
        // Session belum ada — langsung coba login untuk buat session baru
        console.log(`[!] Session for ${p.name} not found. Will attempt login...`);
        await tryAutoLogin();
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
        // Session masih valid — simpan cookie terbaru
        const newCookies = await context.cookies();
        await store.setValue(p.key, {
          cookies: newCookies,
          capturedAt: new Date().toISOString(),
        });
      } else {
        // Session INVALID — coba login otomatis
        await tryAutoLogin();
      }
    } catch (error) {
      console.error(`[!] Error processing ${p.name}:`, error);
    } finally {
      await context.close();
    }
  }
} catch (error) {
  console.error("Critical Error:", error);
} finally {
  await browser.close();
  await Actor.exit();
}

import type { Page } from "playwright";
import { randomDelay } from "../utils.js";

export async function loginTiktok(
  page: Page,
  username: string,
  password: string,
): Promise<boolean> {
  try {
    if (!page.url().includes("login")) {
      console.log(`  [TikTok] Navigating to login page...`);
      // Use the specific email/username login URL if possible to avoid extra clicks
      await page.goto("https://www.tiktok.com/login/phone-or-email/email", {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
    }

    const usernameInput = await page.waitForSelector(
      'input[name="username"], input[type="text"]',
      { timeout: 30000 },
    );
    if (!usernameInput) throw new Error("Username input not found");

    await randomDelay(500, 1500);
    await usernameInput.fill(username);

    const passwordInput = await page.waitForSelector(
      'input[type="password"]',
      { timeout: 30000 },
    );
    if (!passwordInput) throw new Error("Password input not found");

    await randomDelay(300, 800);
    await passwordInput.fill(password);
    await randomDelay(500, 1200);

    console.log(`  [TikTok] Submitting login...`);
    const loginBtn = await page.waitForSelector('button[type="submit"], button[data-e2e="login-button"]', { timeout: 5000 }).catch(() => null);
    
    if (loginBtn) {
        await loginBtn.click();
    } else {
        await passwordInput.press('Enter');
    }

    console.log(`  [TikTok] Waiting for navigation after login... (Timeout: 60s)`);
    console.log(`  [TikTok] INFO: TikTok biasanya memunculkan Captcha. Jika script gagal di sini, jalankan script dengan headless: false di main.ts lalu selesaikan Captcha secara manual.`);
    
    await page
      .waitForURL((url) => !url.toString().includes("login"), {
        timeout: 60000,
      })
      .catch(() => {});

    await randomDelay(2000, 4000);

    const finalUrl = page.url();
    const success = !finalUrl.includes("login");
    console.log(`  [TikTok] Final URL: ${finalUrl} — ${success ? "OK" : "FAIL"}`);
    return success;
  } catch (error) {
    console.error(`  [TikTok] Login error:`, error);
    return false;
  }
}

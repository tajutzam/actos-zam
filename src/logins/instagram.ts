import type { Page } from "playwright";
import { randomDelay } from "../utils.js";


export async function loginInstagram(
  page: Page,
  username: string,
  password: string,
): Promise<boolean> {
  try {
    if (!page.url().includes("login")) {
      console.log(`  [IG] Navigating to login page...`);
      await page.goto("https://www.instagram.com/accounts/login/", {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
    }

    const usernameInput = await page.waitForSelector(
      'input[name="username"], input[name="email"], input[aria-label*="username" i], input[aria-label*="email" i], input[aria-label*="phone" i]',
      { timeout: 30000 },
    );
    if (!usernameInput) throw new Error("Username input not found");

    await randomDelay(500, 1500);
    await usernameInput.fill(username);

    const passwordInput = await page.waitForSelector(
      'input[name="password"], input[name="pass"], input[type="password"]',
      { timeout: 50000 },
    );
    if (!passwordInput) throw new Error("Password input not found");

    await randomDelay(300, 800);
    await passwordInput.fill(password);
    await randomDelay(500, 1200);

    // Submitting login via Enter key to avoid dynamic button selection issues
    console.log(`  [IG] Submitting login by pressing Enter...`);
    await passwordInput.press('Enter');

    console.log(`  [IG] Waiting for navigation after login...`);
    await page
      .waitForURL((url) => !url.toString().includes("login"), {
        timeout: 30000,
      })
      .catch(() => {});

    await randomDelay(2000, 4000);

    const saveInfoButton = await page
      .waitForSelector('button:has-text("Not Now"), button:has-text("Nanti Saja")', { timeout: 5000 })
      .catch(() => null);

    if (saveInfoButton) {
      console.log(`  [IG] Dismissing "Save Login Info" dialog...`);
      await saveInfoButton.click();
      await randomDelay(1000, 2000);
    }

    const notifButton = await page
      .waitForSelector('button:has-text("Not Now"), button:has-text("Nanti Saja")', { timeout: 5000 })
      .catch(() => null);

    if (notifButton) {
      console.log(`  [IG] Dismissing "Notifications" dialog...`);
      await notifButton.click();
      await randomDelay(1000, 2000);
    }

    const finalUrl = page.url();
    const success = !finalUrl.includes("login");
    console.log(`  [IG] Final URL: ${finalUrl} — ${success ? "OK" : "FAIL"}`);
    return success;
  } catch (error) {
    console.error(`  [IG] Login error:`, error);
    return false;
  }
}
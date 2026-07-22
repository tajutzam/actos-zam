import type { Page } from "playwright";
import { randomDelay } from "../utils";

/**
 * Login ke Instagram.
 */
export async function loginInstagram(
  page: Page,
  username: string,
  password: string,
  phone?: string,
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
      'input[name="email"], input[aria-label*="username" i], input[aria-label*="email" i], input[aria-label*="phone" i]',
      { timeout: 30000 },
    );
    if (!usernameInput) throw new Error("Username input not found");

    await randomDelay(500, 1500);
    await usernameInput.fill(username);

    const passwordInput = await page.waitForSelector(
      'input[name="pass"], input[type="password"]',
      { timeout: 50000 },
    );
    if (!passwordInput) throw new Error("Password input not found");

    await randomDelay(300, 800);
    await passwordInput.fill(password);
    await randomDelay(500, 1200);

    console.log(`  [IG] Clicking Log in...`);
    const loginButton = await page.waitForSelector(
      'button[type="submit"], div[role="button"]:has-text("Login"), div[role="button"]:has-text("Masuk"), div[role="button"]:has-text("Log in")',
      { timeout: 10000 },
    );
    if (!loginButton) throw new Error("Login button not found");
    await loginButton.click();

    console.log(`  [IG] Waiting for navigation after login...`);
    await page
      .waitForURL((url) => !url.toString().includes("login"), {
        timeout: 30000,
      })
      .catch(() => {});

    await randomDelay(2000, 4000);

    const saveInfoButton = await page
      .waitForSelector('button:has-text("Not Now")', { timeout: 5000 })
      .catch(() => null);

    if (saveInfoButton) {
      console.log(`  [IG] Dismissing "Save Login Info" dialog...`);
      await saveInfoButton.click();
      await randomDelay(1000, 2000);
    }

    const notifButton = await page
      .waitForSelector('button:has-text("Not Now")', { timeout: 5000 })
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

import type { Page } from "playwright";
import { randomDelay } from "../utils";

/**
 * Login ke Threads.
 */
export async function loginThreads(
  page: Page,
  username: string,
  password: string,
  phone?: string,
): Promise<boolean> {
  try {
    console.log(`  [Threads] Navigating to login page...`);
    await page.goto("https://www.threads.net/login", {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });

    await page.waitForLoadState("networkidle").catch(() => { });
    await randomDelay(3000, 5000);

    await page.screenshot({ path: "debug-threads-login.png" });
    console.log(`  [Threads] Screenshot saved: debug-threads-login.png`);

    console.log(`  [Threads] Waiting for login form...`);
    const usernameInput = await page.waitForSelector(
      'input[name="username"], input[aria-label*="username" i], input[aria-label*="email" i], input[type="text"]',
      { timeout: 30000 },
    );
    if (!usernameInput) throw new Error("Username input not found");

    await randomDelay(500, 1500);
    await usernameInput.fill(username);

    const passwordInput = await page.waitForSelector(
      'input[name="password"], input[type="password"]',
      { timeout: 10000 },
    );
    if (!passwordInput) throw new Error("Password input not found");

    await randomDelay(300, 800);
    await passwordInput.fill(password);
    await randomDelay(500, 1200);

    console.log(`  [Threads] Clicking Log in...`);
    const loginButton = await page.waitForSelector(
      'button[type="submit"], button:has-text("Log in"), div[role="button"]:has-text("Log in"), div[role="button"]:has-text("Log In")',
      { timeout: 10000 },
    );
    if (!loginButton) throw new Error("Login button not found");
    await loginButton.click();

    console.log(`  [Threads] Waiting for redirect back to Threads...`);
    await page
      .waitForURL(
        (url) => {
          const urlStr = url.toString();
          return urlStr.includes("threads.net") && !urlStr.includes("login");
        },
        { timeout: 45000 },
      )
      .catch(() => {});

    await randomDelay(2000, 4000);

    const finalUrl = page.url();
    const success = !finalUrl.includes("login");
    console.log(
      `  [Threads] Final URL: ${finalUrl} — ${success ? "OK" : "FAIL"}`,
    );
    return success;
  } catch (error) {
    console.error(`  [Threads] Login error:`, error);
    return false;
  }
}

import type { Page } from "playwright";
import { randomDelay } from "../utils.js";


export async function loginX(
  page: Page,
  username: string,
  password: string,
): Promise<boolean> {
  try {
    console.log(`  [X] Navigating to login page...`);
    await page.goto("https://x.com/i/flow/login", {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });

    console.log(`  [X] Waiting for username input...`);
    const usernameInput = await page.waitForSelector(
      'input[autocomplete="username"], input[name="text"], input[name="username_or_email"]',
      { timeout: 30000, state: 'visible' },
    );
    if (!usernameInput) throw new Error("Username input not found");

    await randomDelay(500, 1500);
    await usernameInput.fill(username);
    await randomDelay(300, 800);

    console.log(`  [X] Submitting username by pressing Enter...`);
    await usernameInput.press('Enter');

    await randomDelay(2000, 4000);

    console.log(`  [X] Waiting for password input...`);
    const passwordInput = await page.waitForSelector(
      'input[name="password"], input[type="password"]',
      { timeout: 15000, state: 'visible' },
    );
    if (!passwordInput) throw new Error("Password input not found");

    await randomDelay(500, 1500);
    await passwordInput.fill(password);
    await randomDelay(500, 1000);

    console.log(`  [X] Submitting password...`);
    await passwordInput.press('Enter');
    await randomDelay(3000, 5000);

    const confirmInput = await page.$('input[name="text"], input[data-testid="ocfEnterTextTextInput"]').catch(() => null);
    if (confirmInput && await confirmInput.isVisible()) {
      console.log(`  [X] "Confirm your account" screen detected. Filling username...`);
      await confirmInput.fill(username);
      await randomDelay(500, 1000);
      await confirmInput.press('Enter');
      await randomDelay(3000, 5000);
    }

    console.log(`  [X] Waiting for navigation after login...`);
    await page.waitForURL((url) => !url.toString().includes("/login"), {
      timeout: 30000,
    });

    await randomDelay(2000, 4000);

    const finalUrl = page.url();
    const success = !finalUrl.includes("login");
    console.log(`  [X] Final URL: ${finalUrl} — ${success ? "OK" : "FAIL"}`);
    return success;
  } catch (error) {
    console.error(`  [X] Login error:`, error);
    return false;
  }
}
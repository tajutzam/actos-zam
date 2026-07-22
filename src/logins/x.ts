import type { Page } from "playwright";
import { randomDelay } from "../utils";

/**
 * Login ke X (Twitter).
 */
export async function loginX(
  page: Page,
  username: string,
  password: string,
  phone?: string,
): Promise<boolean> {
  try {
    console.log(`  [X] Navigating to login page...`);
    await page.goto("https://x.com/i/flow/login", {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });

    console.log(`  [X] Waiting for username input...`);
    const usernameInput = await page.waitForSelector(
      'input[name="username_or_email"], input[autocomplete="username"]',
      { timeout: 30000 },
    );
    if (!usernameInput) throw new Error("Username input not found");

    await randomDelay(500, 1500);
    await usernameInput.fill(username);
    await randomDelay(300, 800);

    // Klik tombol "Continue"
    console.log(`  [X] Clicking Continue...`);
    const nextButton = await page.waitForSelector(
      'button[type="submit"]:has-text("Continue"), button:has-text("Continue")',
      { timeout: 10000 },
    );
    if (!nextButton) throw new Error("Continue button not found");
    await nextButton.click();

    await randomDelay(1500, 3000);

    // Cek apakah X meminta verifikasi tambahan (phone/email confirmation)
    const phoneInput = await page
      .waitForSelector('input[name="phone"], input[data-testid="ocfEnterTextTextInput"]', {
        timeout: 5000,
      })
      .catch(() => null);

    if (phoneInput) {
      if (!phone) {
        console.log(`  [X] ⚠ X asking for phone verification, but PHONE_X is not set in .env. Cannot proceed.`);
        return false;
      }
      console.log(`  [X] Phone verification detected.`);
      
      // Pilih negara Indonesia di dropdown (jika ada)
      const countryBtn = await page.waitForSelector('button[aria-label^="Select country"]', { timeout: 3000 }).catch(() => null);
      if (countryBtn) {
        console.log(`  [X] Selecting country: Indonesia...`);
        await countryBtn.click();
        await randomDelay(500, 1000);
        
        // Cari opsi Indonesia di dalam listbox
        const indonesiaOption = await page.waitForSelector('[role="option"]:has-text("Indonesia")', { timeout: 5000 }).catch(() => null);
        if (indonesiaOption) {
          await indonesiaOption.click();
          console.log(`  [X] Country Indonesia selected.`);
          await randomDelay(500, 1000);
        } else {
          console.log(`  [X] Could not find Indonesia in dropdown.`);
        }
      }

      console.log(`  [X] Filling phone number...`);
      await phoneInput.fill(phone);
      await randomDelay(500, 1000);

      console.log(`  [X] Submitting phone number (pressing Enter)...`);
      await phoneInput.press('Enter');
      await randomDelay(3000, 5000);
      
      // Jika Twitter malah minta kode SMS, klik "Use password"
      const usePasswordBtn = await page.waitForSelector('text="Use password"', { timeout: 5000, state: 'visible' }).catch(() => null);
      if (usePasswordBtn) {
        console.log(`  [X] SMS code requested. Clicking "Use password"...`);
        await usePasswordBtn.click();
        await randomDelay(1500, 3000);
      }
    }

    // Tunggu input password
    console.log(`  [X] Waiting for password input...`);
    const passwordInput = await page.waitForSelector(
      'input[name="password"], input[type="password"]',
      { timeout: 15000, state: 'visible' },
    );
    if (!passwordInput) throw new Error("Password input not found");

    // Trik Bypass: Cek apakah Twitter memunculkan field Phone/Email lagi di atas password
    const fallbackUsernameInput = await page.$('input[type="text"], input[type="tel"], input[name="text"], input[name="session[username_or_email]"]');
    if (fallbackUsernameInput) {
      const isVisible = await fallbackUsernameInput.isVisible();
      if (isVisible) {
        console.log(`  [X] Dual-input screen detected. Forcing top field to username...`);
        await fallbackUsernameInput.fill(""); // bersihkan
        await randomDelay(300, 500);
        await fallbackUsernameInput.fill(username); // ganti dengan username asli
        await randomDelay(500, 1000);
      }
    }

    await randomDelay(500, 1500);
    await passwordInput.fill(password);
    await randomDelay(500, 1000);

    // Tekan Enter untuk submit password
    console.log(`  [X] Submitting password (pressing Enter)...`);
    await passwordInput.press('Enter');
    await randomDelay(3000, 5000);

    // Cek layar "Confirm your account" (meminta Username/Email lagi)
    const confirmInput = await page.$('input[name="text"], input[data-testid="ocfEnterTextTextInput"]').catch(() => null);
    if (confirmInput && await confirmInput.isVisible()) {
      console.log(`  [X] "Confirm your account" screen detected. Filling username...`);
      await confirmInput.fill(username);
      await randomDelay(500, 1000);
      await confirmInput.press('Enter');
      await randomDelay(3000, 5000);
    }

    // Tunggu navigasi selesai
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

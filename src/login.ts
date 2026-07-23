import type { Page } from "playwright";
import { loginX } from "./logins/x.js";
import { loginInstagram } from "./logins/instagram.js";
import { loginThreads } from "./logins/threads.js";
import { loginTiktok } from "./logins/tiktok.js";

export async function performLogin(
  page: Page,
  platformName: string,
  username: string,
  password: string,
): Promise<boolean> {
  switch (platformName) {
    case "x":
      return loginX(page, username, password);
    case "instagram":
      return loginInstagram(page, username, password);
    case "threads":
      return loginThreads(page, username, password);
    case "tiktok":
      return loginTiktok(page, username, password);
    default:
      console.log(`  [!] No login handler for platform: ${platformName}`);
      return false;
  }
}

/**
 * Mengambil credential dari environment variable berdasarkan nama platform.
 * Return null jika credential tidak ditemukan.
 */
export function getCredentials(
  platformName: string,
): { username: string; password: string; phone?: string } | null {
  const credMap: Record<string, { usernameKey: string; passwordKey: string; phoneKey?: string }> =
  {
    x: { usernameKey: "USERNAME_X", passwordKey: "PASSWORD_X", phoneKey: "PHONE_X" },
    instagram: { usernameKey: "USERNAME_IG", passwordKey: "PASSWORD_IG" },
    threads: {
      usernameKey: "USERNAME_THREADS",
      passwordKey: "PASSWORD_THREADS",
    },
    tiktok: { usernameKey: "USERNAME_TIKTOK", passwordKey: "PASSWORD_TIKTOK" },
  };

  const keys = credMap[platformName];
  if (!keys) return null;

  const username = process.env[keys.usernameKey];
  const password = process.env[keys.passwordKey];
  const phone = keys.phoneKey ? process.env[keys.phoneKey] : undefined;

  if (!username || !password) {
    console.log(
      `  [!] Missing credentials: ${keys.usernameKey} or ${keys.passwordKey} not set.`,
    );
    return null;
  }

  return { username, password, phone };
}

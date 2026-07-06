import { chromium, type BrowserContextOptions } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

type StorageState = NonNullable<BrowserContextOptions["storageState"]>;

const SESSION_PATH = join(process.cwd(), "data", "metricool-session.json");

export function metricoolSessionPath(): string {
  return SESSION_PATH;
}

export function hasMetricoolSession(): boolean {
  return existsSync(SESSION_PATH);
}

/**
 * Metricool keeps its session in browser localStorage/IndexedDB rather than
 * a cookie (confirmed live: the origin's own storage directory shows up
 * under Firefox's profile, but `cookies.sqlite` has nothing for
 * `app.metricool.com` even right after a real login) — so the cookie-jar
 * reuse trick every other cookie-based extractor relies on
 * (`cookies/firefox.ts`) doesn't work here. `loadMetricoolStorageState`
 * reads back what `runMetricoolLogin` saved instead.
 */
export function loadMetricoolStorageState(): StorageState {
  if (!existsSync(SESSION_PATH)) {
    throw new Error(
      "No saved Metricool session found. Run `trackr metricool-login` once (opens a real browser " +
        "window to log in), then try again."
    );
  }
  return JSON.parse(readFileSync(SESSION_PATH, "utf8"));
}

/**
 * One-time interactive login: opens a real, visible browser window so the
 * user can log in to Metricool normally (including Google/Facebook SSO),
 * then persists Playwright's `storageState()` — cookies *and* localStorage
 * together — so every later `trackr fetch` can reuse it headlessly.
 */
export async function runMetricoolLogin(): Promise<void> {
  const browser = await chromium.launch({ headless: false });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("https://app.metricool.com/login", { waitUntil: "domcontentloaded" });

    console.log("A browser window just opened — log in to Metricool there. Waiting up to 5 minutes...");
    await page.waitForURL(
      (url) => url.hostname.endsWith("metricool.com") && !url.pathname.includes("/login"),
      { timeout: 5 * 60 * 1000 }
    );

    const state = await context.storageState();
    mkdirSync(dirname(SESSION_PATH), { recursive: true });
    writeFileSync(SESSION_PATH, JSON.stringify(state, null, 2));
    console.log(`Session saved to ${SESSION_PATH}. You can now run \`trackr fetch --platform metricool\`.`);
  } finally {
    await browser.close();
  }
}

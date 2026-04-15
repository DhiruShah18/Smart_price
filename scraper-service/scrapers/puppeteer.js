/**
 * scrapers/puppeteer.js
 *
 * Puppeteer-extra with stealth plugin — the primary fetch layer.
 * Patches ~30 bot-detection vectors including:
 *   - navigator.webdriver
 *   - Chrome runtime / plugins spoofing
 *   - WebGL / canvas fingerprinting
 *   - iframe contentWindow detection
 *   - Permission API spoofing
 *   - User-Agent consistency across JS + HTTP headers
 *
 * A small pool of browser pages runs requests in parallel so concurrent
 * searches don't queue behind each other. The browser stays open between
 * requests — startup happens once.
 */

const puppeteer = require("puppeteer-extra");
const StealthPlugin = require("puppeteer-extra-plugin-stealth");

puppeteer.use(StealthPlugin());

// ── Config ────────────────────────────────────────────────────────────────────

const POOL_SIZE = 3; // concurrent pages

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
];

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1536, height: 864 },
  { width: 1366, height: 768 },
];

// Resource types to block — speeds up loads significantly
const BLOCKED_RESOURCES = new Set([
  "image", "media", "font", "stylesheet",
]);

// ── Browser singleton ─────────────────────────────────────────────────────────

let browser = null;
let pagePool = []; // { page, busy }

async function getBrowser() {
  if (browser && browser.isConnected()) return browser;

  console.log("[Puppeteer] Launching browser...");
  browser = await puppeteer.launch({
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-blink-features=AutomationControlled",
      "--disable-infobars",
      "--disable-dev-shm-usage",
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--metrics-reporting-url=''",
      "--window-size=1920,1080",
    ],
    defaultViewport: null, // let each page set its own
    ignoreHTTPSErrors: true,
  });

  browser.on("disconnected", () => {
    console.warn("[Puppeteer] Browser disconnected — will relaunch on next request");
    browser = null;
    pagePool = [];
  });

  // Pre-warm the page pool
  pagePool = await Promise.all(
    Array.from({ length: POOL_SIZE }, () => _createPoolPage())
  );

  console.log(`[Puppeteer] Ready — ${POOL_SIZE} pages in pool`);
  return browser;
}

async function _createPoolPage() {
  const br = await getBrowser();
  const page = await br.newPage();
  await _configurePage(page);
  return { page, busy: false };
}

async function _configurePage(page) {
  const ua = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
  const vp = VIEWPORTS[Math.floor(Math.random() * VIEWPORTS.length)];

  await page.setUserAgent(ua);
  await page.setViewport(vp);

  // Block heavy assets
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (BLOCKED_RESOURCES.has(req.resourceType())) {
      req.abort();
    } else {
      req.continue();
    }
  });

  // Extra stealth: override navigator properties JS-side
  await page.evaluateOnNewDocument(() => {
    // Chrome runtime must exist
    if (!window.chrome) window.chrome = { runtime: {} };

    // Languages
    Object.defineProperty(navigator, "languages", {
      get: () => ["en-IN", "en-GB", "en"],
    });

    // Hardware concurrency (headless often returns 2, real machines: 8+)
    Object.defineProperty(navigator, "hardwareConcurrency", {
      get: () => 8,
    });

    // Device memory
    Object.defineProperty(navigator, "deviceMemory", {
      get: () => 8,
    });

    // Canvas noise
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (type) {
      const ctx = this.getContext("2d");
      if (ctx) {
        const imageData = ctx.getImageData(0, 0, this.width, this.height);
        for (let i = 0; i < imageData.data.length; i += 4) {
          imageData.data[i] ^= Math.floor(Math.random() * 3);
        }
        ctx.putImageData(imageData, 0, 0);
      }
      return origToDataURL.apply(this, arguments);
    };
  });

  return page;
}

// ── Page pool borrow/return ───────────────────────────────────────────────────

async function borrowPage() {
  await getBrowser(); // ensure browser is up

  // Wait for a free slot (poll every 200ms)
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const slot = pagePool.find((s) => !s.busy);
    if (slot) {
      slot.busy = true;
      return slot;
    }
    await sleep(200);
  }
  throw new Error("Page pool timeout — all pages busy for 60s");
}

function returnPage(slot) {
  slot.busy = false;
}

// ── Main fetch function ───────────────────────────────────────────────────────

/**
 * Fetch a URL using the stealth browser pool.
 *
 * @param {string} url
 * @param {object} opts
 * @param {string} opts.waitUntil   - 'domcontentloaded' | 'networkidle2' | 'load'
 * @param {number} opts.extraWaitMs - Additional ms after load (simulates reading)
 * @param {boolean} opts.scroll     - Scroll to trigger lazy-loaded content
 * @param {string} opts.siteHint    - Used in log labels only
 * @returns {Promise<string|null>}  - Page HTML or null on failure
 */
async function fetchWithPuppeteer(url, opts = {}) {
  const {
    waitUntil = "domcontentloaded",
    extraWaitMs = 0,
    scroll = false,
    siteHint = "Puppeteer",
  } = opts;

  const slot = await borrowPage();
  const { page } = slot;

  try {
    console.log(`[${siteHint}] → ${url.substring(0, 80)}`);

    const resp = await page.goto(url, {
      waitUntil,
      timeout: 30_000,
    });

    if (!resp || resp.status() >= 400) {
      console.warn(`[${siteHint}] HTTP ${resp ? resp.status() : "no response"}`);
      return null;
    }

    // Human-like pause
    await sleep(800 + Math.random() * 1400);

    if (extraWaitMs) await page.waitForTimeout(extraWaitMs);

    if (scroll) await humanScroll(page);

    const html = await page.content();
    console.log(`[${siteHint}] ✓ ${html.length.toLocaleString()} chars (HTTP ${resp.status()})`);

    return html.length > 500 ? html : null;
  } catch (err) {
    console.error(`[${siteHint}] Error: ${err.message}`);
    // Page may be in a bad state — replace it in the pool
    try {
      await page.goto("about:blank");
    } catch {}
    return null;
  } finally {
    returnPage(slot);
  }
}

async function humanScroll(page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) {
      window.scrollBy(0, window.innerHeight * 0.6);
      await new Promise((r) => setTimeout(r, 300 + Math.random() * 400));
    }
    window.scrollTo(0, 0);
  });
}

// ── Shutdown ──────────────────────────────────────────────────────────────────

async function shutdown() {
  if (browser) {
    await browser.close();
    browser = null;
    pagePool = [];
    console.log("[Puppeteer] Browser closed");
  }
}

// ── Util ──────────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Price detection heuristic ─────────────────────────────────────────────────

/**
 * Quick check: does the HTML contain what looks like an Indian rupee price?
 * Used to decide whether to trigger the ScraperAPI fallback.
 */
function htmlHasPrices(html) {
  if (!html) return false;
  // Look for ₹ followed by digits (with optional commas)
  return /₹\s*[\d,]{3,}/.test(html);
}

module.exports = { fetchWithPuppeteer, htmlHasPrices, shutdown, getBrowser };

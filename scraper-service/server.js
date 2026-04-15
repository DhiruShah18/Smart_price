/**
 * server.js — SmartPrice Scraper Service
 *
 * Express REST server on port 3001.
 * Flask calls POST /scrape with { url, site, options }.
 * This service tries Playwright first, falls back to ScraperAPI if needed,
 * and returns { html, source } where source is "puppeteer" | "scraperapi" | null.
 *
 * Endpoints:
 *   GET  /health        — liveness check, reports browser/ScraperAPI status
 *   POST /scrape        — fetch one URL, return HTML
 *   POST /scrape-batch  — fetch multiple URLs in parallel (up to 4)
 *   POST /shutdown      — graceful browser shutdown (for dev use)
 */

const express = require("express");
const { fetchWithPuppeteer, htmlHasPrices, shutdown, getBrowser } = require("./scrapers/puppeteer");
const { fetchWithScraperAPI, isEnabled: scraperApiEnabled } = require("./scrapers/scraperapi");

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

// ── Per-site scraping config ──────────────────────────────────────────────────
//
// Different sites need different Playwright strategies.
// "renderJs" on the ScraperAPI fallback costs 5 credits vs 1 — only enable
// where the site is definitely JS-rendered.

const SITE_CONFIG = {
  amazon: {
    waitUntil:    "networkidle2",
    extraWaitMs:  600,
    scroll:       true,
    sapiRenderJs: true,
  },
  flipkart: {
    waitUntil:    "networkidle2",
    extraWaitMs:  400,
    scroll:       true,
    sapiRenderJs: true,
  },
  croma: {
    waitUntil:   "domcontentloaded",
    extraWaitMs: 0,
    scroll:      true,
    sapiRenderJs: false,
  },
  default: {
    waitUntil:   "domcontentloaded",
    extraWaitMs: 0,
    scroll:      false,
    sapiRenderJs: false,
  },
};

function getSiteConfig(site) {
  return SITE_CONFIG[(site || "").toLowerCase()] || SITE_CONFIG.default;
}

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * GET /health
 * Returns service status. Flask checks this on startup.
 */
app.get("/health", async (req, res) => {
  let browserOk = false;
  try {
    const br = await getBrowser();
    browserOk = br.isConnected();
  } catch {}

  res.json({
    status:           "ok",
    browser:          browserOk ? "connected" : "not started",
    scraperapi:       scraperApiEnabled() ? "configured" : "not configured (fallback disabled)",
    poolSize:         parseInt(process.env.POOL_SIZE || "3"),
  });
});

/**
 * POST /scrape
 * Body: { url, site, options? }
 *   url     — the target URL
 *   site    — "amazon" | "flipkart" | "croma" | "meesho" (drives config)
 *   options — { forceFallback: bool } for testing
 *
 * Response: { html, source, elapsed }
 *   html   — page HTML string (or null)
 *   source — "puppeteer" | "scraperapi" | null
 */
app.post("/scrape", async (req, res) => {
  const { url, site, options = {} } = req.body;

  if (!url) {
    return res.status(400).json({ error: "url is required" });
  }

  const cfg       = getSiteConfig(site);
  const siteHint  = (site || "unknown").charAt(0).toUpperCase() + (site || "").slice(1);
  const t0        = Date.now();

  // ── Step 1: Playwright (unless forceFallback=true for testing) ──────────────
  let html   = null;
  let source = null;

  if (!options.forceFallback) {
    html = await fetchWithPuppeteer(url, {
      waitUntil:   cfg.waitUntil,
      extraWaitMs: cfg.extraWaitMs,
      scroll:      cfg.scroll,
      siteHint,
    });

    if (html && htmlHasPrices(html)) {
      source = "puppeteer";
    } else {
      if (html) {
        console.warn(`[${siteHint}] Playwright returned HTML but no prices detected — triggering fallback`);
      } else {
        console.warn(`[${siteHint}] Playwright returned no HTML — triggering fallback`);
      }
      html = null; // force fallback path
    }
  }

  // ── Step 2: ScraperAPI fallback ─────────────────────────────────────────────
  if (!html) {
    html = await fetchWithScraperAPI(url, {
      renderJs:  cfg.sapiRenderJs,
      country:   "in",
      siteHint,
    });

    if (html) {
      source = "scraperapi";
    }
  }

  const elapsed = Date.now() - t0;
  console.log(`[${siteHint}] Done in ${elapsed}ms via ${source || "none"}`);

  res.json({ html, source, elapsed });
});

/**
 * POST /scrape-batch
 * Body: { requests: [{ url, site }, ...] }  (max 4)
 *
 * Runs all requests in parallel (limited by browser pool).
 * Response: { results: [{ html, source, elapsed, url }, ...] }
 */
app.post("/scrape-batch", async (req, res) => {
  const { requests = [] } = req.body;

  if (!Array.isArray(requests) || requests.length === 0) {
    return res.status(400).json({ error: "requests array is required" });
  }

  const limited = requests.slice(0, 4); // cap at 4 concurrent

  const results = await Promise.all(
    limited.map(async ({ url, site, options = {} }) => {
      if (!url) return { url, html: null, source: null, error: "url missing" };

      const cfg      = getSiteConfig(site);
      const siteHint = (site || "?").charAt(0).toUpperCase() + (site || "").slice(1);
      const t0       = Date.now();

      let html   = null;
      let source = null;

      if (!options.forceFallback) {
        html = await fetchWithPuppeteer(url, { ...cfg, siteHint });
        if (html && htmlHasPrices(html)) {
          source = "puppeteer";
        } else {
          html = null;
        }
      }

      if (!html) {
        html = await fetchWithScraperAPI(url, {
          renderJs: cfg.sapiRenderJs,
          country:  "in",
          siteHint,
        });
        if (html) source = "scraperapi";
      }

      return { url, html, source, elapsed: Date.now() - t0 };
    })
  );

  res.json({ results });
});

/**
 * POST /shutdown
 * Gracefully close the Puppeteer browser. Useful in dev.
 */
app.post("/shutdown", async (req, res) => {
  await shutdown();
  res.json({ ok: true });
});

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, async () => {
  console.log(`\n🚀 SmartPrice Scraper Service running on http://localhost:${PORT}`);
  console.log(`   ScraperAPI fallback: ${scraperApiEnabled() ? "✅ configured" : "⚠️  not configured (set SCRAPERAPI_KEY env var)"}`);

  // Warm up the browser immediately so first scrape isn't slow
  try {
    await getBrowser();
    console.log("   Puppeteer: ✅ browser ready\n");
  } catch (err) {
    console.error("   Puppeteer: ❌ failed to start browser:", err.message);
  }
});

// Graceful shutdown on Ctrl+C
process.on("SIGINT", async () => {
  console.log("\n[Server] Shutting down...");
  await shutdown();
  process.exit(0);
});

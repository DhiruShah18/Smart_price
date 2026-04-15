/**
 * scrapers/scraperapi.js
 *
 * ScraperAPI fallback — used when Playwright returns no HTML or HTML
 * with no detectable prices (CAPTCHA, block page, broken selectors).
 *
 * ScraperAPI handles proxy rotation, CAPTCHA solving, and JS rendering
 * on their end. Set your key in the SCRAPERAPI_KEY env var or in .env.
 */

const axios = require("axios");

const SCRAPERAPI_KEY = process.env.SCRAPERAPI_KEY || "YOUR_SCRAPERAPI_KEY_HERE";
const SCRAPERAPI_ENABLED = SCRAPERAPI_KEY !== "YOUR_SCRAPERAPI_KEY_HERE";
const SCRAPERAPI_BASE = "http://api.scraperapi.com/";

/**
 * Fetch a URL via ScraperAPI.
 *
 * @param {string} url
 * @param {object} opts
 * @param {boolean} opts.renderJs  - Ask ScraperAPI to render JS (costs 5 credits vs 1)
 * @param {string}  opts.country   - Two-letter country code (default: 'in')
 * @param {string}  opts.siteHint  - Used in log labels only
 * @returns {Promise<string|null>}
 */
async function fetchWithScraperAPI(url, opts = {}) {
  if (!SCRAPERAPI_ENABLED) {
    console.warn("[ScraperAPI] No API key set — skipping fallback");
    return null;
  }

  const { renderJs = false, country = "in", siteHint = "ScraperAPI" } = opts;

  const params = {
    api_key: SCRAPERAPI_KEY,
    url,
    country_code: country,
  };
  if (renderJs) params.render = "true";

  console.log(`[${siteHint}] ScraperAPI fallback → ${url.substring(0, 70)}`);

  try {
    const resp = await axios.get(SCRAPERAPI_BASE, {
      params,
      timeout: 60_000,
      responseType: "text",
      // ScraperAPI returns the actual HTTP status of the target page
      validateStatus: (s) => s < 500,
    });

    if (resp.status === 200 && resp.data && resp.data.length > 500) {
      console.log(
        `[${siteHint}] ScraperAPI ✓ ${resp.data.length.toLocaleString()} chars`
      );
      return resp.data;
    }

    if (resp.status === 403) {
      console.error("[ScraperAPI] 403 — invalid key or quota exceeded");
    } else if (resp.status === 429) {
      console.error("[ScraperAPI] 429 — concurrent request limit hit");
    } else {
      console.warn(`[ScraperAPI] HTTP ${resp.status} for ${url.substring(0, 60)}`);
    }
  } catch (err) {
    console.error(`[ScraperAPI] Error: ${err.message}`);
  }

  return null;
}

/**
 * Is ScraperAPI configured?
 * Exposed so the /health endpoint can report it.
 */
function isEnabled() {
  return SCRAPERAPI_ENABLED;
}

module.exports = { fetchWithScraperAPI, isEnabled };

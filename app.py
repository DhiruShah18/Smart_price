"""
SmartPrice — Flask Application Entry Point
Delegates all HTML fetching to the Node.js scraper service on port 3001.
"""

import asyncio
import time
import atexit
import aiohttp
from flask import Flask, render_template, request, jsonify
from flask_cors import CORS

from scrapers.dispatcher import ProductDispatcher
from scrapers.link_parser import parse_product_link
from scrapers.base import SCRAPER_SERVICE_URL
from cache.price_cache import PriceCache

app        = Flask(__name__)
CORS(app)
cache      = PriceCache(ttl_minutes=15)
dispatcher = ProductDispatcher()


# ── Startup check ─────────────────────────────────────────────────────────────

async def _check_scraper_service():
    """Verify the Node.js scraper service is reachable."""
    try:
        async with aiohttp.ClientSession() as s:
            async with s.get(
                f"{SCRAPER_SERVICE_URL}/health",
                timeout=aiohttp.ClientTimeout(total=5),
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    print(f"[App] Scraper service: ✅ {data.get('browser')} | ScraperAPI: {data.get('scraperapi')}")
                    return True
    except Exception:
        pass
    print(f"[App] ⚠️  Scraper service not reachable at {SCRAPER_SERVICE_URL}")
    print( "[App]    Start it with: cd scraper-service && npm start")
    return False

_service_checked = False

@app.before_request
def ensure_service():
    global _service_checked
    if not _service_checked:
        asyncio.run(_check_scraper_service())
        _service_checked = True

@atexit.register
def on_exit():
    asyncio.run(dispatcher.close())


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/status")
def status():
    async def _get():
        try:
            async with aiohttp.ClientSession() as s:
                async with s.get(f"{SCRAPER_SERVICE_URL}/health", timeout=aiohttp.ClientTimeout(total=4)) as r:
                    return await r.json()
        except Exception as e:
            return {"error": str(e)}
    node_status = asyncio.run(_get())
    return jsonify({"flask": "ok", "scraper_service": node_status})


@app.route("/api/search", methods=["POST"])
def search_by_keyword():
    data  = request.get_json(silent=True) or {}
    query = (data.get("query") or "").strip()
    if not query:
        return jsonify({"error": "Query is required"}), 400

    cache_key = f"search:{query.lower()}"
    cached = cache.get(cache_key)
    if cached:
        return jsonify({**cached, "cached": True})

    start   = time.time()
    results = asyncio.run(dispatcher.search_all(query))
    elapsed = round(time.time() - start, 2)

    response = _build_response(results, elapsed, query=query)
    cache.set(cache_key, response)
    return jsonify(response)


@app.route("/api/compare-link", methods=["POST"])
def compare_by_link():
    data = request.get_json(silent=True) or {}
    url  = (data.get("url") or "").strip()
    if not url:
        return jsonify({"error": "URL is required"}), 400

    parsed = parse_product_link(url)
    if not parsed:
        return jsonify({"error": "Unsupported URL. Paste a link from Amazon, Flipkart, Meesho, or Croma."}), 422

    cache_key = f"link:{url}"
    cached = cache.get(cache_key)
    if cached:
        return jsonify({**cached, "cached": True})

    start         = time.time()
    source_result = asyncio.run(dispatcher.scrape_product_page(url, parsed["site"]))
    search_query  = source_result.get("search_title") or parsed.get("query_hint", "")
    all_results   = asyncio.run(dispatcher.search_all(search_query))

    if source_result.get("title") and source_result.get("price", 0) > 0:
        all_results = [r for r in all_results if r["site"].lower() != parsed["site"].lower()]
        all_results.insert(0, source_result)

    elapsed  = round(time.time() - start, 2)
    response = _build_response(
        all_results, elapsed,
        query=search_query,
        source_url=url,
        source_site=parsed["site"],
    )
    cache.set(cache_key, response)
    return jsonify(response)


@app.route("/api/debug-scrape", methods=["POST"])
def debug_scrape():
    data  = request.get_json(silent=True) or {}
    site  = data.get("site", "amazon").lower()
    query = data.get("query", "samsung galaxy").strip()

    if not query:
        return jsonify({"error": "Query required"}), 400

    site_name = site.capitalize()
    scraper   = dispatcher.scrapers.get(site_name)
    if not scraper:
        return jsonify({"error": f"Unknown site: {site}", "available": list(dispatcher.scrapers.keys())}), 404

    scraper.debug = True
    try:
        results = asyncio.run(scraper.search(query))
        return jsonify({
            "site":                 site,
            "query":                query,
            "total_results":        len(results),
            "results_with_prices":  sum(1 for r in results if r.get("price", 0) > 0),
            "first_5":              results[:5],
        })
    except Exception as e:
        return jsonify({"error": str(e), "type": type(e).__name__}), 500


# ── Helpers ───────────────────────────────────────────────────────────────────

def _build_response(results, elapsed, **meta):
    if not results:
        return {"results": [], "elapsed": elapsed, "savings": 0, **meta}

    valid     = [r for r in results if r.get("price", 0) > 0] or results
    prices    = [r["price"] for r in valid if r.get("price", 0) > 0]
    min_price = min(prices) if prices else 0
    max_price = max(prices) if prices else 0

    shared_image = next((r.get("image") for r in valid if r.get("image")), "")
    enriched = []
    for r in valid:
        p = r.get("price", 0)
        enriched.append({
            **r,
            "image":          r.get("image") or shared_image or "",
            "is_best":        p == min_price and p > 0,
            "discount_pct":   _calc_discount(p, r.get("original_price", 0)),
            "savings_vs_max": max_price - p if p > 0 else 0,
        })

    enriched.sort(key=lambda x: x.get("price") or 999_999)

    return {
        "results":      enriched,
        "elapsed":      elapsed,
        "savings":      max_price - min_price,
        "best_store":   enriched[0]["site"] if enriched and enriched[0].get("price", 0) > 0 else "",
        "stores_count": len(enriched),
        "min_price":    min_price,
        "max_price":    max_price,
        **meta,
    }


def _calc_discount(price, original):
    if original and original > price > 0:
        return round(((original - price) / original) * 100)
    return 0


if __name__ == "__main__":
    app.run(debug=False, port=5000)

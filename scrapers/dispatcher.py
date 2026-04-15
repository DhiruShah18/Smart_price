"""
scrapers/dispatcher.py — Parallel scraping, delegates HTML fetching to Node service.
"""

import asyncio
import aiohttp
from .amazon   import AmazonScraper
from .flipkart import FlipkartScraper
from .meesho   import MeeshoScraper
from .croma    import CromaScraper

SCRAPERS = [AmazonScraper(), FlipkartScraper(), MeeshoScraper(), CromaScraper()]

SITE_SCRAPER_MAP = {
    "Amazon":   AmazonScraper(),
    "Flipkart": FlipkartScraper(),
    "Meesho":   MeeshoScraper(),
    "Croma":    CromaScraper(),
}

# One shared aiohttp session for all calls to the Node scraper service
_SESSION: aiohttp.ClientSession | None = None

def _get_session() -> aiohttp.ClientSession:
    global _SESSION
    if _SESSION is None or _SESSION.closed:
        _SESSION = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=90))
    return _SESSION


class ProductDispatcher:
    @property
    def scrapers(self):
        return SITE_SCRAPER_MAP

    async def search_all(self, query: str, exclude_site: str = None) -> list[dict]:
        scrapers = [s for s in SCRAPERS if s.site_name != exclude_site]
        session  = _get_session()
        tasks    = [self._safe_search(s, query, session) for s in scrapers]
        nested   = await asyncio.gather(*tasks)
        return [r for results in nested for r in results]

    async def _safe_search(self, scraper, query: str, session) -> list[dict]:
        try:
            return await scraper.search(query, session)
        except Exception as e:
            print(f"[{scraper.site_name}] search error: {e}")
            return scraper._mock_search(query)

    async def scrape_product_page(self, url: str, site: str) -> dict:
        scraper = SITE_SCRAPER_MAP.get(site)
        if not scraper:
            return {}
        session = _get_session()
        try:
            return await scraper.scrape_product(url, session)
        except Exception as e:
            print(f"[{site}] scrape_product error: {e}")
            return {}

    async def close(self):
        global _SESSION
        if _SESSION and not _SESSION.closed:
            await _SESSION.close()

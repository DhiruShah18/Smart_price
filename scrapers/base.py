"""
scrapers/base.py — Fetches HTML from the Node.js scraper service.

fetch_html() POSTs to http://localhost:3001/scrape, which handles
Playwright stealth + ScraperAPI fallback internally.
All BeautifulSoup parsing logic in the subclasses is unchanged.
"""

import re
import aiohttp
import asyncio
from abc import ABC, abstractmethod

SCRAPER_SERVICE_URL = "http://localhost:3001"
_SERVICE_TIMEOUT = aiohttp.ClientTimeout(total=90)  # Playwright + ScraperAPI can be slow


class BaseScraper(ABC):
    site_name: str = ""
    base_url:  str = ""
    debug:     bool = False

    async def fetch_html(self, url: str, session: aiohttp.ClientSession = None, **__) -> str | None:
        """
        Delegate fetching to the Node.js scraper service.
        Returns page HTML or None. Accepts but ignores extra kwargs for compat.
        """
        own_session = session is None
        if own_session:
            session = aiohttp.ClientSession(timeout=_SERVICE_TIMEOUT)

        try:
            payload = {"url": url, "site": self.site_name.lower()}
            async with session.post(
                f"{SCRAPER_SERVICE_URL}/scrape",
                json=payload,
                timeout=_SERVICE_TIMEOUT,
            ) as resp:
                if resp.status != 200:
                    print(f"[{self.site_name}] Scraper service returned HTTP {resp.status}")
                    return None

                data   = await resp.json()
                html   = data.get("html")
                source = data.get("source", "unknown")
                elapsed= data.get("elapsed", 0)

                if html:
                    if self.debug:
                        print(f"[{self.site_name}] HTML received via {source} in {elapsed}ms ({len(html):,} chars)")
                    return html
                else:
                    print(f"[{self.site_name}] No HTML from scraper service (source={source})")
                    return None

        except asyncio.TimeoutError:
            print(f"[{self.site_name}] Scraper service timeout")
            return None
        except aiohttp.ClientConnectorError:
            print(f"[{self.site_name}] Cannot reach scraper service at {SCRAPER_SERVICE_URL} — is it running?")
            return None
        except Exception as e:
            print(f"[{self.site_name}] fetch_html error: {type(e).__name__}: {e}")
            return None
        finally:
            if own_session:
                await session.close()

    # ── Price helpers ─────────────────────────────────────────────────────────

    def parse_price(self, raw: str) -> float:
        if not raw:
            return 0.0
        raw_str = str(raw).strip()
        cleaned = re.sub(r"[₹\u20b9$£€,\s]", "", raw_str)
        match   = re.search(r"(\d+(?:\.\d{1,2})?)", cleaned)
        if match:
            try:
                price = float(match.group(1))
                if 0 < price < 100_000_000:
                    if self.debug:
                        print(f"[{self.site_name}] Parsed ₹{price} from '{raw_str}'")
                    return price
            except ValueError:
                pass
        if self.debug:
            print(f"[{self.site_name}] ⚠️  Could not parse price: '{raw_str[:80]}'")
        return 0.0

    def _get_valid_text(self, element) -> str | None:
        if not element:
            return None
        text = (
            element.get_text(strip=True)
            if hasattr(element, "get_text")
            else str(element).strip()
        )
        return text or None

    # ── Abstract ──────────────────────────────────────────────────────────────

    @abstractmethod
    async def search(self, query: str, session=None) -> list[dict]: ...

    @abstractmethod
    async def scrape_product(self, url: str, session=None) -> dict: ...

    # ── Result builder ────────────────────────────────────────────────────────

    def _result(self, **kwargs) -> dict:
        return {
            "site":           self.site_name,
            "title":          kwargs.get("title", ""),
            "price":          kwargs.get("price", 0),
            "original_price": kwargs.get("original_price", 0),
            "rating":         kwargs.get("rating", 0),
            "reviews":        kwargs.get("reviews", ""),
            "link":           kwargs.get("link", ""),
            "delivery":       kwargs.get("delivery", ""),
            "delivery_date":  kwargs.get("delivery_date", ""),
            "image":          kwargs.get("image", ""),
            "search_title":   kwargs.get("search_title", kwargs.get("title", "")),
            "in_stock":       kwargs.get("in_stock", True),
            "is_mock":        kwargs.get("is_mock", False),
        }

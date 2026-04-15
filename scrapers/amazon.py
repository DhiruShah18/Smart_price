"""
scrapers/amazon.py (FIXED) — Updated 2025 selectors + better error handling
"""
import re
import aiohttp
from bs4 import BeautifulSoup
from .base import BaseScraper


class AmazonScraper(BaseScraper):
    # Amazon renders prices via JS
    _pw_wait_for      = "networkidle"
    _pw_extra_wait_ms = 500
    _pw_scroll        = True

    site_name = "Amazon"
    base_url = "https://www.amazon.in"


    async def search(self, query: str, session: aiohttp.ClientSession) -> list[dict]:
        """Search for products on Amazon.in"""
        url = f"{self.base_url}/s?k={query.replace(' ', '+')}&i=electronics&ref=nb_sb_noss"
        
        if self.debug:
            print(f"[{self.site_name}] Searching: {url}")
        
        html = await self.fetch_html(url, session)
        if not html:
            return self._mock_search(query)

        soup = BeautifulSoup(html, "lxml")
        results = []

        for item in soup.select("[data-component-type='s-search-result']")[:5]:
            try:
                # TITLE
                title_el = item.select_one("h2 a span")
                if not title_el:
                    continue
                
                title = self._get_valid_text(title_el)
                if not title:
                    if self.debug:
                        print(f"[{self.site_name}] Skipped: No valid title")
                    continue

                # PRICE
                price = self._extract_price_from_item(item)
                if price <= 0:
                    if self.debug:
                        print(f"[{self.site_name}] Skipped: No valid price for '{title[:50]}'")
                    continue

                # ORIGINAL PRICE
                orig = self._extract_original_price(item)
                if orig <= 0:
                    orig = price

                # RATING
                rating_el = item.select_one(".a-icon-alt")
                rating_text = self._get_valid_text(rating_el) or ""
                rating_match = re.search(r"[\d.]+", rating_text)
                rating = float(rating_match.group()) if rating_match else 0

                # REVIEWS
                review_el = item.select_one(".a-size-base.s-underline-text")
                reviews = self._get_valid_text(review_el) or ""

                # LINK
                link_el = item.select_one("h2 a")
                href = self.base_url + link_el["href"] if link_el and "href" in link_el.attrs else self.base_url
                href = re.sub(r'/ref=[^?]*', '', href)

                # IMAGE
                img_el = item.select_one("img.s-image")
                image = img_el.get("src", "") if img_el else ""

                results.append(self._result(
                    title=title,
                    price=price,
                    original_price=orig,
                    rating=rating,
                    reviews=reviews,
                    link=href,
                    image=image,
                    delivery="Free",
                    delivery_date="Tomorrow",
                ))

                if self.debug:
                    print(f"[{self.site_name}] ✓ Found: {title[:50]} @ ₹{price}")

            except Exception as e:
                if self.debug:
                    print(f"[{self.site_name}] Error parsing item: {e}")
                continue

        if self.debug:
            print(f"[{self.site_name}] Found {len(results)} results")
        
        return results if results else self._mock_search(query)

    def _extract_price_from_item(self, item) -> float:
        """Extract price from search result item with multiple strategies."""
        # Strategy 1: Whole + Fraction
        price_whole = item.select_one(".a-price-whole")
        price_frac = item.select_one(".a-price-fraction")
        
        if price_whole and self._get_valid_text(price_whole):
            try:
                whole = self._get_valid_text(price_whole).replace(",", "").replace(".", "")
                frac = self._get_valid_text(price_frac) if price_frac else "00"
                frac = frac.replace(",", "").replace(".", "")
                
                if whole and whole.isdigit():
                    price_str = f"{whole}.{frac}"
                    price = float(price_str)
                    if 0 < price < 100000000:
                        return price
            except (ValueError, AttributeError):
                pass

        # Strategy 2: Offscreen (Hidden but accurate price)
        price_el = item.select_one(".a-price .a-offscreen")
        if price_el:
            text = self._get_valid_text(price_el)
            if text:
                price = self.parse_price(text)
                if price > 0:
                    return price

        # Strategy 3: Alternative offscreen selector
        price_el = item.select_one(".a-price-whole, .a-price")
        if price_el:
            text = self._get_valid_text(price_el)
            if text:
                price = self.parse_price(text)
                if price > 0:
                    return price

        return 0.0

    def _extract_original_price(self, item) -> float:
        """Extract original/MRP price if available."""
        orig_el = item.select_one(".a-price.a-text-price .a-offscreen")
        if orig_el:
            text = self._get_valid_text(orig_el)
            if text:
                return self.parse_price(text)
        return 0.0

    async def scrape_product(self, url: str, session: aiohttp.ClientSession) -> dict:
        """Scrape product details from Amazon product page"""
        html = await self.fetch_html(url, session)
        if not html:
            return self._mock_product(url)

        soup = BeautifulSoup(html, "lxml")

        title_el = soup.select_one("#productTitle")
        title = self._get_valid_text(title_el) or ""

        price = self._extract_product_page_price(soup)

        orig_el = soup.select_one(".a-text-price .a-offscreen")
        orig = self.parse_price(self._get_valid_text(orig_el)) if orig_el else price

        rating_el = soup.select_one("#acrPopover .a-size-base.a-color-base")
        rating = float(self._get_valid_text(rating_el) or 0) if rating_el else 0

        review_el = soup.select_one("#acrCustomerReviewText")
        reviews = self._get_valid_text(review_el) or ""

        img_el = soup.select_one("#landingImage, #imgBlkFront")
        image = ""
        if img_el:
            image = img_el.get("data-old-hires") or img_el.get("src", "")

        delivery_el = soup.select_one("#deliveryBlockMessage .a-color-base, #mir-layout-DELIVERY_BLOCK")
        delivery = self._get_valid_text(delivery_el)[:30] if delivery_el else "Tomorrow"

        return self._result(
            title=title,
            price=price,
            original_price=orig,
            rating=rating,
            reviews=reviews,
            link=url,
            image=image,
            delivery="Free",
            delivery_date=delivery,
            search_title=self._distill_title(title),
        )

    def _extract_product_page_price(self, soup) -> float:
        """Extract price from product page with multiple fallbacks."""
        selectors = [
            ".priceToPay .a-offscreen",
            ".a-price.priceToPay .a-offscreen",
            "#priceblock_ourprice",
            "#priceblock_dealprice",
            ".a-price .a-offscreen",
            "span.a-price-whole",
        ]
        
        for selector in selectors:
            el = soup.select_one(selector)
            if el:
                text = self._get_valid_text(el)
                if text:
                    price = self.parse_price(text)
                    if price > 0:
                        return price
        
        return 0.0

    def _distill_title(self, full_title: str) -> str:
        """Extract first 7 words from title."""
        words = full_title.split()[:7]
        return " ".join(words)

    def _mock_search(self, query: str) -> list[dict]:
        return [self._result(
            title=f"{query} — Amazon.in",
            price=0, original_price=0,
            rating=4.5, reviews="",
            link=f"https://www.amazon.in/s?k={query.replace(' ', '+')}",
            delivery="Free", delivery_date="Tomorrow",
            is_mock=True,
        )]

    def _mock_product(self, url: str) -> dict:
        return self._result(
            title="", price=0, original_price=0,
            link=url, is_mock=True,
            search_title="",
        )

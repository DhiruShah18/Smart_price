// ────────────────────────────────────────────────────────
// BACKGROUND SERVICE WORKER
// Handles all scraping and data fetching
// ────────────────────────────────────────────────────────

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'searchProducts') {
    handleSearch(request.query, sendResponse);
  } else if (request.action === 'compareLink') {
    handleLinkCompare(request.url, sendResponse);
  }
  
  // Keep the message channel open for async response
  return true;
});

// ────────────────────────────────────────────────────────
// SEARCH
// ────────────────────────────────────────────────────────

async function handleSearch(query, sendResponse) {
  try {
    // Try Flask backend first (has all the fixes!)
    const backendUrl = 'http://localhost:5000/api/search';
    console.log('Attempting to connect to Flask backend:', backendUrl);
    
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      timeout: 30000
    });
    
    if (!response.ok) {
      throw new Error(`Backend error: HTTP ${response.status}`);
    }
    
    const data = await response.json();
    const results = data.results || [];
    
    if (results.length === 0) {
      sendResponse({ error: 'No products found. Try a different search.' });
      return;
    }
    
    const stats = {
      stores: data.stores_count || 0,
      savings: data.savings || 0
    };
    
    // Mark best price
    if (results.length > 0) {
      results[0].is_best = true;
    }
    
    sendResponse({ results, stats });
    
  } catch (backendError) {
    console.warn('Backend connection failed:', backendError);
    console.log('Falling back to client-side scraping...');
    
    try {
      // Fallback to client-side scraping if backend isn't available
      const results = await searchAllSites(query);
      const stats = buildStats(results);
      
      if (results.length > 0) {
        results[0].is_best = true;
      }
      
      sendResponse({ results, stats });
    } catch (fallbackError) {
      console.error('Both backend and fallback failed:', fallbackError);
      sendResponse({ error: 'Failed to search products. Ensure Flask backend is running: python app.py' });
    }
  }
}

async function searchAllSites(query) {
  const scrapers = [
    { name: 'Amazon', fn: searchAmazon },
    { name: 'Flipkart', fn: searchFlipkart },
    { name: 'Meesho', fn: searchMeesho },
    { name: 'Croma', fn: searchCroma }
  ];
  
  const promises = scrapers.map(s => 
    s.fn(query)
      .then(results => results.map(r => ({ ...r, site: s.name })))
      .catch(err => {
        console.warn(`${s.name} search failed:`, err);
        return [];
      })
  );
  
  const allResults = await Promise.all(promises);
  const flat = allResults.flat();
  
  // Filter and sort by price
  return flat
    .filter(r => r.price > 0)
    .sort((a, b) => a.price - b.price);
}

// ────────────────────────────────────────────────────────
// SCRAPERS
// ────────────────────────────────────────────────────────

async function searchAmazon(query) {
  const url = `https://www.amazon.in/s?k=${encodeURIComponent(query)}&i=electronics&ref=nb_sb_noss`;
  
  try {
    const html = await fetchHTML(url);
    if (!html) return [];
    
    // Parse HTML with regex (simple fallback when DOM parsing fails)
    const results = [];
    
    // Find product containers
    const cardPattern = /data-component-type="s-search-result".*?(?=data-component-type|$)/gs;
    const cards = html.match(cardPattern) || [];
    
    for (let i = 0; i < Math.min(cards.length, 5); i++) {
      const card = cards[i];
      
      // Extract title
      const titleMatch = card.match(/<h2.*?<span>(.*?)<\/span>/);
      const title = titleMatch ? htmlDecode(titleMatch[1]) : '';
      
      // Extract price
      const priceMatch = card.match(/class="a-offscreen">(₹[^<]+)/);
      const priceText = priceMatch ? priceMatch[1] : '';
      const price = parsePrice(priceText);
      
      // Extract image
      const imgMatch = card.match(/<img[^>]*src="([^"]+)"[^>]*class="s-image"/);
      const image = imgMatch ? imgMatch[1] : '';
      
      // Extract link
      const linkMatch = card.match(/<a[^>]*href="([^"]*\/dp\/[^"]*)"[^>]*class="_1fQZEK/);
      const link = linkMatch ? 'https://www.amazon.in' + linkMatch[1] : `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
      
      if (title && price > 0) {
        results.push({
          title: title.substring(0, 70),
          price,
          rating: 4.5,
          image,
          link,
          delivery: 'Free',
          delivery_date: 'Tomorrow'
        });
      }
    }
    
    return results.length > 0 ? results : mockResult(query, 'Amazon');
  } catch (error) {
    console.error('Amazon search error:', error);
    return mockResult(query, 'Amazon');
  }
}

async function searchFlipkart(query) {
  const url = `https://www.flipkart.com/search?q=${encodeURIComponent(query)}&otracker=search`;
  
  try {
    const html = await fetchHTML(url);
    if (!html) return [];
    
    const results = [];
    
    // Flipkart search pattern (simplified)
    const cardPattern = /data-id="[^"]*".*?(?=data-id=|$)/gs;
    const cards = html.match(cardPattern) || [];
    
    for (let i = 0; i < Math.min(cards.length, 5); i++) {
      const card = cards[i];
      
      // Extract title (looking for product name)
      const titleMatch = card.match(/<a[^>]*href="[^"]*"[^>]*>([^<]*)<\/a>/);
      const title = titleMatch ? htmlDecode(titleMatch[1]).trim() : '';
      
      // Extract price (Flipkart uses ₹ symbol)
      const priceMatch = card.match(/₹\s*([0-9,]+)/);
      const price = priceMatch ? parsePrice('₹' + priceMatch[1]) : 0;
      
      // Extract image
      const imgMatch = card.match(/<img[^>]*src="([^"]+)"/);
      const image = imgMatch ? imgMatch[1] : '';
      
      if (title && price > 0) {
        results.push({
          title: title.substring(0, 70),
          price,
          rating: 4.4,
          image,
          link: `https://www.flipkart.com/search?q=${encodeURIComponent(query)}`,
          delivery: 'Free',
          delivery_date: 'In 2 days'
        });
      }
    }
    
    return results.length > 0 ? results : mockResult(query, 'Flipkart');
  } catch (error) {
    console.error('Flipkart search error:', error);
    return mockResult(query, 'Flipkart');
  }
}

async function searchMeesho(query) {
  try {
    // Meesho has a JSON API - no scraping needed
    const response = await fetch(
      `https://www.meesho.com/api/v1/products/search?q=${encodeURIComponent(query)}&num_results=5`,
      {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0'
        }
      }
    );
    
    if (!response.ok) throw new Error('API error');
    
    const data = await response.json();
    const items = data.products || data.data?.products || [];
    
    const results = items.map(item => ({
      title: item.name || '',
      price: item.min_price || item.price || 0,
      rating: item.rating || 4.0,
      image: item.cover_image?.url || item.image_url || '',
      link: `https://www.meesho.com/${item.slug || ''}/p/${item.product_id || ''}`,
      delivery: '₹49',
      delivery_date: 'In 4–5 days'
    })).filter(r => r.price > 0);
    
    return results.length > 0 ? results : mockResult(query, 'Meesho');
  } catch (error) {
    console.error('Meesho search error:', error);
    return mockResult(query, 'Meesho');
  }
}

async function searchCroma(query) {
  const url = `https://www.croma.com/searchresults?q=${encodeURIComponent(query)}&prefn1=inStockFlag&prefv1=true`;
  
  try {
    const html = await fetchHTML(url);
    if (!html) return [];
    
    const results = [];
    
    // Croma product pattern
    const cardPattern = /class="product-item".*?(?=class="product-item"|$)/gs;
    const cards = html.match(cardPattern) || [];
    
    for (let i = 0; i < Math.min(cards.length, 5); i++) {
      const card = cards[i];
      
      // Extract title
      const titleMatch = card.match(/<h[34][^>]*>([^<]+)<\/h[34]>/);
      const title = titleMatch ? htmlDecode(titleMatch[1]) : '';
      
      // Extract price
      const priceMatch = card.match(/class="amount">₹\s*([0-9,]+)/);
      const price = priceMatch ? parsePrice('₹' + priceMatch[1]) : 0;
      
      // Extract image
      const imgMatch = card.match(/<img[^>]*src="([^"]+)"/);
      const image = imgMatch ? imgMatch[1] : '';
      
      if (title && price > 0) {
        results.push({
          title: title.substring(0, 70),
          price,
          rating: 4.2,
          image,
          link: `https://www.croma.com/search/?q=${encodeURIComponent(query)}`,
          delivery: 'Free',
          delivery_date: 'Today'
        });
      }
    }
    
    return results.length > 0 ? results : mockResult(query, 'Croma');
  } catch (error) {
    console.error('Croma search error:', error);
    return mockResult(query, 'Croma');
  }
}

// ────────────────────────────────────────────────────────
// LINK COMPARE
// ────────────────────────────────────────────────────────

async function handleLinkCompare(url, sendResponse) {
  try {
    // Try Flask backend first
    const backendUrl = 'http://localhost:5000/api/compare-link';
    console.log('Comparing link via backend:', backendUrl);
    
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url }),
      timeout: 30000
    });
    
    if (!response.ok) {
      throw new Error(`Backend error: HTTP ${response.status}`);
    }
    
    const data = await response.json();
    const results = data.results || [];
    
    if (results.length === 0) {
      sendResponse({ error: 'Could not find product on this link' });
      return;
    }
    
    const stats = {
      stores: data.stores_count || 0,
      savings: data.savings || 0
    };
    
    // Mark best price
    if (results.length > 0) {
      results[0].is_best = true;
    }
    
    sendResponse({ results, stats });
    
  } catch (backendError) {
    console.warn('Backend connection failed for link compare:', backendError);
    sendResponse({ 
      error: 'Failed to compare link. Ensure Flask backend is running: python app.py' 
    });
  }
}

// ────────────────────────────────────────────────────────
// UTILITIES
// ────────────────────────────────────────────────────────

async function fetchHTML(url) {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 10000
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  } catch (error) {
    console.warn('Fetch error:', error.message);
    return null;
  }
}

function parsePrice(text) {
  if (!text) return 0;
  // Remove non-numeric chars except decimals
  const match = text.match(/\d+(?:,\d+)?(?:\.\d+)?/);
  if (match) {
    return parseInt(match[0].replace(/,/g, ''));
  }
  return 0;
}

function parseProductLink(url) {
  try {
    const urlObj = new URL(url);
    const host = urlObj.hostname.replace('www.', '');
    
    if (host.includes('amazon.in')) {
      return { site: 'Amazon', url };
    } else if (host.includes('flipkart.com')) {
      return { site: 'Flipkart', url };
    } else if (host.includes('meesho.com')) {
      return { site: 'Meesho', url };
    } else if (host.includes('croma.com')) {
      return { site: 'Croma', url };
    }
  } catch (e) {
    return null;
  }
  return null;
}

function buildStats(results) {
  const prices = results.filter(r => r.price > 0).map(r => r.price);
  if (prices.length === 0) return { stores: 0, savings: 0 };
  
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  
  return {
    stores: new Set(results.map(r => r.site)).size,
    savings: max - min
  };
}

function mockResult(query, site) {
  return [{
    title: `${query} on ${site}`,
    price: 0,
    rating: 4.0,
    image: '',
    link: getSiteSearchLink(site, query),
    delivery: 'Check store',
    delivery_date: '',
    is_mock: true
  }];
}

function getSiteSearchLink(site, query) {
  const q = encodeURIComponent(query);
  switch (site) {
    case 'Amazon':
      return `https://www.amazon.in/s?k=${q}`;
    case 'Flipkart':
      return `https://www.flipkart.com/search?q=${q}`;
    case 'Meesho':
      return `https://www.meesho.com/search?q=${q}`;
    case 'Croma':
      return `https://www.croma.com/search/?q=${q}`;
    default:
      return '#';
  }
}

function htmlDecode(html) {
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value;
}

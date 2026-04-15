// ────────────────────────────────────────────────────────
// LINK PARSER (client-side)
// Mirrors the logic in scrapers/link_parser.py so the
// extension can detect supported URLs without hitting the backend.
// ────────────────────────────────────────────────────────

function parseProductLink(url) {
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '');

  if (host === 'amazon.in' || host.endsWith('.amazon.in') || host === 'amzn.in') {
    return _extractAmazon(parsed);
  }
  if (host === 'flipkart.com' || host === 'dl.flipkart.com') {
    return _extractFlipkart(parsed);
  }
  if (host === 'meesho.com') {
    return _extractMeesho(parsed);
  }
  if (host === 'croma.com') {
    return _extractCroma(parsed);
  }

  return null; // unsupported domain
}

function _extractAmazon(parsed) {
  const match = parsed.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/);
  const productId = match ? match[1] : null;
  const slug = parsed.pathname.split('/dp/')[0].replace(/^\//, '');
  const queryHint = slug.replace(/-/g, ' ').trim();
  return { site: 'Amazon', productId, queryHint, url: parsed.href };
}

function _extractFlipkart(parsed) {
  const params = new URLSearchParams(parsed.search);
  const pid = params.get('pid') || null;
  const slug = parsed.pathname.replace(/^\//, '').split('/')[0];
  const queryHint = slug.replace(/-/g, ' ');
  return { site: 'Flipkart', productId: pid, queryHint, url: parsed.href };
}

function _extractMeesho(parsed) {
  const parts = parsed.pathname.replace(/^\//, '').split('/').filter(Boolean);
  const slug = parts[0] || '';
  const productId = parts[2] || null;
  const queryHint = slug.replace(/-/g, ' ');
  return { site: 'Meesho', productId, queryHint, url: parsed.href };
}

function _extractCroma(parsed) {
  const parts = parsed.pathname.replace(/^\//, '').split('/').filter(Boolean);
  const last = parts[parts.length - 1] || '';
  const productId = /^\d+$/.test(last) ? last : null;
  const slug = parts.length >= 2 ? parts[parts.length - 2] : '';
  const queryHint = slug.replace(/-/g, ' ');
  return { site: 'Croma', productId, queryHint, url: parsed.href };
}

function isSupportedUrl(url) {
  return parseProductLink(url) !== null;
}

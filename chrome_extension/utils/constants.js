// ────────────────────────────────────────────────────────
// CONSTANTS
// Shared configuration for the SmartPrice extension
// ────────────────────────────────────────────────────────

const BACKEND_URL = 'http://localhost:5000';

const SITES = {
  AMAZON:   'Amazon',
  FLIPKART: 'Flipkart',
  MEESHO:   'Meesho',
  CROMA:    'Croma',
};

const SITE_SEARCH_URLS = {
  Amazon:   q => `https://www.amazon.in/s?k=${encodeURIComponent(q)}`,
  Flipkart: q => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
  Meesho:   q => `https://www.meesho.com/search?q=${encodeURIComponent(q)}`,
  Croma:    q => `https://www.croma.com/search/?q=${encodeURIComponent(q)}`,
};

const SUPPORTED_DOMAINS = [
  'amazon.in',
  'amzn.in',
  'flipkart.com',
  'meesho.com',
  'croma.com',
];

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_SAVED_PRODUCTS = 50;
const REQUEST_TIMEOUT_MS = 30000;

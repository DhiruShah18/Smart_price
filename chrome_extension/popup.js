// ────────────────────────────────────────────────────────
// UI STATE
// ────────────────────────────────────────────────────────

let currentTab = 'search';
let currentResults = [];
let savedProducts = [];

// ────────────────────────────────────────────────────────
// TAB SWITCHING
// ────────────────────────────────────────────────────────

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    switchTab(btn.dataset.tab);
  });
});

function switchTab(tabName) {
  currentTab = tabName;
  
  // Update button states
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabName);
  });
  
  // Update content visibility
  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('active', c.id === `tab-${tabName}`);
  });
  
  // Load saved products when switching to saved tab
  if (tabName === 'saved') {
    loadSavedProducts();
  }
}

// ────────────────────────────────────────────────────────
// SEARCH
// ────────────────────────────────────────────────────────

document.getElementById('searchBtn').addEventListener('click', () => {
  const query = document.getElementById('keywordInput').value.trim();
  if (!query) {
    showError('Please enter a product name');
    return;
  }
  doSearch(query);
});

document.getElementById('keywordInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    const query = document.getElementById('keywordInput').value.trim();
    if (query) doSearch(query);
  }
});

function doSearch(query) {
  document.getElementById('keywordInput').value = query;
  showLoading();
  
  // Send message to background worker
  chrome.runtime.sendMessage(
    { action: 'searchProducts', query },
    (response) => {
      hideLoading();
      if (!response) {
        showError('Connection lost. Check if background service is running.');
        return;
      }
      if (response.error) {
        showError(response.error);
      } else {
        displayResults(response.results, response.stats);
      }
    }
  );
}

// Quick search from chips
window.doSearch = doSearch;

// ────────────────────────────────────────────────────────
// LINK COMPARE
// ────────────────────────────────────────────────────────

document.getElementById('linkBtn').addEventListener('click', () => {
  const url = document.getElementById('linkInput').value.trim();
  if (!url) {
    showError('Please paste a product link');
    return;
  }
  doLinkCompare(url);
});

function doLinkCompare(url) {
  showLoading();
  
  chrome.runtime.sendMessage(
    { action: 'compareLink', url },
    (response) => {
      hideLoading();
      if (!response) {
        showError('Connection lost.');
        return;
      }
      if (response.error) {
        showError(response.error);
      } else {
        displayResults(response.results, response.stats);
      }
    }
  );
}

// ────────────────────────────────────────────────────────
// DISPLAY RESULTS
// ────────────────────────────────────────────────────────

function displayResults(results, stats) {
  if (!results || results.length === 0) {
    showError('No products found. Try a different search.');
    return;
  }
  
  currentResults = results;
  
  // Show results container
  document.getElementById('resultsContainer').style.display = 'block';
  document.getElementById('resultsGrid').innerHTML = '';
  
  // Show best price banner
  const bestResult = results.find(r => r.price > 0 && r.is_best);
  if (bestResult) {
    document.getElementById('winnerStore').textContent = bestResult.site;
    document.getElementById('winnerPrice').textContent = `₹${formatPrice(bestResult.price)}`;
    document.getElementById('winnerBtn').href = bestResult.link;
  }
  
  // Show stats
  if (stats) {
    document.getElementById('sStores').textContent = stats.stores || results.length;
    document.getElementById('sSavings').textContent = stats.savings ? `₹${formatPrice(stats.savings)}` : '—';
  }
  
  // Show result cards
  results.forEach(result => {
    if (result.price > 0) { // Only show if price available
      const card = createResultCard(result);
      document.getElementById('resultsGrid').appendChild(card);
    }
  });
  
  // Scroll to top
  document.getElementById('resultsContainer').scrollTop = 0;
}

function createResultCard(result) {
  const card = document.createElement('div');
  card.className = 'result-card';
  
  const discount = result.discount ? `${result.discount}% OFF` : '';
  const isBest = result.is_best ? '👑' : '';
  
  const cardHTML = `
    <div class="result-header">
      <div style="flex: 1;">
        <div class="result-store">${isBest} ${result.site}</div>
        <div class="result-title">${result.title || 'Product'}</div>
      </div>
      <button class="heart-btn" onclick="toggleSave(event, '${result.site.replace(/'/g, "\\'")}')">🤍</button>
    </div>
    <div class="result-price">₹${formatPrice(result.price)}</div>
    ${discount ? `<div class="result-discount">${discount}</div>` : ''}
    <div class="result-footer">
      <span class="result-rating">⭐ ${result.rating ? result.rating.toFixed(1) : '—'}</span>
      <a href="${result.link}" target="_blank" class="btn-buy">Buy Now ↗</a>
    </div>
  `;
  
  card.innerHTML = cardHTML;
  return card;
}

function formatPrice(price) {
  if (!price) return '—';
  return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ────────────────────────────────────────────────────────
// SAVED PRODUCTS
// ────────────────────────────────────────────────────────

function toggleSave(event, site) {
  event.preventDefault();
  event.stopPropagation();
  
  const result = currentResults.find(r => r.site === site);
  if (!result) return;
  
  const btn = event.target;
  
  chrome.storage.local.get(['savedProducts'], (data) => {
    let saved = data.savedProducts || [];
    const key = `${result.site}-${result.title}`;
    const exists = saved.some(p => `${p.site}-${p.title}` === key);
    
    if (exists) {
      saved = saved.filter(p => `${p.site}-${p.title}` !== key);
      btn.textContent = '🤍';
    } else {
      saved.push({
        ...result,
        savedAt: Date.now()
      });
      btn.textContent = '❤️';
    }
    
    chrome.storage.local.set({ savedProducts: saved }, () => {
      console.log(`Product ${exists ? 'removed from' : 'added to'} saved`);
    });
  });
}

function loadSavedProducts() {
  chrome.storage.local.get(['savedProducts'], (data) => {
    const saved = data.savedProducts || [];
    const list = document.getElementById('savedList');
    const empty = document.getElementById('savedEmpty');
    
    if (saved.length === 0) {
      empty.style.display = 'block';
      list.innerHTML = '';
      return;
    }
    
    empty.style.display = 'none';
    list.innerHTML = '';
    
    saved.forEach(product => {
      const card = createSavedCard(product);
      list.appendChild(card);
    });
  });
}

function createSavedCard(product) {
  const card = document.createElement('div');
  card.className = 'result-card';
  
  const savedDate = new Date(product.savedAt).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric'
  });
  
  card.innerHTML = `
    <div class="result-header">
      <div style="flex: 1;">
        <div class="result-store">🔖 ${product.site}</div>
        <div class="result-title">${product.title || 'Product'}</div>
      </div>
      <button class="heart-btn" onclick="removeSaved(event, '${product.site.replace(/'/g, "\\'")}', '${product.title.replace(/'/g, "\\'")}')">❤️</button>
    </div>
    <div class="result-price">₹${formatPrice(product.price)}</div>
    <div class="result-footer">
      <span class="result-rating text-muted">Saved ${savedDate}</span>
      <a href="${product.link}" target="_blank" class="btn-buy">View ↗</a>
    </div>
  `;
  
  return card;
}

function removeSaved(event, site, title) {
  event.preventDefault();
  event.stopPropagation();
  
  chrome.storage.local.get(['savedProducts'], (data) => {
    let saved = data.savedProducts || [];
    saved = saved.filter(p => !(p.site === site && p.title === title));
    chrome.storage.local.set({ savedProducts: saved }, () => {
      loadSavedProducts();
    });
  });
}

// ────────────────────────────────────────────────────────
// UI HELPERS
// ────────────────────────────────────────────────────────

function showLoading() {
  document.getElementById('loadingState').style.display = 'flex';
  document.getElementById('resultsContainer').style.display = 'none';
}

function hideLoading() {
  document.getElementById('loadingState').style.display = 'none';
}

function showError(msg) {
  document.getElementById('errorMsg').textContent = msg;
  document.getElementById('errorState').style.display = 'flex';
}

function closeError() {
  document.getElementById('errorState').style.display = 'none';
}

// ────────────────────────────────────────────────────────
// INIT
// ────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Load saved products count
  chrome.storage.local.get(['savedProducts'], (data) => {
    const count = (data.savedProducts || []).length;
    if (count > 0) {
      // Could add a badge here if needed
    }
  });
});

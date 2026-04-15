# SmartPrice Chrome Extension — Complete File Index

## 📂 Extension Files (Ready to Use)

All files are in `/mnt/user-data/outputs/` and ready to copy to your extension folder.

### Core Extension Files

| File | Purpose | Status |
|------|---------|--------|
| `manifest.json` | Extension configuration & permissions | ✅ Ready |
| `popup.html` | Main UI (search, link, saved tabs) | ✅ Ready |
| `popup.js` | Search logic, API calls, storage | ✅ Ready |
| `popup.css` | Styling (purple theme) | ✅ Ready |
| `background.js` | Service worker, context menu | ✅ Ready |
| `options.html` | Settings page (server URL config) | ✅ Ready |
| `icons/` | Extension icons (16, 48, 128px) | 📝 You add |

**Total size: ~70 KB (excluding icons)**

---

## 📚 Documentation Files

### Getting Started
- **QUICKSTART-REFERENCE.md** ← START HERE
  - 30-second installation
  - Configuration steps
  - Testing checklist
  - Troubleshooting table
  - ~5 page quick reference

### Detailed Guides
- **SMARTPRICE-EXTENSION-SETUP.md**
  - Complete setup walkthrough
  - Architecture explanation
  - Customization guide
  - Chrome Web Store publishing
  - Feature descriptions
  - ~20 pages detailed guide

- **smartprice-chrome-extension-guide.md**
  - Technical deep-dive
  - File-by-file code explanation
  - Common patterns & best practices
  - Advanced options (keyboard shortcuts, dark mode, etc)
  - ~30 pages technical reference

- **website-to-chrome-extension-guide.md**
  - Generic Chrome extension conversion guide
  - Not SmartPrice-specific
  - Useful for other projects too

---

## 🗂️ How to Organize Files

### For Local Development

```
~/smartprice-chrome-extension/
├── manifest.json              (Copy from outputs)
├── popup.html                 (Copy from outputs)
├── popup.js                   (Copy from outputs)
├── popup.css                  (Copy from outputs)
├── background.js              (Copy from outputs)
├── options.html               (Copy from outputs)
└── icons/
    ├── icon-16.png            (Create or download)
    ├── icon-48.png            (Create or download)
    └── icon-128.png           (Create or download)
```

### Step-by-Step Setup

```bash
# 1. Create extension directory
mkdir -p ~/smartprice-chrome-extension/icons
cd ~/smartprice-chrome-extension

# 2. Copy all extension files from outputs
cp /mnt/user-data/outputs/manifest.json .
cp /mnt/user-data/outputs/popup.html .
cp /mnt/user-data/outputs/popup.js .
cp /mnt/user-data/outputs/popup.css .
cp /mnt/user-data/outputs/background.js .
cp /mnt/user-data/outputs/options.html .

# 3. Add icons (create, download, or use placeholders)
# Download from: https://www.favicon-generator.org/
# Place 16x16, 48x48, 128x128 PNG in icons/ folder

# 4. Load in Chrome
# Open: chrome://extensions/
# Enable Developer mode (toggle top-right)
# Click "Load unpacked"
# Select ~/smartprice-chrome-extension folder
```

---

## 🔧 File Dependencies

### manifest.json
- ✅ References popup.html (default_popup)
- ✅ References background.js (service_worker)
- ✅ References options.html (options_page)
- ✅ References icons in icons/ folder
- ✅ Specifies host_permissions for your Flask server

### popup.html
- ✅ Imports popup.js
- ✅ Imports popup.css
- ✅ Defines UI structure (tabs, search, results)

### popup.js
- ✅ Requires chrome.storage API
- ✅ Requires chrome.runtime API
- ✅ Makes fetch() calls to Flask server
- ✅ No external dependencies (vanilla JavaScript)

### popup.css
- ✅ Pure CSS, no dependencies
- ✅ Uses CSS variables for theming
- ✅ Responsive design for 450×600px popup

### background.js
- ✅ Requires chrome.runtime API
- ✅ Requires chrome.contextMenus API
- ✅ Requires chrome.storage API
- ✅ No external dependencies

### options.html
- ✅ Imports inline styles
- ✅ Pure vanilla JavaScript
- ✅ Uses chrome.storage API
- ✅ No external dependencies

---

## 🚀 File Usage Flow

```
User clicks extension icon
        ↓
Chrome loads popup.html
        ↓
popup.html runs popup.js + popup.css
        ↓
User types search query
        ↓
popup.js sends POST to /api/search
        ↓
Flask server scrapes (Amazon, Flipkart, etc)
        ↓
Server returns JSON
        ↓
popup.js displays results in popup.html
        ↓
User clicks "Buy" → Opens link
User clicks ⚙️ → Opens options.html
User clicks "Saved" → Shows chrome.storage data
```

---

## ✅ Verification Checklist

Before loading in Chrome:

- [ ] `manifest.json` exists and has valid JSON syntax
- [ ] `popup.html` exists and references popup.js
- [ ] `popup.js` exists and has API calls
- [ ] `popup.css` exists and defines styles
- [ ] `background.js` exists and has service worker code
- [ ] `options.html` exists and has settings UI
- [ ] `icons/` folder exists
- [ ] `icons/icon-16.png` exists (16×16 pixels)
- [ ] `icons/icon-48.png` exists (48×48 pixels)
- [ ] `icons/icon-128.png` exists (128×128 pixels)

---

## 📋 Configuration Before Use

### 1. Set Flask Server URL
The extension needs to know where your backend runs:

**File**: `popup.js`
**Find**: Line ~7
```javascript
const API_URL = 'http://localhost:5000';
```

**Change to**:
- Local: `'http://localhost:5000'` ✅
- Remote: `'https://yourdomain.com'`
- Port different: `'http://localhost:YOUR_PORT'`

### 2. Start Flask Server
```bash
cd /path/to/smartprice_v2
python app.py
```

Should see: `Running on http://localhost:5000`

### 3. Configure in Settings (After Loading)
Once extension loads in Chrome:
1. Click extension icon
2. Click ⚙️ (settings)
3. Enter Flask server URL
4. Save

---

## 🎨 Customization Options

### Change Theme Color
**File**: `popup.css`
**Find**: Multiple instances of `#667eea`
**Replace with**:
- `#4CAF50` - Green
- `#FF6B6B` - Red
- `#2196F3` - Blue
- `#FFA500` - Orange

### Change Popup Width
**File**: `popup.css`
**Find**: `body { width: 450px; }`
**Change to**: `width: 500px;` or `width: 550px;` etc

### Add More Quick Search Chips
**File**: `popup.html`
**Find**: `<div class="quick-chips">`
**Add**: `<button class="chip" data-search="Your Product">Your Product</button>`

### Add Custom Store
**File**: `popup.js`
**Requires**: Backend scraper for new store
**Process**: Add new scraper.py file, add to dispatcher.py, update link_parser.py

---

## 🐛 Troubleshooting by File

### manifest.json issues
- **Error**: "Manifest error"
- **Check**: Valid JSON syntax (use https://jsonlint.com)
- **Check**: All file paths exist (popup.html, background.js, etc)
- **Check**: host_permissions match your Flask server URL

### popup.html issues
- **Error**: "Popup shows blank"
- **Check**: popup.js is loading (should be at end of HTML)
- **Check**: No syntax errors in HTML (use browser dev tools)
- **Check**: popup.css is loading

### popup.js issues
- **Error**: "Cannot reach server"
- **Check**: Flask is running (`python app.py`)
- **Check**: API_URL matches your server
- **Check**: chrome.storage API is accessible
- **Debug**: Open DevTools → Console → see error messages

### popup.css issues
- **Error**: "Popup looks ugly"
- **Check**: CSS loaded (should see styled elements)
- **Check**: No CSS syntax errors
- **Fix**: Check browser DevTools → Elements tab

### background.js issues
- **Error**: "Context menu not appearing"
- **Check**: manifest.json includes permissions "contextMenus"
- **Check**: background.js is running (check manifest)
- **Debug**: chrome://extensions → Details → Service Worker → errors

### options.html issues
- **Error**: "Settings page won't save"
- **Check**: manifest.json references options.html
- **Check**: chrome.storage API is accessible
- **Check**: No JavaScript errors (DevTools Console)

---

## 📦 For Publishing to Chrome Web Store

### Files to Include in ZIP

```
smartprice-extension.zip
├── manifest.json
├── popup.html
├── popup.js
├── popup.css
├── background.js
├── options.html
└── icons/
    ├── icon-16.png
    ├── icon-48.png
    └── icon-128.png
```

**Do NOT include**:
- `.git` folder
- `node_modules` folder
- `.DS_Store` or `Thumbs.db`
- Python files (scrapers are on backend)
- Virtual environment folder
- Old versions or backups

### Create ZIP
```bash
cd ~/smartprice-chrome-extension
zip -r ../smartprice-extension.zip \
  manifest.json popup.html popup.js popup.css \
  background.js options.html icons/
```

---

## 🔐 Security Considerations

### What each file accesses

| File | Accesses | Restriction |
|------|----------|------------|
| manifest.json | Extension metadata | Read-only |
| popup.html | DOM elements | Popup window only |
| popup.js | chrome.storage, fetch() | Configured host only |
| popup.css | DOM styles | Popup window only |
| background.js | chrome APIs | Background context |
| options.html | chrome.storage | Settings storage |

### Sensitive Data
- Flask server URL stored in `chrome.storage.local` (user's device only)
- Search history NOT stored (only temp cache)
- Bookmarked products in `chrome.storage.local` (never uploaded)
- No credentials or API keys needed (public APIs)

---

## 📊 Size Analysis

### File Sizes
```
manifest.json   ~1 KB
popup.html      ~3 KB
popup.js        ~11 KB
popup.css       ~11 KB
background.js   ~12 KB
options.html    ~3 KB
icons/          ~10 KB
────────────────────────
Total:          ~50 KB (without icons)
```

**Chrome Web Store limit**: 500 MB (you use < 1%)

---

## 🎯 Common Next Steps

### I want to customize colors
→ Edit `popup.css` and change `#667eea` to your color

### I want to add a new feature
→ Modify `popup.js` for UI logic  
→ Add endpoint to Flask `app.py` if needed  
→ Update manifest.json if new permissions required

### I want to add a new store
→ Create `newstore.py` in scrapers/  
→ Add to `dispatcher.py`  
→ Update `link_parser.py` for URL detection  
→ Restart Flask server  
→ Test in extension

### I want to deploy to production
→ Get static IP or domain for Flask server  
→ Update API_URL in `popup.js`  
→ Update host_permissions in `manifest.json`  
→ Test thoroughly  
→ Publish to Chrome Web Store

---

## 📞 Quick Help

### Where's the README?
→ `SMARTPRICE-EXTENSION-SETUP.md` (detailed)  
→ `QUICKSTART-REFERENCE.md` (quick)

### How do I debug?
→ Right-click extension icon → Inspect popup → Console tab  
→ Check Flask terminal for backend errors

### Can I use on mobile?
→ No, Chrome extensions only work on desktop  
→ Use the website version on mobile

### How do I update the extension?
→ Edit files in your extension folder  
→ Go to `chrome://extensions/` → Click reload button

### What if Chrome blocks the extension?
→ It's normal! Click "Keep" on the warning  
→ Go to chrome://extensions/ → Enable it manually

---

## 🎓 Learning Resources

- **Chrome Extensions Docs**: https://developer.chrome.com/docs/extensions/
- **Manifest V3 Guide**: https://developer.chrome.com/docs/extensions/mv3/
- **Chrome Storage API**: https://developer.chrome.com/docs/extensions/reference/storage/
- **Web Scraping**: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
- **JavaScript Async/Await**: https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Asynchronous

---

## ✨ Summary

You have **everything you need** to:
- ✅ Install the extension locally
- ✅ Configure your Flask server
- ✅ Test all features
- ✅ Customize appearance
- ✅ Publish to Chrome Web Store

**All files are ready** — just copy and load! 🚀

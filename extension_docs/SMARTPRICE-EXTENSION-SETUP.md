# SmartPrice Chrome Extension — Complete Setup Guide

## 📋 Overview

Your SmartPrice website has been converted into a **Chrome extension** that connects to your Flask backend. The extension provides:

✅ **Keyword search** — compare prices across stores  
✅ **Link compare** — paste a product link to find better prices  
✅ **Saved products** — bookmark items for later  
✅ **Server configurable** — set your Flask server URL in settings  

---

## 📦 Files Generated

All extension files are in `/mnt/user-data/outputs/`:

```
smartprice-extension/
├── manifest.json          ← Extension configuration
├── popup.html             ← Main UI (compact 450×600px)
├── popup.js               ← Search & result handling
├── popup.css              ← Styles for popup
├── background.js          ← Service worker (context menu, etc)
├── options.html           ← Settings page
└── icons/
    ├── icon-16.png
    ├── icon-48.png
    └── icon-128.png
```

---

## 🚀 Installation (3 Steps)

### Step 1: Create the extension folder

```bash
# Create a new directory for the extension
mkdir smartprice-chrome-extension
cd smartprice-chrome-extension

# Copy all files from outputs
cp /mnt/user-data/outputs/manifest.json .
cp /mnt/user-data/outputs/popup.html .
cp /mnt/user-data/outputs/popup.js .
cp /mnt/user-data/outputs/popup.css .
cp /mnt/user-data/outputs/background.js .
cp /mnt/user-data/outputs/options.html .

# Create icons folder
mkdir -p icons
```

### Step 2: Add icons (Quick method)

**Option A: Use placeholder icons** (for testing)
```bash
# Create simple 16×16 PNG icon
convert -size 16x16 xc:blue -fill white -pointsize 8 \
  -gravity center -annotate +0+0 "S" icons/icon-16.png

# Or download from a free icon source
```

**Option B: Use your own icons**
- Create/export icons in sizes: 16×16, 48×48, 128×128 pixels
- Save as `icons/icon-16.png`, `icons/icon-48.png`, `icons/icon-128.png`

### Step 3: Load in Chrome

1. **Open Chrome** → `chrome://extensions/`
2. **Enable Developer mode** (toggle top-right corner)
3. **Click "Load unpacked"**
4. **Select your extension folder** (smartprice-chrome-extension)
5. ✅ **Extension appears in your toolbar!**

---

## ⚙️ Configuration

### 1. Set Your Flask Server URL

The extension needs to know where your Flask server is running.

**First time setup:**
1. Click extension icon in toolbar
2. Click ⚙️ (settings) button
3. Enter your server URL:
   - **Local**: `http://localhost:5000`
   - **Production**: `https://yourdomain.com`
4. Save settings

**Update anytime** by clicking ⚙️ in the popup

### 2. Keep Flask Running

Your backend must be running for searches to work:

```bash
cd /path/to/smartprice_v2
python app.py
```

You'll see: `Running on http://localhost:5000`

---

## 🧪 Testing

### Test Keyword Search
1. Click SmartPrice extension icon
2. Type "iPhone 15" in search box
3. Click "Search" button
4. Wait for results (should take 10-30 seconds)
5. Click "Buy" to open product link

### Test Link Compare
1. Visit Amazon/Flipkart/Meesho/Croma
2. Find any product page
3. Copy the product URL
4. Go back to extension
5. Click "Link" tab
6. Paste URL and click "Compare"
7. See prices from all stores

### Test Saved Items
1. From any search result, click the heart icon (when added)
2. Go to "Saved" tab
3. See your bookmarked products

---

## 🔧 Troubleshooting

### Problem: "Cannot reach server"
**Solution:**
- Make sure Flask is running: `python app.py`
- Check server URL in settings (⚙️)
- If using remote server, ensure it's publicly accessible
- Check firewall isn't blocking port 5000

**Test connection:**
```bash
# From command line
curl http://localhost:5000/api/search -X POST \
  -H "Content-Type: application/json" \
  -d '{"query":"iphone"}'
```

### Problem: Search returns no results
**Check:**
1. Flask server is running
2. Backend scrapers are working (test via browser at localhost:5000)
3. Check browser console for errors: F12 → Console tab
4. Check Flask server logs for errors

### Problem: Extension popup closes immediately
- This is normal if nothing is loading
- Should stay open if search is in progress
- Check DevTools console for JavaScript errors

### Problem: "Unsupported URL" when comparing link
- Make sure URL is from: Amazon.in, Flipkart, Meesho, or Croma
- Full product page URL required (not shortened link)
- Try removing query parameters from URL

---

## 📱 Extension Features Explained

### Popup Interface
```
┌─────────────────────────┐
│ ★ SmartPrice      ⚙️    │  ← Header with settings
├─────────────────────────┤
│ [Search] [Link] [Saved] │  ← Tab navigation
├─────────────────────────┤
│ [Search box]  [Go]      │  ← Search input
│                         │
│ [iPhone] [Samsung] ...  │  ← Quick chips
├─────────────────────────┤
│                         │
│ ₹45,999  Max: ₹5,000    │  ← Results header
│                         │
│ Amazon        ₹45,999   │  ← Result cards
│ Flipkart      ₹47,999   │
│ Meesho        ₹50,999   │
│                         │
└─────────────────────────┘
```

### Settings Page
- **Server URL**: Where your Flask app is running
- **Cache TTL**: How long to cache results (1-120 min)
- **Notifications**: Get alerts on price drops (optional)

---

## 🎯 How It Works (Architecture)

```
┌─────────────────┐
│  Chrome Popup   │  (Your popup.html + popup.js)
│  (Extension UI) │
└────────┬────────┘
         │
         │ HTTP POST
         │ /api/search or /api/compare-link
         │
         ▼
┌─────────────────────────┐
│  Flask Backend Server   │  (Your app.py)
│  (localhost:5000)       │
└────────┬────────────────┘
         │
         │ Scrapes in parallel
         │
    ┌────┼────┬────────┬─────┐
    ▼    ▼    ▼        ▼     ▼
  Amazon Flipkart Meesho Croma
    │    │    │        │     │
    └────┴────┴────────┴─────┘
         │
         │ Returns JSON
         │
         ▼
┌─────────────────┐
│  Chrome Popup   │
│  Displays       │
│  Results        │
└─────────────────┘
```

---

## 🚀 Publishing to Chrome Web Store

When ready to share publicly:

### 1. Prepare Files
```bash
# Create ZIP with all extension files
zip -r smartprice-extension.zip \
  manifest.json popup.html popup.js popup.css \
  background.js options.html icons/
```

### 2. Create Developer Account
- Go to: https://chrome.google.com/webstore/devconsole
- Sign in with Google account
- Pay $5 one-time developer fee
- Add payment method

### 3. Create Store Listing
- New item → Upload ZIP
- Fill in details:
  - **Name**: SmartPrice — Price Comparison
  - **Description**: Compare prices across Amazon, Flipkart, Meesho, Croma
  - **Icons**: 128×128 PNG
  - **Screenshots**: Show search and results (440×280)
  - **Category**: Shopping
  - **Privacy policy**: Link to your privacy policy

### 4. Submit for Review
- Takes 1-24 hours typically
- Google checks for:
  - No malware
  - Permissions match functionality
  - Privacy policy present

---

## 📝 Key Differences: Website vs Extension

| Feature | Website | Extension |
|---------|---------|-----------|
| **URL** | localhost:5000 | chrome-extension://... |
| **Size** | Full screen | 450×600px popup |
| **Nav** | Multi-page | Tab-based |
| **Storage** | Cookies | chrome.storage API |
| **Speed** | Slower (full page) | Faster (popup) |
| **Offline** | Needs connection | Needs connection (calls backend) |
| **Install** | Just open URL | Load unpacked / Web Store |

---

## 🎨 Customization

### Change Colors
Edit `popup.css`:
```css
/* Current purple theme */
.logo, .search-btn, .best-value {
  background: #667eea;  /* Change this hex code */
}

/* Try these alternatives */
#4CAF50   /* Green */
#FF6B6B   /* Red */
#2196F3   /* Blue */
#FFA500   /* Orange */
```

### Change Popup Size
In `popup.html`, modify:
```css
body {
  width: 450px;   /* Change width */
  height: 600px;  /* Add max-height */
}
```

### Add More Quick Chips
In `popup.html`:
```html
<div class="quick-chips">
  <button class="chip" data-search="iPhone 15">iPhone 15</button>
  <button class="chip" data-search="Your Product">Your Product</button>
  <!-- Add more chips as needed -->
</div>
```

---

## 📊 File Sizes & Performance

```
Typical extension size:
├── manifest.json       < 1 KB
├── popup.html         ~3 KB
├── popup.js           ~11 KB
├── popup.css          ~11 KB
├── background.js      ~12 KB
├── options.html       ~3 KB
└── icons/             ~30 KB
────────────────────────────
Total:                ~70 KB (very lightweight)
```

Chrome Web Store limit: 500 MB (you're well under!)

---

## ✅ Verification Checklist

Before publishing, verify:

- [ ] Manifest.json is valid (no syntax errors)
- [ ] All referenced files exist
- [ ] Icons are present (16, 48, 128 px)
- [ ] Flask server starts without errors
- [ ] Extension loads in Chrome without warnings
- [ ] Search works and returns results
- [ ] Link compare works with valid URLs
- [ ] Saved items persist after closing popup
- [ ] Settings page is accessible
- [ ] Server URL can be changed in settings

---

## 🆘 Getting Help

### Common Issues

**"Unchecked runtime.lastError: Could not establish connection"**
- Flask server not running
- Wrong server URL in settings

**"Blocked by CORS policy"**
- Already handled! Flask has `CORS(app)` enabled

**"Results show 'N/A' for all prices"**
- Scrapers might be blocked by website
- Check Flask logs for 403/429 errors
- Consider using proxy service (ScraperAPI, Bright Data)

**Extension icon not appearing**
- Reload extension: Go to chrome://extensions and click reload
- Check for errors: Right-click extension → Inspect popup

---

## 🎯 Next Steps

1. **Immediate**: 
   - Copy files to extension folder
   - Add icons (16×16, 48×48, 128×128)
   - Load unpacked in Chrome
   - Set server URL in settings
   - Start Flask backend

2. **Testing** (1-2 hours):
   - Test keyword search
   - Test link compare
   - Test save/unsave products
   - Check error handling

3. **Refinement**:
   - Customize colors
   - Add your branding
   - Test on different products
   - Optimize scraper timing

4. **Publishing** (when ready):
   - Create Chrome Web Store account
   - Upload extension
   - Write store listing
   - Submit for review

---

## 📚 Additional Resources

- **Chrome Extension Docs**: https://developer.chrome.com/docs/extensions/
- **Manifest V3 Guide**: https://developer.chrome.com/docs/extensions/mv3/
- **Chrome Storage API**: https://developer.chrome.com/docs/extensions/reference/storage/
- **Web Store Publishing**: https://support.google.com/chrome/a/answer/2714278

---

## 💡 Pro Tips

1. **Speed up testing**: Set cache TTL to 1 minute in settings while developing
2. **Debug searches**: Open DevTools with F12 → Console while searching
3. **Check logs**: Look at Flask server terminal for scraper errors
4. **Mobile testing**: Can't run extension on mobile; use website instead
5. **Keyboard shortcut**: Can add in manifest.json for faster access

---

## Summary

You now have a fully functional **Chrome extension** for SmartPrice that:
- Uses your existing Flask backend
- Provides a compact popup UI (450×600px)
- Supports keyword search & link compare
- Stores bookmarked products locally
- Can be published to Chrome Web Store

**Total setup time: ~30 minutes**

Happy price comparing! 🚀

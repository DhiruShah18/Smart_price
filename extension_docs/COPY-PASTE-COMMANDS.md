# Copy-Paste Ready: SmartPrice Extension Setup Commands

## ⚡ Quick Setup (Copy & Paste)

### Step 1: Navigate to Your Project
```bash
cd /path/to/SMARTPRICE_V2
```

Replace `/path/to/SMARTPRICE_V2` with your actual path. Example:
```bash
# If on Windows with VS Code
cd C:\Users\YourUsername\Downloads\smartprice_v2

# If on Mac/Linux
cd ~/Documents/smartprice_v2
```

### Step 2: Create Folders
```bash
mkdir -p chrome_extension/icons extension_docs
```

### Step 3: Copy Extension Files
```bash
# Copy core extension files
cp /mnt/user-data/outputs/manifest.json chrome_extension/
cp /mnt/user-data/outputs/popup.html chrome_extension/
cp /mnt/user-data/outputs/popup.js chrome_extension/
cp /mnt/user-data/outputs/popup.css chrome_extension/
cp /mnt/user-data/outputs/background.js chrome_extension/
cp /mnt/user-data/outputs/options.html chrome_extension/
```

### Step 4: Copy Documentation
```bash
# Copy all markdown guides
cp /mnt/user-data/outputs/*.md extension_docs/
```

### Step 5: Verify Structure
```bash
# Check that everything is in place
ls -la chrome_extension/
ls -la extension_docs/

# Should show:
# chrome_extension: manifest.json, popup.html, popup.js, popup.css, background.js, options.html, icons/
# extension_docs: *.md files
```

---

## 🖼️ Add Icons

You need 3 PNG files. Choose one:

### Option A: Quick Placeholder (for testing)
```bash
# Create simple blue square icons (requires ImageMagick)
convert -size 16x16 xc:blue icons/icon-16.png
convert -size 48x48 xc:blue icons/icon-48.png
convert -size 128x128 xc:blue icons/icon-128.png
```

### Option B: Download Free Icons
Go to one of these and download 3 PNG files:
- https://www.favicon-generator.org/
- https://icongenerator.ai/
- https://www.favicon.cc/

Save as:
- `chrome_extension/icons/icon-16.png` (16×16 pixels)
- `chrome_extension/icons/icon-48.png` (48×48 pixels)
- `chrome_extension/icons/icon-128.png` (128×128 pixels)

### Option C: Verify Icons Are There
```bash
ls -lh chrome_extension/icons/
# Should show 3 files with .png extension
```

---

## 🔧 Load in Chrome

Open Chrome and run these steps:

1. **Open Extensions Page**
   ```
   chrome://extensions/
   ```
   Or: Click menu (⋮) → More tools → Extensions

2. **Enable Developer Mode**
   - Look for toggle in top-right corner
   - Click to turn ON (should be blue/highlighted)

3. **Load Unpacked Extension**
   - Click blue button: "Load unpacked"
   - Navigate to `SMARTPRICE_V2/chrome_extension`
   - Select that folder and click "Open" or "Select Folder"

4. **Verify Loading**
   - Extension should appear in the list
   - You should see SmartPrice icon in toolbar (top-right)

---

## ⚙️ Configure Server URL

1. **Click extension icon** in toolbar (SmartPrice icon)
2. **Click ⚙️ settings button** (top-right of popup)
3. **Enter server URL**:
   - For local: `http://localhost:5000`
   - For remote: `https://yourdomain.com`
4. **Click Save**

---

## ▶️ Start Flask Backend

Open a **new terminal** and run:

```bash
cd /path/to/SMARTPRICE_V2
python app.py
```

You should see:
```
 * Running on http://localhost:5000
 * Debug mode: on
```

**Keep this terminal open** while testing the extension.

---

## 🧪 Test the Extension

1. **Click extension icon** in Chrome toolbar
2. **Type a search query**: "iPhone 15"
3. **Click Search button**
4. **Wait 10-30 seconds** for results
5. **Results should show** prices from all stores

If it works → ✅ Installation complete!

If not → Check troubleshooting below

---

## 🔍 View Your Project Structure

Run this to see your new structure:

```bash
# Show tree of SMARTPRICE_V2
tree SMARTPRICE_V2

# If tree not installed, use ls:
cd SMARTPRICE_V2
find . -maxdepth 2 -type d | sort
```

You should see:
```
SMARTPRICE_V2/
├── cache/
├── scrapers/
├── static/
├── templates/
├── venv/
├── chrome_extension/          ← NEW (you created)
├── extension_docs/            ← NEW (you created)
├── app.py
├── requirements.txt
└── README.md
```

---

## 🚨 Troubleshooting Commands

### Extension Won't Load?
**Check manifest syntax:**
```bash
cat chrome_extension/manifest.json
```
Should see valid JSON without errors.

### Files Not Copied?
**Verify files exist in outputs:**
```bash
ls /mnt/user-data/outputs/ | grep -E "manifest|popup|background|options"
```

### Icons Missing?
**Check icons folder:**
```bash
ls -lh chrome_extension/icons/
```

Should show 3 .png files with sizes.

### Flask Not Connecting?
**Test Flask server:**
```bash
# Make sure Flask is running, then test:
curl http://localhost:5000/api/search \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"query":"test"}'
```

Should return JSON response.

---

## 📚 After Setup: What to Read

```bash
# In order of priority:
1. Read the quick start (5 min)
   cat extension_docs/QUICKSTART-REFERENCE.md

2. Read the setup guide (20 min)
   cat extension_docs/SMARTPRICE-EXTENSION-SETUP.md

3. Keep file index handy for reference
   cat extension_docs/FILES-INDEX.md

4. Advanced (only if needed)
   cat extension_docs/smartprice-chrome-extension-guide.md
```

---

## 🎯 One-Command Setup (Advanced)

If you're comfortable with bash, run all at once:

```bash
# Complete setup in one command
cd /path/to/SMARTPRICE_V2 && \
mkdir -p chrome_extension/icons extension_docs && \
cp /mnt/user-data/outputs/{manifest.json,popup.html,popup.js,popup.css,background.js,options.html} chrome_extension/ && \
cp /mnt/user-data/outputs/*.md extension_docs/ && \
echo "✅ Setup complete! Next: Add icons to chrome_extension/icons/" && \
echo "   Then open chrome://extensions/ and load unpacked"
```

---

## ✨ Summary of Commands

| Task | Command |
|------|---------|
| Navigate to project | `cd /path/to/SMARTPRICE_V2` |
| Create folders | `mkdir -p chrome_extension/icons extension_docs` |
| Copy extension files | `cp /mnt/user-data/outputs/manifest.json chrome_extension/` |
| Copy all docs | `cp /mnt/user-data/outputs/*.md extension_docs/` |
| Check structure | `ls chrome_extension/ && ls extension_docs/` |
| Add test icons | `convert -size 16x16 xc:blue icons/icon-16.png` |
| Start Flask | `python app.py` |
| View logs | Check Flask terminal |
| Debug extension | `chrome://extensions/` → Details → Errors |

---

## 🎓 What Each Folder Does

```
SMARTPRICE_V2/

├── chrome_extension/          ← Your Chrome extension lives here
│   ├── manifest.json          ← Config file (tells Chrome what to do)
│   ├── popup.html             ← The popup UI you see
│   ├── popup.js               ← Search logic (talks to Flask)
│   ├── popup.css              ← Styling (purple theme)
│   ├── background.js          ← Background tasks
│   ├── options.html           ← Settings page
│   └── icons/                 ← Extension icons
│
├── extension_docs/            ← All documentation
│   ├── QUICKSTART-REFERENCE.md
│   ├── SMARTPRICE-EXTENSION-SETUP.md
│   ├── FILES-INDEX.md
│   └── ...
│
├── cache/                     ← Flask caching (unchanged)
├── scrapers/                  ← Web scrapers (unchanged)
├── static/                    ← Website assets (unchanged)
├── templates/                 ← Website HTML (unchanged)
├── venv/                      ← Python environment (unchanged)
├── app.py                     ← Flask app (unchanged)
├── requirements.txt           ← Dependencies (unchanged)
└── README.md                  ← Project README (unchanged)
```

---

## 🔗 Important Paths

### Your Project Path
```
/path/to/SMARTPRICE_V2
```
(Replace with actual path)

### Where Files Are Downloaded
```
/mnt/user-data/outputs/
```
(All extension files are here)

### Where to Copy From
```
/mnt/user-data/outputs/manifest.json    ← Copy to chrome_extension/
/mnt/user-data/outputs/popup.html       ← Copy to chrome_extension/
/mnt/user-data/outputs/popup.js         ← Copy to chrome_extension/
/mnt/user-data/outputs/popup.css        ← Copy to chrome_extension/
/mnt/user-data/outputs/background.js    ← Copy to chrome_extension/
/mnt/user-data/outputs/options.html     ← Copy to chrome_extension/
/mnt/user-data/outputs/*.md             ← Copy to extension_docs/
```

### Where to Copy To
```
/path/to/SMARTPRICE_V2/chrome_extension/
/path/to/SMARTPRICE_V2/extension_docs/
```

---

## ✅ Final Checklist

After running all commands:

- [ ] Folders created: `chrome_extension/` and `extension_docs/`
- [ ] Files in `chrome_extension/`: manifest.json, popup.*, background.js, options.html
- [ ] Files in `extension_docs/`: All .md files
- [ ] Icons in `chrome_extension/icons/`: 16px, 48px, 128px PNGs
- [ ] Extension loads in Chrome without errors
- [ ] Flask server running: `python app.py`
- [ ] Settings configured: server URL set
- [ ] Test search works: type query and see results

If all checked → **You're done!** 🎉

---

## 🆘 Need Help?

**Extension won't load?**
→ Check manifest.json for syntax errors
→ Verify all files exist in chrome_extension/
→ Try reloading in chrome://extensions/

**Search returns no results?**
→ Make sure Flask is running
→ Check server URL in extension settings
→ Look at Flask terminal for error messages

**Can't find where to put files?**
→ Look at your SMARTPRICE_V2 folder in VS Code
→ Create `chrome_extension` folder at the root level
→ Create `extension_docs` folder at the root level
→ Copy files as shown above

**Still stuck?**
→ Read WHERE-TO-PUT-FILES.md (detailed walkthrough)
→ Read SMARTPRICE-EXTENSION-SETUP.md (complete guide)

---

## 🎬 You're Ready!

All commands are copy-paste ready. Just:

1. Run the commands above in order
2. Add icons to the icons folder
3. Load unpacked in Chrome
4. Set server URL in settings
5. Test with a search

**Congrats on building a Chrome extension!** 🚀

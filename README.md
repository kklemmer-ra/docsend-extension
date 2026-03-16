# DocSend Slide Capturer — Chrome Extension

Capture DocSend slide decks as a PDF with one click. No Python, no setup — just install and go.

---

## Installation (takes ~60 seconds)

1. **Download and unzip** the `docsend-extension` folder
2. Open Chrome and go to **`chrome://extensions`**
3. Enable **Developer mode** (toggle in the top-right corner)
4. Click **"Load unpacked"**
5. Select the `docsend-extension` folder
6. The 📸 icon will appear in your Chrome toolbar

---

## How to Use

1. Navigate to your DocSend deck in Chrome and log in if prompted
2. Click the extension icon in the toolbar
3. Set:
   - **Slides** — how many slides to capture
   - **Delay (s)** — seconds to wait between slides (2s is usually fine; increase if slides load slowly)
   - **File Name** — what to name your downloaded PDF
4. Click **▶ Start Capture** — stay on the tab while it runs!
5. When done, click **⬇ Download PDF**

---

## Tips

- **Don't switch tabs** while capturing — the screenshot captures what's visible on screen
- If slides aren't loading fast enough, increase the delay to 3–4s
- The "Reset" button clears all captured slides so you can start fresh
- The extension only activates on `docsend.com` pages

---

## Sharing with Your Team

Zip the `docsend-extension` folder and share it. Everyone loads it the same way — no account or Python needed.

> Want easier installs? Publish to the Chrome Web Store with a $5 one-time developer account at https://chrome.google.com/webstore/devconsole

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Not a DocSend page" message | Make sure you're on `docsend.com` before clicking the icon |
| Slides not advancing | Increase delay to 3s; try clicking into the slide area first |
| PDF looks blank | Increase delay; the slide may not have fully loaded before screenshot |
| Extension won't load | Make sure Developer Mode is on in `chrome://extensions` |

// background.js — service worker
// Forwards slide-by-slide messages to offscreen doc; never stores images in extension storage

async function ensureOffscreen() {
  const existing = await chrome.offscreen.hasDocument();
  if (!existing) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['DOM_SCRAPING'],
      justification: 'Canvas API needed to build PDF from slide images'
    });
    await new Promise(r => setTimeout(r, 300));
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message.action === 'startSession') {
        await ensureOffscreen();
        await chrome.runtime.sendMessage({ ...message, target: 'offscreen' });
        sendResponse({ ok: true });

      } else if (message.action === 'appendSlide') {
        await ensureOffscreen();
        // Forward the single JPEG dataUrl to offscreen
        const result = await chrome.runtime.sendMessage({ ...message, target: 'offscreen' });
        sendResponse(result);

      } else if (message.action === 'finalizePDF') {
        await ensureOffscreen();
        chrome.runtime.sendMessage({ action: 'finalizePDF', target: 'offscreen' });
        sendResponse({ ok: true });

      } else if (message.action === 'resetSession') {
        if (await chrome.offscreen.hasDocument()) {
          chrome.runtime.sendMessage({ action: 'resetSession', target: 'offscreen' });
        }
        sendResponse({ ok: true });

      } else if (message.action === 'downloadPDF') {
        chrome.downloads.download({ url: message.url, filename: message.filename + '.pdf', saveAs: false });
        chrome.runtime.sendMessage({ action: 'pdfReady' }).catch(() => {});

      } else if (message.action === 'pdfReady' || message.action === 'pdfError') {
        // Relay back to popup
        chrome.runtime.sendMessage(message).catch(() => {});
      }
    } catch (err) {
      sendResponse({ error: err.message });
    }
  })();
  return true; // keep channel open for async response
});

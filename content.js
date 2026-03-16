// content.js — injected into docsend.com pages
// Helps with slide navigation by ensuring the page is focused and ready

(function() {
  // Make sure the page body can receive keyboard events
  document.body.style.outline = 'none';

  // Listen for messages from popup if needed
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'ping') {
      sendResponse({ ready: true });
    }
  });
})();

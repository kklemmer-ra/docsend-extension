// popup.js — captures slides and sends them one-at-a-time to offscreen for PDF building

const startBtn = document.getElementById('startBtn');
const pdfBtn = document.getElementById('pdfBtn');
const resetBtn = document.getElementById('resetBtn');
const statusArea = document.getElementById('statusArea');
const progressBar = document.getElementById('progressBar');
const counterText = document.getElementById('counterText');
const dot = document.getElementById('dot');
const warnBox = document.getElementById('warnBox');

function log(msg, type = '') {
  const line = document.createElement('div');
  line.className = 'status-line' + (type ? ' ' + type : '');
  line.textContent = msg;
  statusArea.appendChild(line);
  statusArea.scrollTop = statusArea.scrollHeight;
}
function clearLog() { statusArea.innerHTML = ''; }
function setProgress(current, total) {
  counterText.textContent = `${current} / ${total}`;
  progressBar.style.width = total > 0 ? `${(current / total) * 100}%` : '0%';
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs[0]?.url?.includes('docsend.com')) warnBox.classList.remove('show');
});

startBtn.addEventListener('click', async () => {
  const numSlides = parseInt(document.getElementById('numSlides').value);
  const delayMs = parseFloat(document.getElementById('delay').value) * 1000;
  const fileName = document.getElementById('fileName').value.trim() || 'docsend_slides';

  if (!numSlides || numSlides < 1) { log('⚠ Please enter a valid slide count.', 'err'); return; }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.includes('docsend.com')) {
    log('❌ Not a DocSend page. Navigate to your deck first.', 'err');
    return;
  }

  clearLog();
  pdfBtn.disabled = true;
  startBtn.disabled = true;
  dot.classList.add('active');
  log(`Starting capture of ${numSlides} slides...`, 'info');

  // Tell background to start a fresh PDF session in offscreen doc
  await chrome.runtime.sendMessage({ action: 'startSession', total: numSlides, filename: fileName });

  let captured = 0;
  for (let i = 1; i <= numSlides; i++) {
    try {
      await new Promise(r => setTimeout(r, delayMs));

      // Capture as JPEG directly (much smaller than PNG)
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 85 });

      // Send this single image to background → offscreen to be appended to PDF
      const result = await chrome.runtime.sendMessage({ action: 'appendSlide', dataUrl, index: i });
      if (result?.error) throw new Error(result.error);

      captured++;
      setProgress(i, numSlides);
      log(`✓ Slide ${i} captured`, 'ok');

      if (i < numSlides) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }));
            document.dispatchEvent(new KeyboardEvent('keyup',  { key: 'ArrowRight', keyCode: 39, bubbles: true }));
          }
        });
      }
    } catch (err) {
      log(`❌ Error on slide ${i}: ${err.message}`, 'err');
      break;
    }
  }

  dot.classList.remove('active');
  startBtn.disabled = false;

  if (captured > 0) {
    log(`🎉 Done! ${captured} slides captured.`, 'info');
    pdfBtn.disabled = false;
  }
});

pdfBtn.addEventListener('click', () => {
  log('⏳ Building PDF...', 'info');
  pdfBtn.disabled = true;
  chrome.runtime.sendMessage({ action: 'finalizePDF' });
});

resetBtn.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ action: 'resetSession' });
  clearLog();
  statusArea.innerHTML = '<div class="status-line">Ready. Open a DocSend deck to begin.</div>';
  setProgress(0, 0);
  progressBar.style.width = '0%';
  dot.classList.remove('active');
  pdfBtn.disabled = true;
  startBtn.disabled = false;
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'pdfReady') {
    log('✅ PDF downloaded!', 'ok');
  } else if (msg.action === 'pdfError') {
    log(`❌ PDF failed: ${msg.error}`, 'err');
    pdfBtn.disabled = false;
  }
});

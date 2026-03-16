// offscreen.js — accumulates slides in memory and builds PDF on finalize
// Images arrive one at a time as JPEG dataURLs, so no storage quota issues

let pages = [];      // array of { jpegData: Uint8Array, width, height }
let filename = 'docsend_slides';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== 'offscreen') return;

  (async () => {
    try {
      if (message.action === 'startSession') {
        pages = [];
        filename = message.filename || 'docsend_slides';
        sendResponse({ ok: true });

      } else if (message.action === 'appendSlide') {
        const { jpegData, width, height } = await jpegDataUrlToBytes(message.dataUrl);
        pages.push({ jpegData, width, height });
        sendResponse({ ok: true });

      } else if (message.action === 'finalizePDF') {
        if (pages.length === 0) {
          chrome.runtime.sendMessage({ action: 'pdfError', error: 'No slides captured.' });
          sendResponse({ ok: false });
          return;
        }
        const pdfBytes = assemblePDF(pages);
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        chrome.runtime.sendMessage({ action: 'downloadPDF', url, filename });
        sendResponse({ ok: true });

      } else if (message.action === 'resetSession') {
        pages = [];
        sendResponse({ ok: true });
      }
    } catch (err) {
      sendResponse({ error: err.message });
      chrome.runtime.sendMessage({ action: 'pdfError', error: err.message });
    }
  })();
  return true;
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function jpegDataUrlToBytes(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      // Re-draw on canvas so we always have correct dimensions
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      const out = canvas.toDataURL('image/jpeg', 0.88);
      const binary = atob(out.split(',')[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      resolve({ jpegData: bytes, width: img.width, height: img.height });
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

// ── Minimal pure-JS PDF assembler ────────────────────────────────────────────

function assemblePDF(pages) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = {};
  let pos = 0;

  function write(str) {
    const b = enc.encode(str);
    parts.push(b); pos += b.length;
  }
  function writeBytes(bytes) {
    parts.push(bytes); pos += bytes.length;
  }

  write('%PDF-1.4\n');

  const N = pages.length;
  // IDs: 1=catalog 2=pages 3..N+2=pages N+3..2N+2=images 2N+3..3N+2=contents
  const catalogId = 1;
  const pagesId   = 2;

  // Image XObjects
  const imageIds = [];
  for (let i = 0; i < N; i++) {
    const id = N + 3 + i;
    imageIds.push(id);
    const { jpegData, width, height } = pages[i];
    offsets[id] = pos;
    write(`${id} 0 obj\n`);
    write(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} `);
    write(`/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegData.length} >>\n`);
    write('stream\n');
    writeBytes(jpegData);
    write('\nendstream\nendobj\n');
  }

  // Content streams
  const contentIds = [];
  for (let i = 0; i < N; i++) {
    const id = 2 * N + 3 + i;
    contentIds.push(id);
    const { width, height } = pages[i];
    const stream = `q ${width} 0 0 ${height} 0 0 cm /Im${i} Do Q`;
    offsets[id] = pos;
    write(`${id} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  // Page objects
  const pageIds = [];
  for (let i = 0; i < N; i++) {
    const id = 3 + i;
    pageIds.push(id);
    const { width, height } = pages[i];
    offsets[id] = pos;
    write(`${id} 0 obj\n`);
    write(`<< /Type /Page /Parent ${pagesId} 0 R `);
    write(`/MediaBox [0 0 ${width} ${height}] `);
    write(`/Contents ${contentIds[i]} 0 R `);
    write(`/Resources << /XObject << /Im${i} ${imageIds[i]} 0 R >> >> >>\n`);
    write('endobj\n');
  }

  // Pages
  offsets[pagesId] = pos;
  write(`${pagesId} 0 obj\n<< /Type /Pages /Kids [`);
  write(pageIds.map(id => `${id} 0 R`).join(' '));
  write(`] /Count ${N} >>\nendobj\n`);

  // Catalog
  offsets[catalogId] = pos;
  write(`${catalogId} 0 obj\n<< /Type /Catalog /Pages ${pagesId} 0 R >>\nendobj\n`);

  // XRef
  const xrefPos = pos;
  const maxId = 3 * N + 2;
  write(`xref\n0 ${maxId + 1}\n`);
  write('0000000000 65535 f \n');
  for (let id = 1; id <= maxId; id++) {
    const off = offsets[id];
    write(off !== undefined
      ? String(off).padStart(10, '0') + ' 00000 n \n'
      : '0000000000 65535 f \n');
  }
  write(`trailer\n<< /Size ${maxId + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) { out.set(p, offset); offset += p.length; }
  return out;
}

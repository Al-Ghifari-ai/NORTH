import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { unzipSync, strFromU8 } from 'fflate';

try {
  if (pdfjsLib?.GlobalWorkerOptions && pdfWorkerUrl) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
} catch {
  // Worker URL setup fallback handled during getDocument
}

const MAX_TEXT_CHARS = 32000;
const MAX_PDF_PAGES = 50;

function getTauriInvoke() {
  if (typeof window === 'undefined') return null;
  if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
    return window.__TAURI_INTERNALS__.invoke;
  }
  if (window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke;
  }
  return null;
}

function uint8ToBase64(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, sub);
  }
  return btoa(binary);
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function cleanWhitespace(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractPdfDocument(file) {
  const buf = await file.arrayBuffer();
  const data = new Uint8Array(buf);

  // Layer 1: Native pure-Rust PDF text extraction via Tauri (zero WebView2 worker/CSP failures)
  const invoke = getTauriInvoke();
  if (invoke && data.byteLength <= 28 * 1024 * 1024) {
    try {
      const b64 = uint8ToBase64(data);
      const rustText = await invoke('extract_pdf_bytes', { dataBase64: b64 });
      const cleaned = cleanWhitespace(rustText);
      if (cleaned.replace(/\s+/g, '').length >= 40) {
        const truncated = cleaned.length > MAX_TEXT_CHARS;
        return {
          textContent: truncated
            ? `${cleaned.slice(0, MAX_TEXT_CHARS)}\n\n[Catatan sistem: Dokumen PDF cukup panjang; ${MAX_TEXT_CHARS.toLocaleString()} karakter pertama diekstrak secara native agar cepat dianalisis.]`
            : cleaned,
          pageCount: 0,
          renderedImages: [],
        };
      }
    } catch {
      // Fall through to Layer 2 (pdfjs-dist)
    }
  }

  // Layer 2: pdfjs-dist extraction + scanned PDF page rendering
  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data, useSystemFonts: true }).promise;
  } catch {
    pdf = await pdfjsLib.getDocument({ data, disableWorker: true, useSystemFonts: true }).promise;
  }

  const totalPages = pdf.numPages || 0;
  const pagesToRead = Math.min(totalPages, MAX_PDF_PAGES);
  const sections = [];
  let charCount = 0;

  for (let p = 1; p <= pagesToRead; p += 1) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    let lastY = null;
    const parts = [];
    for (const item of tc.items || []) {
      const s = typeof item.str === 'string' ? item.str : '';
      if (!s) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        parts.push('\n');
      } else if (parts.length > 0 && !parts[parts.length - 1].endsWith('\n') && !s.startsWith(' ')) {
        parts.push(' ');
      }
      parts.push(s);
      if (y !== null) lastY = y;
    }
    const pageText = cleanWhitespace(parts.join(''));
    if (pageText) {
      const block = `--- Halaman ${p}/${totalPages} ---\n${pageText}`;
      sections.push(block);
      charCount += block.length;
      if (charCount >= MAX_TEXT_CHARS) break;
    }
  }

  const combined = sections.join('\n\n').slice(0, MAX_TEXT_CHARS);
  const renderedImages = [];

  // If PDF is scanned (almost no selectable text), render first 3 pages as images for multimodal AI
  if (combined.replace(/\s+/g, '').length < 60 && totalPages > 0 && typeof document !== 'undefined') {
    const renderCount = Math.min(3, totalPages);
    for (let p = 1; p <= renderCount; p += 1) {
      try {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 1.4 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        renderedImages.push({
          name: `${file.name} (Hal. ${p})`,
          dataUrl: canvas.toDataURL('image/jpeg', 0.84),
        });
      } catch {
        // Ignore render failure
      }
    }
  }

  const truncatedNote =
    totalPages > pagesToRead || charCount >= MAX_TEXT_CHARS
      ? `\n\n[Catatan sistem: PDF memiliki total ${totalPages} halaman; sebagian isi ditampilkan hingga batas konteks agar tetap cepat.]`
      : '';

  return {
    textContent: combined
      ? `${combined}${truncatedNote}`
      : `[PDF hasil scan (${totalPages} halaman) tanpa teks yang dapat diseleksi. ${renderedImages.length > 0 ? `${renderedImages.length} halaman pertama sudah dikonversi ke gambar untuk dianalisis.` : 'Silakan kirim screenshot halaman yang ingin dibahas.'}]`,
    pageCount: totalPages,
    renderedImages,
  };
}

async function extractOfficeXmlDocument(file, ext) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const entries = unzipSync(buf);
  const chunks = [];

  if (ext === 'docx') {
    const xmlBytes = entries['word/document.xml'];
    if (xmlBytes) {
      const xml = strFromU8(xmlBytes);
      const text = decodeXmlEntities(
        xml
          .replace(/<w:p[^>]*>/g, '\n')
          .replace(/<w:tab[^>]*\/>/g, '\t')
          .replace(/<w:br[^>]*\/>/g, '\n')
          .replace(/<[^>]+>/g, '')
      );
      chunks.push(cleanWhitespace(text));
    }
  } else if (ext === 'pptx') {
    const slideNames = Object.keys(entries)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
        const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
        return na - nb;
      });
    slideNames.slice(0, 40).forEach((name, idx) => {
      const xml = strFromU8(entries[name]);
      const text = decodeXmlEntities(
        xml
          .replace(/<a:p[^>]*>/g, '\n')
          .replace(/<[^>]+>/g, ' ')
      );
      const cleaned = cleanWhitespace(text);
      if (cleaned) chunks.push(`--- Slide ${idx + 1} ---\n${cleaned}`);
    });
  } else if (ext === 'xlsx') {
    const sharedBytes = entries['xl/sharedStrings.xml'];
    if (sharedBytes) {
      const xml = strFromU8(sharedBytes);
      const matches = [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
        decodeXmlEntities(m[1]).trim()
      );
      chunks.push(matches.filter(Boolean).join(' | '));
    }
  }

  const combined = cleanWhitespace(chunks.join('\n\n')).slice(0, MAX_TEXT_CHARS);
  return {
    textContent:
      combined || `[Dokumen ${ext.toUpperCase()} (${file.name}) tidak memiliki teks yang bisa diekstrak.]`,
    pageCount: 0,
    renderedImages: [],
  };
}

/**
 * Extracts readable text (and optional rendered preview images for scanned PDFs)
 * from PDF, DOCX, PPTX, XLSX, and plain-text/code files directly on the user's device.
 */
export async function extractDocumentContent(file) {
  const name = file?.name || 'dokumen';
  const ext = (name.split('.').pop() || '').toLowerCase();
  const mime = (file?.type || '').toLowerCase();

  try {
    if (ext === 'pdf' || mime === 'application/pdf') {
      return await extractPdfDocument(file);
    }
    if (ext === 'docx' || ext === 'pptx' || ext === 'xlsx') {
      return await extractOfficeXmlDocument(file, ext);
    }

    const raw = await file.text();
    if (raw && !raw.includes('\u0000')) {
      return {
        textContent: raw.slice(0, MAX_TEXT_CHARS),
        pageCount: 0,
        renderedImages: [],
      };
    }

    return {
      textContent: `[File biner terlampir: ${name} (${Math.round((file.size || 0) / 1024)} KB) — format ini belum mendukung ekstraksi teks otomatis.]`,
      pageCount: 0,
      renderedImages: [],
    };
  } catch (err) {
    return {
      textContent: `[Gagal mengekstrak teks dari ${name}: ${err?.message || 'file terproteksi atau rusak'}]`,
      pageCount: 0,
      renderedImages: [],
    };
  }
}

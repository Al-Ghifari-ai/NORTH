/**
 * Minimalist Study-Sheet PDF & Markdown Exporter for NORTH v0.7.0.
 * Designed intentionally as a clean, systematic, distraction-free academic study sheet
 * (crisp black-on-white typography, subtle hairline rules, structured numbering — zero AI-slop).
 */

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function markdownToStudyHtml(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inList = false;
  let inOrdered = false;
  let inCode = false;
  let codeBuf = [];

  const closeLists = () => {
    if (inList) { out.push('</ul>'); inList = false; }
    if (inOrdered) { out.push('</ol>'); inOrdered = false; }
  };

  const inlineFormat = (text) => {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (line.trim().startsWith('```')) {
      if (inCode) {
        out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        codeBuf = [];
        inCode = false;
      } else {
        closeLists();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(rawLine);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }
    if (/^---+$/.test(trimmed)) {
      closeLists();
      out.push('<hr />');
      continue;
    }
    const h3 = trimmed.match(/^###\s+(.+)/);
    if (h3) {
      closeLists();
      out.push(`<h3>${inlineFormat(h3[1])}</h3>`);
      continue;
    }
    const h2 = trimmed.match(/^##\s+(.+)/);
    if (h2) {
      closeLists();
      out.push(`<h2>${inlineFormat(h2[1])}</h2>`);
      continue;
    }
    const h1 = trimmed.match(/^#\s+(.+)/);
    if (h1) {
      closeLists();
      out.push(`<h2>${inlineFormat(h1[1])}</h2>`);
      continue;
    }
    const bq = trimmed.match(/^>\s+(.+)/);
    if (bq) {
      closeLists();
      out.push(`<blockquote>${inlineFormat(bq[1])}</blockquote>`);
      continue;
    }
    const ul = trimmed.match(/^[-*•]\s+(.+)/);
    if (ul) {
      if (inOrdered) { out.push('</ol>'); inOrdered = false; }
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inlineFormat(ul[1])}</li>`);
      continue;
    }
    const ol = trimmed.match(/^\d+\.\s+(.+)/);
    if (ol) {
      if (inList) { out.push('</ul>'); inList = false; }
      if (!inOrdered) { out.push('<ol>'); inOrdered = true; }
      out.push(`<li>${inlineFormat(ol[1])}</li>`);
      continue;
    }

    closeLists();
    out.push(`<p>${inlineFormat(trimmed)}</p>`);
  }

  closeLists();
  if (inCode && codeBuf.length) {
    out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  }
  return out.join('\n');
}

export function exportStudySheetMarkdown({ title, topic, content, author }) {
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const md = [
    `# ${title || 'Catatan Belajar'}`,
    '',
    `- **Topik**: ${topic || 'Umum'}`,
    author ? `- **Penyusun**: ${author}` : null,
    `- **Tanggal**: ${dateStr}`,
    '',
    '---',
    '',
    String(content || '').trim(),
    '',
  ]
    .filter((x) => x !== null)
    .join('\n');

  const safeName = (title || 'catatan-belajar')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName || 'catatan-belajar'}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportStudySheetPdf({ title, topic, content, author }) {
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const bodyHtml = markdownToStudyHtml(content);

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title || 'Lembar Catatan Belajar')}</title>
  <style>
    @page {
      size: A4;
      margin: 22mm 20mm 22mm 20mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", Roboto, Helvetica, Arial, sans-serif;
      font-size: 10.5pt;
      line-height: 1.68;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 700px;
      margin: 0 auto;
    }
    .sheet-header {
      border-bottom: 1.5px solid #111827;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .sheet-kicker {
      font-size: 8.5pt;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #6b7280;
      margin-bottom: 5px;
      font-weight: 600;
    }
    .sheet-title {
      margin: 0 0 10px 0;
      font-size: 19pt;
      line-height: 1.24;
      font-weight: 700;
      color: #090d16;
      letter-spacing: -0.02em;
    }
    .sheet-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      font-size: 9pt;
      color: #4b5563;
    }
    .sheet-meta span strong {
      color: #111827;
      font-weight: 600;
    }
    .sheet-body h2 {
      font-size: 12.5pt;
      font-weight: 700;
      color: #090d16;
      margin: 20px 0 8px 0;
      padding-bottom: 4px;
      border-bottom: 1px solid #e5e7eb;
      page-break-after: avoid;
    }
    .sheet-body h3 {
      font-size: 11pt;
      font-weight: 600;
      color: #1f2937;
      margin: 14px 0 6px 0;
      page-break-after: avoid;
    }
    .sheet-body p {
      margin: 0 0 10px 0;
      text-align: left;
    }
    .sheet-body ul,
    .sheet-body ol {
      margin: 0 0 12px 0;
      padding-left: 20px;
    }
    .sheet-body li {
      margin-bottom: 5px;
    }
    .sheet-body blockquote {
      margin: 12px 0;
      padding: 8px 14px;
      border-left: 2.5px solid #111827;
      background: #f9fafb;
      color: #374151;
      font-style: italic;
    }
    .sheet-body code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9.2pt;
      background: #f3f4f6;
      padding: 1px 4px;
      border-radius: 3px;
    }
    .sheet-body pre {
      margin: 12px 0;
      padding: 12px 14px;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 4px;
      overflow-x: auto;
      font-size: 9pt;
      line-height: 1.5;
    }
    .sheet-body pre code {
      background: transparent;
      padding: 0;
    }
    .sheet-body hr {
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 16px 0;
    }
    .sheet-footer {
      margin-top: 28px;
      padding-top: 10px;
      border-top: 1px solid #e5e7eb;
      display: flex;
      justify-content: space-between;
      font-size: 8.5pt;
      color: #6b7280;
    }
    @media screen {
      body { padding: 32px 24px; background: #f3f4f6; }
      .sheet { background: #ffffff; padding: 36px 40px; border: 1px solid #e5e7eb; }
    }
  </style>
</head>
<body>
  <article class="sheet">
    <header class="sheet-header">
      <div class="sheet-kicker">Lembar Catatan Belajar</div>
      <h1 class="sheet-title">${escapeHtml(title || 'Catatan Belajar')}</h1>
      <div class="sheet-meta">
        <span><strong>Topik:</strong> ${escapeHtml(topic || 'Umum')}</span>
        ${author ? `<span><strong>Penyusun:</strong> ${escapeHtml(author)}</span>` : ''}
        <span><strong>Tanggal:</strong> ${escapeHtml(dateStr)}</span>
      </div>
    </header>
    <main class="sheet-body">
      ${bodyHtml}
    </main>
    <footer class="sheet-footer">
      <span>NORTH · Catatan Belajar Terstruktur</span>
      <span>${escapeHtml(dateStr)}</span>
    </footer>
  </article>
</body>
</html>`;

  // Use a hidden print iframe so it works seamlessly inside Tauri WebView2 & WKWebView without popup blockers
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => iframe.remove(), 4000);
    }
  }, 220);
  return true;
}

import React, { useEffect, useMemo, useRef } from 'react';
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import hljs from 'highlight.js';
import 'katex/dist/katex.min.css';

/*
 * NORTH message renderer.
 * - Markdown (headings, lists, tables, quotes, links, code fences) via markdown-it
 * - LaTeX math via KaTeX: $$...$$, \[...\], \(...\) and inline $...$
 * - Code blocks with language label, syntax highlight and copy button
 * - Safe for streaming: raw HTML from the model is disabled, keywords are escaped
 *   first by markdown-it, only our KaTeX output is injected after parsing.
 */

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  typographer: false,
});

// Cegah indentasi 4 spasi dari LLM berubah jadi blok monospace polos yang menjebol kartu
md.disable('code');

const esc = (s) => md.utils.escapeHtml(String(s == null ? '' : s));

function highlightCode(code, lang) {
  const language = String(lang || '').trim().toLowerCase();
  try {
    if (language && hljs.getLanguage(language)) {
      return hljs.highlight(code, { language, ignoreIllegals: true }).value;
    }
    if (!language && code.length < 6000) {
      return hljs.highlightAuto(code).value;
    }
  } catch (e) { /* fall through to escaped text */ }
  return esc(code);
}

md.renderer.rules.fence = (tokens, idx) => {
  const token = tokens[idx];
  const info = token.info ? md.utils.unescapeAll(token.info).trim() : '';
  const lang = info.split(/\s+/)[0] || '';
  const code = token.content.replace(/\n$/, '');
  return (
    '<div class="codeWrap"><div class="codeHead"><span>' + esc(lang || 'kode') + '</span>' +
    '<button type="button" class="copyBtn" aria-label="Salin kode">Salin</button></div>' +
    '<pre><code class="hljs">' + highlightCode(code, lang) + '</code></pre></div>'
  );
};

md.renderer.rules.table_open = () => '<div class="tableWrap"><table>';
md.renderer.rules.table_close = () => '</table></div>';

const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet('target', '_blank');
  tokens[idx].attrSet('rel', 'noopener noreferrer');
  return defaultLinkOpen(tokens, idx, options, env, self);
};

/**
 * Pull TeX spans out before markdown parsing so markdown-it never eats
 * underscores / asterisks / brackets inside formulas.
 */
function protectMath(source) {
  const store = [];
  const put = (tex, display) => {
    const key = '@@NMATH' + store.length + '@@';
    let html = '';
    try {
      html = katex.renderToString(String(tex).trim(), {
        displayMode: display,
        throwOnError: false,
        errorColor: '#b42318',
        strict: 'ignore',
        trust: false,
        output: 'html',
      });
    } catch (e) {
      html = '<code>' + esc(tex) + '</code>';
    }
    store.push(html);
    return key;
  };

  let text = String(source == null ? '' : source);

  // fenced math blocks first: $$...$$ and \[...\]
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (m, tex) => put(tex, true));
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (m, tex) => put(tex, true));
  // inline: \(...\)
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (m, tex) => put(tex, false));
  // inline $...$ — skip currency-like "$5 and $6" by requiring no whitespace at the edges
  text = text.replace(/(^|[^\\$])\$([^\s$][^$\n]*?[^\s$]|[^\s$])\$(?!\d)/g, (m, pre, tex) => pre + put(tex, false));

  return { text, store };
}

export function renderMarkdownToHtml(source) {
  const { text, store } = protectMath(source);
  let html = md.render(text);
  html = html.replace(/@@NMATH(\d+)@@/g, (m, n) => store[Number(n)] || m);
  return html;
}

export default function Markdown({ text, className }) {
  const ref = useRef(null);
  const html = useMemo(() => renderMarkdownToHtml(text || ''), [text]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const onClick = (event) => {
      const btn = event.target.closest && event.target.closest('.copyBtn');
      if (!btn) return;
      const wrap = btn.closest('.codeWrap');
      const code = wrap ? wrap.querySelector('code') : null;
      if (!code) return;
      const value = code.innerText;
      const done = () => {
        const old = btn.textContent;
        btn.textContent = 'Tersalin';
        setTimeout(() => { if (btn) btn.textContent = old; }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done).catch(() => {});
      } else {
        try {
          const ta = document.createElement('textarea');
          ta.value = value; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); document.body.removeChild(ta); done();
        } catch (e) { /* ignore */ }
      }
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [html]);

  return <div ref={ref} className={'md ' + (className || '')} dangerouslySetInnerHTML={{ __html: html }} />;
}

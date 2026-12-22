import React, { useMemo } from 'react';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import katex from 'katex';

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight(str, lang) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="north-code-block"><code class="hljs">${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`;
      } catch {
        // fallback below
      }
    }
    return `<pre class="north-code-block"><code class="hljs">${md.utils.escapeHtml(str)}</code></pre>`;
  },
});

// v0.6.7.5 — link dari jawaban AI dibuka di browser sistem (target _blank),
// bukan menavigasi window aplikasi itu sendiri.
const defaultLinkOpen =
  md.renderer.rules.link_open ||
  ((tokens, idx, opts, env, self) => self.renderToken(tokens, idx, opts));
md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
  tokens[idx].attrSet('target', '_blank');
  tokens[idx].attrSet('rel', 'noreferrer noopener');
  return defaultLinkOpen(tokens, idx, opts, env, self);
};

function renderMathSafe(text) {
  // Replace display math $$...$$
  let out = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
    try {
      return katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false });
    } catch {
      return expr;
    }
  });
  // Replace inline math $...$
  out = out.replace(/(^|[^\\$])\$([^\n$]+?)\$/g, (match, prefix, expr) => {
    try {
      return `${prefix}${katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false })}`;
    } catch {
      return match;
    }
  });
  return out;
}

export default function MarkdownView({ content }) {
  const html = useMemo(() => {
    const safe = typeof content === 'string' ? content : '';
    const rendered = md.render(safe);
    return renderMathSafe(rendered);
  }, [content]);

  return <div className="north-md" dangerouslySetInnerHTML={{ __html: html }} />;
}

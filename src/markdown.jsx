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

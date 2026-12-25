import React from 'react';

// Shows imported HTML descriptions safely: only simple formatting is kept. Attributes (styles,
// links, event handlers) and every other element are dropped, and nothing is injected as raw HTML.
const KEEP = new Set(['p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'br', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'form', 'input', 'button', 'img', 'video']);
const NO_TEXT = new Set(['ul', 'ol', 'table', 'thead', 'tbody', 'tr']); // whitespace here breaks React's nesting rules

const convert = (node, key) => {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return null;
  const tag = node.tagName.toLowerCase();
  if (DROP.has(tag)) return null;
  if (tag === 'br') return <br key={key} />;
  const children = [...node.childNodes]
    .filter(n => !(NO_TEXT.has(tag) && n.nodeType === 3 && !n.textContent.trim()))
    .map(convert);
  if (/^h[1-6]$/.test(tag)) return <h3 key={key}>{children}</h3>;
  if (KEEP.has(tag)) return React.createElement(tag, { key }, ...children);
  return <React.Fragment key={key}>{children}</React.Fragment>;
};

export default function RichText({ html }) {
  const content = React.useMemo(() => {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    return [...doc.body.childNodes].map(convert);
  }, [html]);
  return <div className="rich-text">{content}</div>;
}

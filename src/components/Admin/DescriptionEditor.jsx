import React, { useEffect, useRef, useState } from 'react';
import { Bold, Code, Heading, Italic, List, ListOrdered } from 'lucide-react';

// Only what the website shows (see Storefront/RichText.jsx). Everything else is reduced to its text.
const KEEP = new Set(['P', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'BR', 'H3', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'FORM', 'INPUT', 'BUTTON', 'IMG', 'VIDEO', 'META', 'LINK', 'TITLE']);

/** HTML or plain text -> HTML with simple formatting only, without any attributes. */
function clean(html) {
  const text = String(html || '');
  const source = new DOMParser().parseFromString(/<[a-z][^>]*>/i.test(text) ? text : text.split(/\n{2,}/).map(t => `<p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`).join(''), 'text/html');
  const out = document.implementation.createHTMLDocument('');
  const copy = (from, to) => from.childNodes.forEach(node => {
    if (node.nodeType === 3) { to.append(node.textContent); return; }
    const tag = node.nodeType === 1 && node.tagName.toUpperCase();
    if (!tag || DROP.has(tag)) return;
    const name = /^H[1-6]$/.test(tag) ? 'H3' : tag === 'DIV' && !node.querySelector('p,div,ul,ol,table,h1,h2,h3,h4,h5,h6') ? 'P' : tag;
    if (!KEEP.has(name)) return copy(node, to);
    const element = out.createElement(name);
    copy(node, element);
    to.append(element);
  });
  copy(source.body, out.body);
  return out.body.innerHTML;
}

/** The product description as it will look, with a few formatting buttons. Nothing changes until someone types. */
export default function DescriptionEditor({ value, onChange, label }) {
  const box = useRef(null);
  const sent = useRef(null); // the last text this editor passed on
  const [asCode, setAsCode] = useState(false);

  useEffect(() => {
    if (!asCode && box.current && value !== sent.current) box.current.innerHTML = clean(value);
  }, [value, asCode]);

  const changed = () => {
    const html = box.current.textContent.trim() ? clean(box.current.innerHTML) : '';
    sent.current = html;
    onChange(html);
  };
  const format = (command, argument) => {
    box.current.focus();
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(command, false, argument);
    changed();
  };
  const heading = () => format('formatBlock', document.queryCommandValue('formatBlock').toLowerCase() === 'h3' ? 'p' : 'h3');
  const button = (Icon, name, action) => <button type="button" title={name} aria-label={name} disabled={asCode} onMouseDown={(e) => e.preventDefault()} onClick={action}><Icon size={16} /></button>;

  return (
    <div className="description-editor">
      <div className="description-tools" role="toolbar" aria-label="Formatting">
        {button(Heading, 'Heading', heading)}
        {button(Bold, 'Bold', () => format('bold'))}
        {button(Italic, 'Italic', () => format('italic'))}
        {button(List, 'Bullet points', () => format('insertUnorderedList'))}
        {button(ListOrdered, 'Numbered list', () => format('insertOrderedList'))}
        <button type="button" className="code" aria-pressed={asCode} title="Show the HTML code" onClick={() => { sent.current = null; setAsCode(c => !c); }}><Code size={16} /> HTML</button>
      </div>
      {asCode
        ? <textarea aria-label={`${label}, HTML code`} value={value} onChange={(e) => onChange(e.target.value)} />
        : <div ref={box} className="rich-text" role="textbox" aria-multiline="true" aria-label={label} contentEditable suppressContentEditableWarning onInput={changed}
          onPaste={(e) => {
            e.preventDefault();
            const html = e.clipboardData.getData('text/html');
            document.execCommand('insertHTML', false, clean(html || e.clipboardData.getData('text/plain')));
          }} />}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const PAGE = '<!doctype html><html lang="en" class="storefront"><head><meta name="viewport" content="width=device-width"></head><body></body></html>';

/**
 * Shows part of the app in a frame of its own, so the page inside is as wide as a real phone or
 * computer screen and its styles follow that width. The frame is shrunk to fit the space.
 * With `src` it holds that page of the website instead.
 * `goTo`: { area, at } scrolls to what has data-edit={area}; a new `at` scrolls again.
 */
export default function PreviewFrame({ width, goTo, src, children }) {
  const box = useRef(null);
  const frame = useRef(null);
  const [body, setBody] = useState(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSpace({ width: e.contentRect.width, height: e.contentRect.height }));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  // The frame uses this page's styles, also ones added later
  useEffect(() => {
    if (!body) return;
    const head = body.ownerDocument.head;
    const copy = () => {
      head.querySelectorAll('[data-copied]').forEach(e => e.remove());
      document.querySelectorAll('head style, head link[rel="stylesheet"]').forEach(e => {
        const twin = body.ownerDocument.importNode(e, true);
        twin.dataset.copied = '';
        head.append(twin);
      });
    };
    copy();
    const watch = new MutationObserver((list) => {
      if (list.some(m => [...m.addedNodes, m.target].some(n => /^(STYLE|LINK)$/.test(n.nodeName)))) copy();
    });
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [body]);

  useEffect(() => {
    if (!body || !goTo?.area) return;
    const timer = setTimeout(() => {
      const target = body.querySelector(`[data-edit="${CSS.escape(goTo.area)}"]`);
      const view = body.ownerDocument.defaultView;
      if (!target || !view) return;
      const spot = target.getBoundingClientRect();
      if (spot.top < 0 || spot.bottom > view.innerHeight) view.scrollBy({ top: spot.top - Math.max(40, (view.innerHeight - spot.height) / 2), behavior: 'smooth' });
    }, 60);
    return () => clearTimeout(timer);
  }, [body, goTo]);

  const scale = space.width ? Math.min(1, space.width / width) : 1;
  return (
    <div className="preview-box" ref={box}>
      <iframe ref={frame} title="Preview of the website" {...(src ? { src } : { srcDoc: PAGE, onLoad: () => setBody(frame.current.contentDocument.body) })}
        style={{ width, height: space.height / scale, transform: `scale(${scale})`, marginRight: -(width * (1 - scale)) }} />
      {body && createPortal(children, body)}
    </div>
  );
}

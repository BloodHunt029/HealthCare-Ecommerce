import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { imageUrl } from '../../catalog';

/** Photos side by side: swipe on a phone, arrows on a computer. The scroll position decides which one is current. */
function Strip({ photos, title, width, index, onIndex, stripRef, onOpen, onBroken }) {
  const [zoom, setZoom] = useState(null); // where the mouse is over the photo, in %
  const show = (i) => stripRef.current.scrollTo({ left: i * stripRef.current.clientWidth, behavior: 'smooth' });
  const followMouse = (e) => {
    if (!onOpen || !window.matchMedia('(hover: hover)').matches) return;
    const box = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
  };

  return (
    <div className="gallery-view">
      <div ref={stripRef} className="gallery-strip" onScroll={(e) => onIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {photos.map((src, i) => {
          const img = (
            <img src={imageUrl(src, width)} alt={photos.length > 1 ? `${title}, photo ${i + 1} of ${photos.length}` : title}
              loading={Math.abs(i - index) > 1 ? 'lazy' : 'eager'} onError={() => onBroken(src)}
              style={zoom && i === index ? { transform: 'scale(2.2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
          );
          return onOpen
            ? <button key={src} type="button" className="gallery-slide" tabIndex={i === index ? 0 : -1} aria-label={`View photo ${i + 1} full screen`}
                onMouseMove={followMouse} onMouseLeave={() => setZoom(null)} onClick={() => { setZoom(null); onOpen(); }}>{img}</button>
            : <div key={src} className="gallery-slide">{img}</div>;
        })}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="gallery-arrow previous" aria-label="Previous photo" disabled={index === 0} onClick={() => show(index - 1)}><ChevronLeft size={22} aria-hidden="true" /></button>
          <button type="button" className="gallery-arrow next" aria-label="Next photo" disabled={index >= photos.length - 1} onClick={() => show(index + 1)}><ChevronRight size={22} aria-hidden="true" /></button>
          <span className="gallery-count" aria-live="polite">{index + 1} / {photos.length}</span>
        </>
      )}
    </div>
  );
}

export default function ProductGallery({ images, title }) {
  const [broken, setBroken] = useState([]);
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const strip = useRef(null);
  const bigStrip = useRef(null);
  const dialog = useRef(null);

  const photos = [...new Set(images)].filter(src => src && !broken.includes(src));
  const index = Math.min(current, Math.max(0, photos.length - 1));
  const jump = (ref, i) => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: 'instant' });

  useEffect(() => {
    if (!open) return;
    dialog.current.showModal();
    jump(bigStrip, index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (photos.length === 0) return <div className="gallery"><div className="gallery-view gallery-none">Photo coming soon</div></div>;

  const onBroken = (src) => setBroken(list => [...list, src]);
  const shared = { photos, title, index, onIndex: setCurrent, onBroken };

  return (
    <div className="gallery">
      <Strip {...shared} width={1000} stripRef={strip} onOpen={() => setOpen(true)} />
      {photos.length > 1 && (
        <div className="gallery-thumbs">
          {photos.map((src, i) => (
            <button key={src} type="button" className={i === index ? 'active' : ''} aria-label={`Show photo ${i + 1}`} aria-current={i === index} onClick={() => jump(strip, i)}>
              <img src={imageUrl(src, 150)} alt="" width="60" height="60" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <div className="gallery-hint"><Expand size={14} aria-hidden="true" /> {photos.length > 1 ? 'Swipe or click a photo to see it larger' : 'Click the photo to see it larger'}</div>
      {open && (
        <dialog ref={dialog} className="gallery-full" aria-label={`Photos of ${title}`} onClose={() => { setOpen(false); jump(strip, index); }}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (step) { e.preventDefault(); jump(bigStrip, Math.min(photos.length - 1, Math.max(0, index + step))); }
          }}>
          <button type="button" className="gallery-close" aria-label="Close photos" onClick={() => dialog.current.close()}><X size={24} aria-hidden="true" /></button>
          <Strip {...shared} width={1600} stripRef={bigStrip} />
        </dialog>
      )}
    </div>
  );
}

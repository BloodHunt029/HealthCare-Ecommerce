import React, { useContext, useEffect, useRef, useState } from 'react';
import { MessageCircle, MessageSquare, Phone, PhoneCall, X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { phoneHref, productQuestion, whatsappHref } from '../../contact';
import RequestCallbackWidget from './RequestCallbackWidget';

/** One floating button for WhatsApp, a phone call or a callback, so it covers less of the page. */
export default function HelpButton({ product }) {
  const { storeSettings } = useContext(AppContext);
  const [open, setOpen] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const message = product ? productQuestion(product) : 'Hello, I have an equipment inquiry.';

  return (
    <>
      <div className="help-fab" ref={box}>
        {open && (
          <div className="help-fab-menu" id="help-menu">
            <a href={whatsappHref(storeSettings, message)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
              <MessageSquare size={18} aria-hidden="true" /> WhatsApp us
            </a>
            <a href={phoneHref(storeSettings)} onClick={() => setOpen(false)}>
              <Phone size={18} aria-hidden="true" /> Call {storeSettings?.storePhone}
            </a>
            <button type="button" onClick={() => { setOpen(false); setCallbackOpen(true); }}>
              <PhoneCall size={18} aria-hidden="true" /> Request a callback
            </button>
          </div>
        )}
        <button ref={button} type="button" className="help-fab-toggle" aria-expanded={open} aria-controls="help-menu" aria-label={open ? 'Close help' : 'Need help?'} onClick={() => setOpen(o => !o)}>
          {open ? <X size={22} aria-hidden="true" /> : <MessageCircle size={22} aria-hidden="true" />}
          <span>{open ? 'Close' : 'Need help?'}</span>
        </button>
      </div>
      <RequestCallbackWidget isOpen={callbackOpen} setIsOpen={setCallbackOpen} />
    </>
  );
}

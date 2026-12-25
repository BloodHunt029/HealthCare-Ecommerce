import React, { useContext } from 'react';
import { MessageSquare, Phone } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { phoneHref, whatsappHref } from '../../contact';

export default function ContactButtons({ message }) {
  const { storeSettings } = useContext(AppContext);
  return (
    <div className="contact-buttons">
      <a className="btn btn-primary" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, message)}>
        <MessageSquare size={18} aria-hidden="true" /> WhatsApp us
      </a>
      <a className="btn btn-outline" href={phoneHref(storeSettings)}>
        <Phone size={18} aria-hidden="true" /> Call {storeSettings?.storePhone}
      </a>
    </div>
  );
}

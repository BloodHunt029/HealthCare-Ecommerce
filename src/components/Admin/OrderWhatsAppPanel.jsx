import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { isPickup } from '../../orders';
import { buildOrderMessage, messageTypes, suggestedMessageType, whatsappLink } from '../../whatsappMessages';
import { MessageCircle, Truck } from 'lucide-react';

// Courier details + a WhatsApp message staff can check, edit and send from their own WhatsApp
export default function OrderWhatsAppPanel({ order }) {
  const { storeSettings, updateOrderShipping, logOrderMessage, showToast } = useContext(AppContext);

  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl || '');
  const [type, setType] = useState(() => suggestedMessageType(order));
  const [text, setText] = useState('');

  // Switching to another order resets the form
  useEffect(() => {
    setCourierName(order.courierName || '');
    setTrackingNumber(order.trackingNumber || '');
    setTrackingUrl(order.trackingUrl || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  // Offer the message for the order's new status, e.g. right after it is marked as shipped
  useEffect(() => {
    setType(suggestedMessageType(order));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id, order.status, order.paymentStatus]);

  // Rebuild the message when the type, order or typed courier details change
  useEffect(() => {
    setText(buildOrderMessage({ ...order, courierName, trackingNumber, trackingUrl }, type, storeSettings));
  }, [order, type, courierName, trackingNumber, trackingUrl, storeSettings]);

  const courierChanged = courierName !== (order.courierName || '')
    || trackingNumber !== (order.trackingNumber || '')
    || trackingUrl !== (order.trackingUrl || '');

  const saveCourier = () => {
    if (trackingUrl && !/^https?:\/\//i.test(trackingUrl.trim())) {
      showToast('Error: the courier tracking link must start with https://', 'error');
      return;
    }
    updateOrderShipping(order.id, { courierName, trackingNumber, trackingUrl });
    showToast('Courier details saved.');
  };

  const link = whatsappLink(order.customerPhone, text);

  const openWhatsApp = () => {
    if (!link) return;
    if (courierChanged) updateOrderShipping(order.id, { courierName, trackingNumber, trackingUrl });
    window.open(link, '_blank', 'noopener');
    logOrderMessage(order.id, messageTypes(order)[type] || type);
  };

  const label = { display: 'block', fontSize: '0.72rem', fontWeight: '700', color: 'hsl(var(--text-muted))', marginBottom: '0.2rem' };
  const input = { padding: '0.35rem 0.5rem', fontSize: '0.8rem' };

  return (
    <div style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem', marginBottom: '1.25rem' }}>
      {!isPickup(order) && <>
      <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '700', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <Truck size={14} /> COURIER DETAILS
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <div>
          <label style={label}>Courier</label>
          <input className="form-input" style={input} value={courierName} onChange={e => setCourierName(e.target.value)} placeholder="e.g. DTDC, Own delivery" maxLength={80} />
        </div>
        <div>
          <label style={label}>Tracking number</label>
          <input className="form-input" style={input} value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} placeholder="AWB / consignment no." maxLength={80} />
        </div>
      </div>
      <label style={label}>Courier tracking link (optional)</label>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <input className="form-input" style={{ ...input, flex: 1 }} value={trackingUrl} onChange={e => setTrackingUrl(e.target.value)} placeholder="https://…" maxLength={500} />
        <button type="button" className="btn btn-outline btn-sm" onClick={saveCourier} disabled={!courierChanged}>Save</button>
      </div>
      </>}

      <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '700', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <MessageCircle size={14} /> WHATSAPP THE CUSTOMER
      </div>
      <select className="form-input" style={{ ...input, marginBottom: '0.5rem', width: '100%' }} value={type} onChange={e => setType(e.target.value)}>
        {Object.entries(messageTypes(order)).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
      {type === 'shipped' && !isPickup(order) && !courierName && !trackingNumber && (
        <div style={{ fontSize: '0.72rem', color: '#b45309', marginBottom: '0.4rem' }}>Add the courier and tracking number above so the customer can follow the parcel.</div>
      )}
      <textarea
        className="form-input"
        value={text}
        onChange={e => setText(e.target.value)}
        rows={8}
        style={{ ...input, width: '100%', fontFamily: 'inherit', lineHeight: 1.45, resize: 'vertical', marginBottom: '0.5rem' }}
      />
      <button
        type="button"
        className="btn btn-sm"
        onClick={openWhatsApp}
        disabled={!link}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', backgroundColor: '#16a34a', color: 'white', fontWeight: '700', border: 'none' }}
      >
        <MessageCircle size={14} /> Open in WhatsApp
      </button>
      <div style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))', marginTop: '0.35rem' }}>
        {link
          ? 'Opens WhatsApp with this message filled in. Check it and press Send there.'
          : 'This order has no valid mobile number.'}
      </div>
    </div>
  );
}

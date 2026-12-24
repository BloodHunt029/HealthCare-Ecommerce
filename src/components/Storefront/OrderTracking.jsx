import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { callFunction } from '../../config/firebase';
import { PackageSearch, CheckCircle2, Circle, XCircle, Truck, Home, ClipboardCheck, ShoppingBag } from 'lucide-react';

const STEP_INFO = {
  placed: { label: 'Order placed', icon: ShoppingBag },
  confirmed: { label: 'Confirmed', icon: ClipboardCheck },
  shipped: { label: 'Shipped', icon: Truck },
  delivered: { label: 'Delivered', icon: Home }
};
const PAYMENT_LABELS = {
  paid: 'Paid', pending: 'Payment due on delivery', awaiting_payment: 'Not paid yet', failed: 'Payment failed',
  expired: 'Payment not completed', refunded: 'Refunded', partially_refunded: 'Partly refunded'
};

export default function OrderTracking({ initialOrderId = '', onOrderIdChange }) {
  const { storeSettings, myOrders } = useContext(AppContext);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Fill the phone in when this device placed the order, so the customer can track it in one click
  useEffect(() => {
    setOrderId(initialOrderId);
    const own = (myOrders || []).find(o => String(o.id).toUpperCase() === String(initialOrderId).toUpperCase());
    if (own?.customerPhone) setPhone(own.customerPhone);
  }, [initialOrderId, myOrders]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const view = await callFunction('trackOrder', { orderId: orderId.trim(), phone: phone.trim() });
      setResult(view);
      onOrderIdChange?.(view.id);
    } catch (err) {
      if (err?.code === 'functions/not-found') setError('No order matches that order number and phone number. Check both and try again.');
      else if (err?.code === 'functions/unauthenticated') setError('Security check failed. Please refresh the page and try again.');
      else if (err?.code === 'functions/invalid-argument') setError(err.message);
      else setError('Could not look up the order right now. Please try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  const stageIndex = result ? result.steps.indexOf(result.stage) : -1;
  const helpline = storeSettings?.storePhone;

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', padding: '2.5rem 1.5rem', flex: 1, width: '100%' }} className="animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
        <PackageSearch size={28} style={{ color: 'hsl(var(--primary))' }} />
        <h1 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0 }}>Track your order</h1>
      </div>
      <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
        Enter your order number (for example AC-10001) and the mobile number you used at checkout.
      </p>

      <form onSubmit={handleSubmit} className="card" style={{ padding: '1.25rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', alignItems: 'end' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="track-id">Order number</label>
          <input id="track-id" className="form-input" value={orderId} onChange={e => setOrderId(e.target.value)} placeholder="AC-10001" required maxLength={40} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="track-phone">Mobile number</label>
          <input id="track-phone" className="form-input" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="9840123456" required maxLength={20} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ padding: '0.65rem 1.25rem', fontWeight: '700' }}>
          {busy ? 'Checking…' : 'Track order'}
        </button>
      </form>

      {error && (
        <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', borderRadius: '8px', backgroundColor: 'hsl(var(--destructive-bg, 0 86% 97%))', color: 'hsl(var(--destructive, 0 72% 51%))', fontSize: '0.88rem' }}>
          {error}
        </div>
      )}

      {result && (
        <div className="card" style={{ marginTop: '1.5rem', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', borderBottom: '1px solid hsl(var(--border))', paddingBottom: '0.85rem', marginBottom: '1.25rem' }}>
            <div>
              <div style={{ fontWeight: '800', fontSize: '1.1rem' }}>Order #{result.id}</div>
              <div style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))' }}>
                {result.customerName}{result.date ? ` · placed ${result.date}` : ''}
                {result.deliveryCity ? ` · delivering to ${result.deliveryCity}${result.deliveryPincode ? ` ${result.deliveryPincode}` : ''}` : ''}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: '800' }}>₹{Number(result.total || 0).toLocaleString('en-IN')}</div>
              <div style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))' }}>{PAYMENT_LABELS[result.paymentStatus] || result.paymentStatus}</div>
            </div>
          </div>

          {result.stage === 'cancelled' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'hsl(var(--destructive, 0 72% 51%))', fontWeight: '700', marginBottom: '1.25rem' }}>
              <XCircle size={20} /> This order was cancelled{result.cancelReason ? ` (${result.cancelReason.toLowerCase()})` : ''}.
            </div>
          ) : (
            <ol style={{ listStyle: 'none', padding: 0, margin: '0 0 1.5rem', display: 'grid', gridTemplateColumns: `repeat(${result.steps.length}, 1fr)`, gap: '0.5rem' }}>
              {result.steps.map((step, i) => {
                const done = i <= stageIndex;
                const Icon = STEP_INFO[step]?.icon || Circle;
                return (
                  <li key={step} style={{ textAlign: 'center', position: 'relative' }}>
                    <div style={{ width: '40px', height: '40px', margin: '0 auto 0.4rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      backgroundColor: done ? 'hsl(var(--primary))' : 'hsl(var(--secondary))', color: done ? 'white' : 'hsl(var(--text-muted))' }}>
                      {done && i < stageIndex ? <CheckCircle2 size={20} /> : <Icon size={18} />}
                    </div>
                    <div style={{ fontSize: '0.78rem', fontWeight: done ? '700' : '500', color: done ? 'hsl(var(--text-main))' : 'hsl(var(--text-muted))' }}>
                      {STEP_INFO[step]?.label || step}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <h3 style={{ fontSize: '0.9rem', fontWeight: '800', margin: '0 0 0.5rem' }}>Items</h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.85rem' }}>
            {result.items.map((item, i) => (
              <li key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                <span>{item.title}{item.variant ? ` (${item.variant})` : ''}</span>
                <span style={{ color: 'hsl(var(--text-muted))' }}>× {item.qty}</span>
              </li>
            ))}
          </ul>
          {result.invoiceNumber && (
            <p style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', margin: '1rem 0 0' }}>Invoice {result.invoiceNumber}</p>
          )}
        </div>
      )}

      {helpline && (
        <p style={{ fontSize: '0.82rem', color: 'hsl(var(--text-muted))', marginTop: '1.5rem' }}>
          Questions about your order? Call us on <a href={`tel:${String(helpline).replace(/\s/g, '')}`}>{helpline}</a>.
        </p>
      )}
    </div>
  );
}

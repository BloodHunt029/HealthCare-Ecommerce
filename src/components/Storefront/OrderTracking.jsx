import React, { useContext, useEffect, useState } from 'react';
import { Check, XCircle } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { callFunction } from '../../config/firebase';
import { formatPrice } from '../../catalog';
import { mobileNumber } from '../../cart';
import { ORDER_STEPS, isPickup, stageLabel, orderDate, orderStage, paymentLabel, sameOrderId } from '../../orders';
import Field from './Field';
import ContactButtons from './ContactButtons';

function OrderProgress({ order }) {
  const stage = orderStage(order);
  if (stage === 'cancelled') {
    return <p className="order-cancelled"><XCircle size={20} aria-hidden="true" /> This order was cancelled.{order.paymentStatus === 'expired' && ' The payment was not completed.'}</p>;
  }
  const current = ORDER_STEPS.indexOf(stage);
  return (
    <ol className="order-steps">
      {ORDER_STEPS.map((step, i) => (
        <li key={step} className={i <= current ? 'done' : ''} aria-current={i === current ? 'step' : undefined}>
          <span className="order-step-dot">{i <= current && <Check size={16} aria-hidden="true" />}</span>
          {stageLabel(order, step)}
        </li>
      ))}
    </ol>
  );
}

function OrderStatus({ order }) {
  const city = order.deliveryCity || order.shippingAddress?.city;
  const pickupAddress = isPickup(order) && (order.pickupAddress || order.shippingAddress?.address);
  const pincode = order.deliveryPincode || order.shippingAddress?.pincode;
  return (
    <section className="panel" aria-label={`Order ${order.id}`}>
      <div className="order-head">
        <div>
          <h2>Order {order.id}</h2>
          <p>{[orderDate(order) && `Placed ${orderDate(order)}`, pickupAddress ? `Collect from ${pickupAddress}` : city && `Delivering to ${city} ${pincode || ''}`.trim()].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="order-head-total"><strong>{formatPrice(order.total)}</strong><p>{paymentLabel(order)}</p></div>
      </div>
      <OrderProgress order={order} />
      <ul className="order-items">
        {(order.items || []).map((item, i) => (
          <li key={i}><span>{item.title}{item.variant ? ` (${item.variant})` : ''}</span><span>× {item.qty}</span></li>
        ))}
      </ul>
    </section>
  );
}

export default function OrderTracking({ initialOrderId = '', onOrderIdChange }) {
  const { myOrders, authUser } = useContext(AppContext);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [phone, setPhone] = useState('');
  const [found, setFound] = useState(null);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null); // { message, offerHelp }
  const [busy, setBusy] = useState(false);

  const own = (myOrders || []).find(o => sameOrderId(o.id, initialOrderId));
  // Signed-in customers' orders update live. A guest's copy on this device doesn't, so it is only
  // used to fill in the phone number.
  const order = authUser && own ? own : found;

  useEffect(() => {
    setOrderId(initialOrderId);
    setFound(f => (sameOrderId(f?.id, initialOrderId) ? f : null));
  }, [initialOrderId]);
  useEffect(() => {
    if (own?.customerPhone) setPhone(p => p || own.customerPhone);
  }, [own?.customerPhone]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const id = orderId.trim().replace(/^#/, '').toUpperCase();
    const problems = {
      ...(/^[A-Z0-9-]{3,40}$/.test(id) ? {} : { orderId: 'Enter the order number, for example AC-10001.' }),
      ...(mobileNumber(phone) ? {} : { phone: 'Enter the 10-digit mobile number used for the order.' })
    };
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length) {
      document.getElementById(problems.orderId ? 'track-id' : 'track-phone')?.focus();
      return;
    }
    if (authUser && (myOrders || []).some(o => sameOrderId(o.id, id))) {
      onOrderIdChange?.(id);
      return;
    }
    setFound(null);
    setBusy(true);
    try {
      const view = await callFunction('trackOrder', { orderId: id, phone: mobileNumber(phone) });
      setFound(view);
      onOrderIdChange?.(view.id);
    } catch (err) {
      // An undeployed function also answers "not found", but without the server's own sentence
      if (err?.code === 'functions/not-found' && /order/i.test(err.message || '')) setFailure({ message: 'No order matches that order number and mobile number. Check both and try again.' });
      else if (err?.code === 'functions/unauthenticated') setFailure({ message: 'Our security check could not confirm this browser. Refresh the page and try again.' });
      else setFailure({ message: 'We could not look up your order just now. Message or call us and we will check it for you.', offerHelp: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="narrow-page">
      <h1>Track your order</h1>
      {order && <OrderStatus order={order} />}
      <form onSubmit={submit} noValidate className="panel">
        {order && <h2>Track another order</h2>}
        <div className="field-row">
          <Field id="track-id" label="Order number" placeholder="AC-10001" maxLength={40} autoCapitalize="characters" value={orderId} error={errors.orderId}
            onChange={e => { setOrderId(e.target.value); setErrors(({ orderId: _o, ...rest }) => rest); }} />
          <Field id="track-phone" label="Mobile number used for the order" type="tel" autoComplete="tel" maxLength={20} value={phone} error={errors.phone}
            onChange={e => { setPhone(e.target.value); setErrors(({ phone: _p, ...rest }) => rest); }} />
        </div>
        {failure && (
          <div className="checkout-failure" role="alert">
            <p>{failure.message}</p>
            {failure.offerHelp && <ContactButtons message={`Hello, please check the status of my order ${orderId.trim().toUpperCase()}.`} />}
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Checking…' : 'Track order'}</button>
      </form>
      {!failure?.offerHelp && (
        <div className="page-help">
          <p>Can't find your order number?</p>
          <ContactButtons message="Hello, I need help finding my order." />
        </div>
      )}
    </div>
  );
}

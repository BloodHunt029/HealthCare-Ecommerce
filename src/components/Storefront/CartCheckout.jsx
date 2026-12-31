import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ShoppingBag, Trash2, ArrowRight, CheckCircle2, X, MessageSquare, Store, Truck, Printer, Minus, Plus, Phone, Lock } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { trackItems } from '../../tracking';
import { callFunction } from '../../config/firebase';
import { formatPrice } from '../../catalog';
import { cartLines, cartTotals, checkoutErrors, couponProblem, mobileNumber, paymentMethods, pickupPlace, storeUpiId } from '../../cart';
import { isPickup } from '../../orders';
import { phoneHref, whatsappHref } from '../../contact';
import Field from './Field';
import ProductPhoto from './ProductPhoto';

function useCart() {
  const { cart, storeProducts, catalogSettled } = useContext(AppContext);
  return useMemo(() => cartLines(cart, storeProducts, catalogSettled), [cart, storeProducts, catalogSettled]);
}

function CartLines({ lines, disabled = false }) {
  const { updateCartQty, removeFromCart } = useContext(AppContext);
  return (
    <ul className="cart-lines">
      {lines.map(line => (
        <li key={line.key}>
          <ProductPhoto src={line.image} size={64} />
          <div className="cart-line-main">
            <div className="cart-line-title">{line.title}</div>
            {line.variant && <div className="cart-line-note">{line.optionName}: {line.variant}</div>}
            <div className="cart-line-note">{line.price < line.fullPrice && <s>{formatPrice(line.fullPrice)}</s>} {formatPrice(line.price)} each{line.price < line.fullPrice && <span className="cart-line-saving"> (quantity price)</span>}</div>
            {line.nextPrice && <div className="cart-line-note cart-line-saving">Add {line.nextPrice.more} more to pay {formatPrice(line.nextPrice.price)} each.</div>}
            {line.backorder && <div className="cart-line-note">On backorder: we will confirm the delivery date.</div>}
            {line.problem && <div className="field-error">{line.problem}</div>}
            <div className="cart-line-actions">
              <div className="qty-stepper">
                <button type="button" aria-label={`One less ${line.title}`} disabled={disabled || line.qty <= 1} onClick={() => updateCartQty(line.key, line.qty - 1)}><Minus size={16} /></button>
                <span aria-label="Quantity">{line.qty}</span>
                <button type="button" aria-label={`One more ${line.title}`} disabled={disabled || line.qty >= line.max} onClick={() => updateCartQty(line.key, line.qty + 1)}><Plus size={16} /></button>
              </div>
              <button type="button" className="icon-button" aria-label={`Remove ${line.title}`} disabled={disabled} onClick={() => removeFromCart(line.key)}><Trash2 size={18} /></button>
              <strong className="cart-line-total">{formatPrice(line.lineTotal)}</strong>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Totals({ totals, coupon, pickup = false }) {
  return (
    <dl className="cart-totals">
      <div><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
      {totals.discount > 0 && <div className="saving"><dt>Discount ({coupon.code})</dt><dd>−{formatPrice(totals.discount)}</dd></div>}
      <div><dt>{pickup ? 'Store pickup' : 'Delivery'}</dt><dd>{totals.shipping === 0 ? 'Free' : formatPrice(totals.shipping)}</dd></div>
      <div className="grand"><dt>Total</dt><dd>{formatPrice(totals.total)}</dd></div>
    </dl>
  );
}

export function CartDrawer({ isOpen, toggleCartOpen, setActiveTab, setSelectedProductId }) {
  const { storeSettings } = useContext(AppContext);
  const lines = useCart();
  const totals = cartTotals(lines, storeSettings, null);
  const panelRef = useRef(null);
  const closeRef = useRef(toggleCartOpen);
  closeRef.current = toggleCartOpen;

  // While open: focus the panel, close on Escape, keep the page behind still
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    panelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key !== 'Tab') return;
      const items = [...panelRef.current.querySelectorAll('button:not(:disabled), a[href]')];
      if (!items.length) return;
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || document.activeElement === panelRef.current && e.shiftKey) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const go = (tab) => {
    toggleCartOpen();
    if (tab === 'catalog') setSelectedProductId?.(null);
    setActiveTab(tab);
  };

  return (
    <div className="cart-overlay" onClick={toggleCartOpen}>
      <div className="cart-drawer" role="dialog" aria-modal="true" aria-label="Your cart" tabIndex={-1} ref={panelRef} onClick={(e) => e.stopPropagation()}>
        <div className="cart-drawer-head">
          <h2>Your cart{count > 0 && ` (${count})`}</h2>
          <button type="button" className="icon-button" aria-label="Close cart" onClick={toggleCartOpen}><X size={22} /></button>
        </div>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <ShoppingBag size={44} aria-hidden="true" />
            <p>Your cart is empty.</p>
            <button type="button" className="btn btn-primary" onClick={() => go('catalog')}>Browse products</button>
          </div>
        ) : (
          <>
            <div className="cart-drawer-lines"><CartLines lines={lines} /></div>
            <div className="cart-drawer-foot">
              {totals.toFreeShipping > 0 && <p className="cart-hint">Add {formatPrice(totals.toFreeShipping)} more for free delivery.</p>}
              <Totals totals={totals} />
              <button type="button" className="btn btn-primary btn-wide" onClick={() => go('checkout')}>
                Checkout <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const loadRazorpay = () => new Promise((resolve) => {
  if (window.Razorpay) return resolve(true);
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

export function Checkout({ setActiveTab, onNavigate }) {
  const {
    cart, clearCart, recordPlacedOrder, discounts, storeSettings, showToast,
    authUser, customerProfile, userAddresses, addUserAddress
  } = useContext(AppContext);
  const lines = useCart();

  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', pincode: '', pickup: false, gst: false, gstCompany: '', gstNumber: '', note: '' });
  const [errors, setErrors] = useState({});
  const [chosenMethod, setChosenMethod] = useState(null);
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null); // { message, offerHelp }
  const [placedOrder, setPlacedOrder] = useState(null); // the order as confirmed by the server
  const [pendingPayment, setPendingPayment] = useState(null); // Razorpay order awaiting payment
  const [saveAddress, setSaveAddress] = useState(true);
  const formRef = useRef(null);

  const pickupFrom = pickupPlace(storeSettings);
  const pickup = form.pickup && !!pickupFrom; // staff may switch it off while someone is checking out
  const methods = paymentMethods(storeSettings, pickup);
  const paymentMethod = methods.some(m => m.id === chosenMethod) ? chosenMethod : methods[0]?.id;
  const totals = cartTotals(lines, storeSettings, coupon, pickup);
  const couponNow = coupon ? couponProblem(coupon, totals.subtotal) : null; // e.g. cart dropped below the minimum
  const cartProblem = lines.some(l => l.problem);

  // Signed-in customers: fill empty fields from the profile and default address (once)
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefilledRef.current || !authUser || (!customerProfile && !authUser.email)) return;
    prefilledRef.current = true;
    const addr = (userAddresses || []).find(a => a.isDefault) || (userAddresses || [])[0];
    setForm(f => ({
      ...f,
      name: f.name || addr?.name || customerProfile?.name || authUser.displayName || '',
      phone: f.phone || addr?.phone || customerProfile?.phone || '',
      email: f.email || authUser.email || '',
      address: f.address || addr?.address || '',
      city: f.city || addr?.city || '',
      pincode: f.pincode || addr?.pincode || ''
    }));
    if (addr) setSaveAddress(false);
  }, [authUser, customerProfile, userAddresses]);

  const set = (field) => (e) => {
    let value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (field === 'pincode') value = value.replace(/\D/g, '').slice(0, 6);
    if (field === 'gstNumber') value = value.toUpperCase();
    setForm(f => ({ ...f, [field]: value }));
    setErrors(({ [field]: _fixed, ...rest }) => rest);
  };
  const field = (name) => ({ id: `checkout-${name}`, value: form[name], onChange: set(name), error: errors[name], disabled: busy });

  const applyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    const found = (discounts || []).find(d => String(d?.code || '').toUpperCase() === code);
    const problem = couponProblem(found, totals.subtotal);
    setCoupon(problem ? null : { ...found, code });
    setCouponMessage(problem || '');
    if (!problem) setCouponCode('');
  };

  const orderText = () => [
    'Hello, I would like to place this order:',
    ...lines.map(l => `- ${l.title}${l.variant ? ` (${l.variant})` : ''} x ${l.qty}`),
    coupon && !couponNow && `Coupon: ${coupon.code}`,
    `Total shown: ${formatPrice(totals.total)}`,
    form.name.trim() && `Name: ${form.name.trim()}`,
    form.phone.trim() && `Mobile: ${form.phone.trim()}`,
    pickup ? `I will collect it from ${pickupFrom}`
      : [form.address, form.city, form.pincode].some(v => v.trim()) && `Deliver to: ${[form.address, form.city, form.pincode].map(v => v.trim()).filter(Boolean).join(', ')}`,
    form.gst && form.gstNumber.trim() && `GSTIN: ${form.gstNumber.trim()}`,
    form.note.trim() && `Note: ${form.note.trim()}`
  ].filter(Boolean).join('\n');

  // What an online payment was started with (to reuse that payment if nothing changed)
  const signature = () => JSON.stringify([cart.map(i => [i.id, i.qty, i.variant || null]), coupon?.code || null, pickup, form]);

  const completeOrder = (order) => {
    if (authUser && saveAddress && !isPickup(order)) {
      const exists = (userAddresses || []).some(a =>
        (a.address || '').trim().toLowerCase() === form.address.trim().toLowerCase() && a.pincode === form.pincode);
      if (!exists) addUserAddress({ name: form.name.trim(), phone: mobileNumber(form.phone), address: form.address.trim(), city: form.city.trim(), pincode: form.pincode });
    }
    setPlacedOrder(order);
    setPendingPayment(null);
    recordPlacedOrder(order);
    trackItems('purchase', order.items, { transaction_id: String(order.id), value: Number(order.total) || 0 });
    clearCart();
    window.scrollTo(0, 0);
  };

  // Open Razorpay for an order the server created; the server verifies the result
  const openRazorpay = async (payment) => {
    if (!await loadRazorpay()) {
      setBusy(false);
      setFailure({ message: 'The payment page could not be loaded. Check your internet connection and try again.' });
      return;
    }
    const rzp = new window.Razorpay({
      key: payment.keyId,
      order_id: payment.razorpayOrderId,
      amount: payment.amountPaise,
      currency: payment.currency || 'INR',
      name: storeSettings?.storeName || storeSettings?.razorpayMerchantName || 'AyuMedCare',
      description: `Order ${payment.orderId}`,
      prefill: { name: form.name, email: form.email || undefined, contact: mobileNumber(form.phone) },
      notes: { orderId: payment.orderId },
      theme: { color: '#1b7e74' },
      handler: async (response) => {
        try {
          const result = await callFunction('verifyRazorpayPayment', {
            orderId: payment.orderId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature
          });
          completeOrder(result.order);
        } catch {
          // The payment went through at Razorpay; the webhook will still confirm the order
          setFailure({ message: `We received your payment but have not confirmed order ${payment.orderId} yet. Please don't pay again. Contact us with this order number.`, offerHelp: true, paid: payment.orderId });
        } finally {
          setBusy(false);
        }
      },
      modal: {
        ondismiss: () => {
          setBusy(false);
          setFailure({ message: "You closed the payment window before the payment was confirmed. Press the pay button to try again. If money has left your account, please don't pay again: contact us first." });
        }
      }
    });
    rzp.on('payment.failed', (resp) => {
      showToast(`Payment failed: ${resp?.error?.description || 'please try again or use another method'}.`, 'error', 6000);
    });
    rzp.open();
  };

  // The server prices the cart again and creates the order
  const submit = async (e) => {
    e.preventDefault();
    if (busy || failure?.paid) return;
    setFailure(null);

    const found = checkoutErrors({ ...form, pickup });
    setErrors(found);
    const first = Object.keys(form).find(k => found[k]);
    if (first) {
      formRef.current?.querySelector(`#checkout-${first}`)?.focus();
      return;
    }
    if (cartProblem || couponNow || !paymentMethod) return;

    setBusy(true);
    if (paymentMethod === 'razorpay' && pendingPayment?.signature === signature()) {
      openRazorpay(pendingPayment);
      return;
    }
    try {
      const result = await callFunction('placeOrder', {
        items: lines.map(l => ({ id: l.id, qty: l.qty, variant: l.variant, type: l.type })),
        couponCode: coupon?.code || null,
        customer: { name: form.name, phone: mobileNumber(form.phone), email: form.email },
        deliveryMethod: pickup ? 'pickup' : 'delivery',
        shippingAddress: pickup ? null : { address: form.address, city: form.city, pincode: form.pincode },
        gstDetails: form.gst ? { companyName: form.gstCompany, gstNumber: form.gstNumber } : null,
        customerNote: form.note,
        paymentMethod
      }, { limitedUse: true });

      if (paymentMethod !== 'razorpay') {
        completeOrder(result.order);
        setBusy(false);
        return;
      }
      if (Math.abs((result.total || 0) - totals.total) >= 0.01) {
        showToast(`Prices were updated: your order total is ${formatPrice(result.total)}.`, 'info', 6000);
      }
      const payment = { ...result, signature: signature() };
      setPendingPayment(payment);
      openRazorpay(payment);
    } catch (err) {
      setBusy(false);
      // These carry a message written for the shopper; anything else is a technical fault
      const readable = ['functions/invalid-argument', 'functions/failed-precondition', 'functions/not-found'].includes(err?.code)
        && !/^(not[-_ ]found|invalid[-_ ]argument|failed[-_ ]precondition)$/i.test(err.message || '');
      if (readable) setFailure({ message: err.message });
      else if (err?.code === 'functions/unauthenticated') setFailure({ message: 'Our security check could not confirm this browser. Refresh the page and try again.' });
      else setFailure({ message: 'We could not confirm your order online. Send it to us on WhatsApp or call, and we will complete it for you.', offerHelp: true });
    }
  };

  if (placedOrder) return <OrderPlaced order={placedOrder} setActiveTab={setActiveTab} onNavigate={onNavigate} />;

  if (lines.length === 0) {
    return (
      <div className="checkout-page">
        <div className="cart-empty">
          <ShoppingBag size={44} aria-hidden="true" />
          <h1>Your cart is empty</h1>
          <button type="button" className="btn btn-primary" onClick={() => setActiveTab('catalog')}>Browse products</button>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <h1>Checkout</h1>
      <form ref={formRef} onSubmit={submit} noValidate className="checkout-grid">
        <div className="checkout-main">
          <fieldset>
            <legend>{pickup ? 'Your details' : 'Delivery details'}</legend>
            {pickupFrom && (
              <div className="receive-options" role="radiogroup" aria-label="How would you like to receive your order?">
                {[[false, Truck, 'Deliver to me', 'To your home or clinic'], [true, Store, 'Store pickup', 'Free']].map(([value, Icon, title, note]) => (
                  <label key={title} className={`pay-option ${pickup === value ? 'selected' : ''}`}>
                    <input type="radio" name="receive" checked={pickup === value} disabled={busy} onChange={() => { setForm(f => ({ ...f, pickup: value })); setErrors({}); }} />
                    <Icon size={20} aria-hidden="true" />
                    <span><strong>{title}</strong><small>{note}</small></span>
                  </label>
                ))}
              </div>
            )}
            <div className="field-row">
              <Field label="Full name" autoComplete="name" {...field('name')} />
              <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" hint={`We call this number about ${pickup ? 'pickup' : 'delivery'}.`} {...field('phone')} />
            </div>
            <Field label="Email" optional type="email" autoComplete="email" {...field('email')} />
            {pickup && (
              <div className="pickup-note">
                <Store size={20} aria-hidden="true" />
                <p><strong>Collect from {pickupFrom}</strong><br />We will call or message you when your order is ready. Please wait for that before you come.</p>
              </div>
            )}
            {!pickup && <>
            <Field label="Address" autoComplete="street-address" placeholder="House number, street, area" {...field('address')} />
            <div className="field-row">
              <Field label="City or town" autoComplete="address-level2" {...field('city')} />
              <Field label="Pincode" inputMode="numeric" autoComplete="postal-code" {...field('pincode')} />
            </div>
            {authUser && (
              <label className="check-row">
                <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} /> Save this address to my account
              </label>
            )}
            </>}
            <Field label="Note for your order" optional multiline rows={2} maxLength={300} placeholder={pickup ? 'For example: I will come in the evening' : 'For example: call before delivery, second floor, no lift'} {...field('note')} />
            <label className="check-row">
              <input type="checkbox" checked={form.gst} onChange={set('gst')} disabled={busy} /> I need a GST invoice for my business
            </label>
            {form.gst && (
              <div className="field-row" style={{ marginTop: '0.75rem' }}>
                <Field label="Registered business name" autoComplete="organization" {...field('gstCompany')} />
                <Field label="GSTIN" maxLength={15} autoCapitalize="characters" {...field('gstNumber')} />
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend>Payment</legend>
            {methods.length === 0 && <p>Online ordering is paused. Please call or message us to order.</p>}
            {methods.map(m => (
              <label key={m.id} className={`pay-option ${paymentMethod === m.id ? 'selected' : ''}`}>
                <input type="radio" name="payment" checked={paymentMethod === m.id} onChange={() => setChosenMethod(m.id)} disabled={busy} />
                <span><strong>{m.title}</strong><small>{m.note}</small></span>
              </label>
            ))}
          </fieldset>
        </div>

        <section className="checkout-summary" aria-label="Order summary">
          <h2>Your order</h2>
          <CartLines lines={lines} disabled={busy} />

          {coupon ? (
            <div className="coupon-applied">
              <span>Coupon <strong>{coupon.code}</strong>{couponNow ? '' : ' applied'}</span>
              <button type="button" className="link-button" onClick={() => setCoupon(null)} disabled={busy}>Remove</button>
            </div>
          ) : (
            <div className="coupon-row">
              <input className="form-input" aria-label="Coupon code" placeholder="Coupon code" value={couponCode} disabled={busy}
                onChange={(e) => { setCouponCode(e.target.value); setCouponMessage(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } }} />
              <button type="button" className="btn btn-outline" onClick={applyCoupon} disabled={busy || !couponCode.trim()}>Apply</button>
            </div>
          )}
          {(couponNow || couponMessage) && <div className="field-error" role="alert">{couponNow || couponMessage}</div>}

          <Totals totals={totals} coupon={coupon} pickup={pickup} />

          {failure && (
            <div className="checkout-failure" role="alert">
              <p>{failure.message}</p>
              {failure.offerHelp && (
                <div>
                  <a className="btn btn-primary" target="_blank" rel="noopener noreferrer"
                    href={whatsappHref(storeSettings, failure.paid ? `Hello, I paid for order ${failure.paid} but it is not confirmed yet.` : orderText())}>
                    <MessageSquare size={18} aria-hidden="true" /> WhatsApp us
                  </a>
                  <a className="btn btn-outline" href={phoneHref(storeSettings)}><Phone size={18} aria-hidden="true" /> Call</a>
                </div>
              )}
            </div>
          )}
          {cartProblem && <div className="field-error" role="alert">Fix the items marked above to continue.</div>}
          {Object.keys(errors).length > 0 && <div className="field-error" role="alert">Check the details marked in red.</div>}

          <button type="submit" className="btn btn-primary btn-wide" disabled={busy || cartProblem || !!couponNow || !paymentMethod || !!failure?.paid}>
            {busy ? 'Please wait…' : <><Lock size={16} aria-hidden="true" /> {paymentMethod === 'razorpay' ? `Pay ${formatPrice(totals.total)}` : `Place order: ${formatPrice(totals.total)}`}</>}
          </button>
          {storeSettings?.enableWhatsappOrders !== false && !failure && !cartProblem && !couponNow && (
            <a className="btn btn-whatsapp btn-wide" data-counted onClick={() => trackItems('generate_lead', lines, { method: 'WhatsApp order', value: totals.total })} target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, orderText())}>
              <MessageSquare size={18} aria-hidden="true" /> Order on WhatsApp
            </a>
          )}
          <p className="cart-hint">Prices include GST.</p>
        </section>
      </form>
    </div>
  );
}

function OrderPlaced({ order, setActiveTab, onNavigate }) {
  const { storeSettings } = useContext(AppContext);
  const upiId = storeUpiId(storeSettings);
  const paid = order.paymentStatus === 'paid';
  const storeName = storeSettings?.storeName || 'AyuMedCare';

  return (
    <div className="checkout-page">
      <div className="order-placed">
        <CheckCircle2 size={56} className="order-placed-icon" aria-hidden="true" />
        <h1>Order placed</h1>
        <p>Thank you, {order.customerName}. Your order number is <strong>{order.id}</strong>.</p>

        {!paid && order.paymentMethod === 'cod' && <p>Please keep <strong>{formatPrice(order.total)}</strong> ready for when {isPickup(order) ? 'you collect it' : 'it arrives'}.</p>}
        {isPickup(order) && <p>We will call or message you when it is ready to collect from {order.shippingAddress?.address}.</p>}
        {!paid && order.paymentMethod === 'upi' && upiId && (
          <div className="card" style={{ margin: '1rem 0' }}>
            <p>Pay <strong>{formatPrice(order.total)}</strong> to <strong>{upiId}</strong> with <strong>{order.id}</strong> in the note. We confirm it before {isPickup(order) ? 'you collect the order' : 'dispatch'}.</p>
            <a className="btn btn-primary show-mobile-only" style={{ marginTop: '0.75rem' }}
              href={`upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(storeName)}&am=${Number(order.total).toFixed(2)}&cu=INR&tn=${encodeURIComponent(order.id)}`}>
              Open UPI app
            </a>
          </div>
        )}

        <section className="order-receipt" aria-label="Order details">
          <h2>{storeName}: order {order.id}</h2>
          <ul>
            {(order.items || []).map((i, n) => (
              <li key={n}><span>{i.title}{i.variant ? ` (${i.variant})` : ''} × {i.qty}</span><span>{formatPrice(i.lineTotal ?? i.price * i.qty)}</span></li>
            ))}
          </ul>
          <Totals totals={{ subtotal: order.subtotal ?? (order.items || []).reduce((s, i) => s + i.price * i.qty, 0), discount: order.discountAmount || 0, shipping: order.shippingFee || 0, total: order.total }} coupon={{ code: order.couponCode }} pickup={isPickup(order)} />
          <p>
            {isPickup(order) ? 'Collect from' : 'Deliver to'}: {[!isPickup(order) && (order.shippingAddress?.name || order.customerName), order.shippingAddress?.address, order.shippingAddress?.city, order.shippingAddress?.pincode].filter(Boolean).join(', ')}<br />
            Payment: {paid ? 'paid online' : order.paymentMethod === 'cod' ? (isPickup(order) ? 'pay at pickup' : 'cash on delivery') : 'UPI transfer, to be confirmed'}
            {order.customerNote && <><br />Your note: {order.customerNote}</>}
          </p>
        </section>

        <div className="order-placed-actions">
          <a className="btn btn-primary" href={`/track/${encodeURIComponent(order.id)}`}
            onClick={(e) => { if (onNavigate && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); onNavigate(`/track/${encodeURIComponent(order.id)}`); } }}>Track order</a>
          <a className="btn btn-outline" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, `Hello, I have a question about order ${order.id}.`)}><MessageSquare size={18} aria-hidden="true" /> WhatsApp us</a>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={18} aria-hidden="true" /> Print</button>
          <button type="button" className="btn btn-ghost" onClick={() => setActiveTab('home')}>Continue shopping</button>
        </div>
      </div>
    </div>
  );
}

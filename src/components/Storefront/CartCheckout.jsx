import React, { useState, useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { callFunction } from '../../config/firebase';
import { 
  ShoppingBag, Trash2, ArrowRight, ArrowLeft, CheckCircle2, 
  CreditCard, ShieldCheck, Truck, FileText, Tag, MapPin, 
  DollarSign, Smartphone, HelpCircle, X, ChevronRight, MessageSquare, Printer
} from 'lucide-react';

export function CartDrawer({ isOpen, toggleCartOpen, setActiveTab }) {
  const { cart, removeFromCart, updateCartQty, storeSettings } = useContext(AppContext);
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const shippingFee = cartSubtotal >= (storeSettings?.freeShippingThreshold || 2000) || cart.length === 0 ? 0 : 150;
  const cartTotal = Math.max(0, cartSubtotal + shippingFee);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, right: 0, bottom: 0, left: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
      zIndex: 1000, display: 'flex', justifyContent: 'flex-end'
    }}>
      <div className="animate-fade-in" style={{
        backgroundColor: '#ffffff', width: '100%', maxWidth: '420px', height: '100%',
        display: 'flex', flexDirection: 'column', padding: '1.5rem', boxShadow: '-10px 0 25px rgba(0,0,0,0.15)'
      }}>
        {/* Drawer Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: '800', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#1e293b' }}>
            <ShoppingBag size={20} style={{ color: '#0d9488' }} /> Your Shopping Cart ({cart.reduce((a, b) => a + b.qty, 0)})
          </h3>
          <button type="button" onClick={toggleCartOpen} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}>
            <X size={20} />
          </button>
        </div>

        {/* Drawer Items List */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
              <ShoppingBag size={48} style={{ color: '#cbd5e1', marginBottom: '1rem' }} />
              <div style={{ fontSize: '1rem', fontWeight: '700', color: '#1e293b' }}>Your cart is empty</div>
              <div style={{ fontSize: '0.85rem', marginTop: '4px' }}>Add items from our catalog to proceed.</div>
            </div>
          ) : (
            cart.map(item => {
              const itemKey = item.cartItemId || `${item.id}_${item.type || 'buy'}_${item.variant ? String(item.variant).replace(/\s+/g, '_') : 'std'}`;
              return (
                <div key={itemKey} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <img src={item.image} alt={item.title} style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px' }} />
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', lineHeight: '1.3' }}>{item.title}</div>
                      {item.variant && (
                        <div style={{ fontSize: '0.72rem', color: '#0d9488', fontWeight: '600' }}>Variant: {item.variant}</div>
                      )}
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>₹{item.price.toLocaleString('en-IN')}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '4px' }}>
                      <button type="button" onClick={() => updateCartQty(itemKey, Math.max(1, item.qty - 1))} style={{ padding: '2px 6px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '700' }}>-</button>
                      <span style={{ padding: '0 6px', fontSize: '0.8rem', fontWeight: '700' }}>{item.qty}</span>
                      <button type="button" onClick={() => updateCartQty(itemKey, item.qty + 1)} style={{ padding: '2px 6px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '700' }}>+</button>
                    </div>
                    <button type="button" onClick={() => removeFromCart(itemKey)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#ef4444' }}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer */}
        {cart.length > 0 && (
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
              <span style={{ color: '#64748b' }}>Subtotal:</span>
              <span style={{ fontWeight: '700', color: '#1e293b' }}>₹{cartSubtotal.toLocaleString('en-IN')}.00</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: '800', color: '#0d9488', marginBottom: '1.25rem' }}>
              <span>Total Payable:</span>
              <span>₹{cartTotal.toLocaleString('en-IN')}.00</span>
            </div>

            <button 
              type="button" 
              className="btn btn-primary"
              onClick={() => { toggleCartOpen(); setActiveTab('checkout'); }}
              style={{ width: '100%', padding: '0.85rem', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              Checkout Now <ArrowRight size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CartCheckout() {
  const { cart, removeFromCart, updateCartQty, clearCart, recordPlacedOrder, discounts, storeSettings, showToast, authUser, customerProfile, userAddresses, addUserAddress } = useContext(AppContext);
  const [step, setStep] = useState(1); // 1: Cart, 2: Shipping & Payment, 3: Order Success Confirmation

  // Form inputs
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingEmail, setShippingEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('Chennai');
  const [shippingPincode, setShippingPincode] = useState('');

  const [paymentMethod, setPaymentMethod] = useState(() =>
    storeSettings?.enableRazorpay !== false ? 'razorpay' : storeSettings?.enableCod !== false ? 'cod' : 'upi'
  ); // razorpay | upi | cod
  const [isGstEnabled, setIsGstEnabled] = useState(false);
  const [gstCompanyName, setGstCompanyName] = useState('');
  const [gstNumber, setGstNumber] = useState('');

  // Discount code state
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');

  // Payment Processing States
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null); // the order as confirmed by the server
  const [pendingPayment, setPendingPayment] = useState(null); // Razorpay order awaiting payment

  // Signed-in customers: fill empty fields from the profile and default address (once)
  const [saveAddress, setSaveAddress] = useState(true);
  const prefilledRef = React.useRef(false);
  React.useEffect(() => {
    if (prefilledRef.current || !authUser) return;
    if (!customerProfile && !authUser.email) return;
    prefilledRef.current = true;
    const addr = (userAddresses || []).find(a => a.isDefault) || (userAddresses || [])[0];
    setShippingName(v => v || addr?.name || customerProfile?.name || authUser.displayName || '');
    setShippingPhone(v => v || addr?.phone || customerProfile?.phone || '');
    setShippingEmail(v => v || authUser.email || '');
    if (addr) {
      setShippingAddress(v => v || addr.address || '');
      setShippingCity(addr.city || 'Chennai');
      setShippingPincode(addr.pincode || '');
      setSaveAddress(false);
    }
  }, [authUser, customerProfile, userAddresses]);

  // Calculations
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  
  let discountVal = 0;
  if (appliedCoupon) {
    const couponType = appliedCoupon.discountType || appliedCoupon.type;
    if (couponType === 'percentage') {
      discountVal = (cartSubtotal * appliedCoupon.value) / 100;
    } else if (couponType === 'fixed') {
      discountVal = appliedCoupon.value;
    }
  }

  const isFreeShipCoupon = (appliedCoupon?.discountType || appliedCoupon?.type) === 'freeship';
  const shippingFee = isFreeShipCoupon || cartSubtotal >= (storeSettings?.freeShippingThreshold || 2000) || cart.length === 0 ? 0 : 150;
  const cartTotal = Math.max(0, cartSubtotal - discountVal + shippingFee);

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    setCouponError('');

    const codeUpper = couponCode.trim().toUpperCase();
    const found = discounts.find(d => d.code === codeUpper && (d.active ?? d.isActive));

    if (!found) {
      setCouponError('Invalid coupon code. Try WELCOME10 or FLAT500');
      setAppliedCoupon(null);
      return;
    }

    if (cartSubtotal < found.minOrder) {
      setCouponError(`Minimum order value of ₹${found.minOrder} required for this code.`);
      setAppliedCoupon(null);
      return;
    }

    setAppliedCoupon(found);
    setCouponError('');
  };

  // Dynamically Load Razorpay JS SDK
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const showError = (msg) => (showToast ? showToast(msg, 'error', 6000) : alert(msg));

  // The cart and checkout details an online payment was started with (to reuse that payment if unchanged)
  const checkoutSignature = () => JSON.stringify({
    items: cart.map(i => [i.id, i.qty, i.variant || null]),
    coupon: appliedCoupon?.code || null,
    name: shippingName, phone: shippingPhone, email: shippingEmail,
    address: shippingAddress, city: shippingCity, pincode: shippingPincode,
    gst: isGstEnabled ? [gstCompanyName, gstNumber] : null
  });

  const completeOrder = (order) => {
    if (authUser && saveAddress) {
      const exists = (userAddresses || []).some(a =>
        (a.address || '').trim().toLowerCase() === shippingAddress.trim().toLowerCase() && a.pincode === shippingPincode);
      if (!exists) {
        addUserAddress({ name: shippingName.trim(), phone: shippingPhone.trim(), address: shippingAddress.trim(), city: shippingCity.trim(), pincode: shippingPincode });
      }
    }
    setPlacedOrder(order);
    setCreatedOrderId(order.id);
    setPendingPayment(null);
    recordPlacedOrder(order);
    clearCart();
    setStep(3);
  };

  // Open Razorpay for an order the server created; the server verifies the result
  const openRazorpay = async (payment) => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      setIsProcessingPayment(false);
      showError('Razorpay could not be loaded. Please check your connection and try again.');
      return;
    }

    const rzp = new window.Razorpay({
      key: payment.keyId,
      order_id: payment.razorpayOrderId,
      amount: payment.amountPaise,
      currency: payment.currency || 'INR',
      name: storeSettings?.razorpayMerchantName || storeSettings?.storeName || 'AeonCare Healthcare Supply',
      description: `Order ${payment.orderId}`,
      prefill: {
        name: shippingName,
        email: shippingEmail || undefined,
        contact: shippingPhone
      },
      notes: { orderId: payment.orderId },
      theme: { color: '#0d9488' },
      handler: async (response) => {
        try {
          const result = await callFunction('verifyRazorpayPayment', {
            orderId: payment.orderId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature
          });
          completeOrder(result.order);
        } catch (err) {
          // The payment went through at Razorpay; the webhook will still confirm the order
          showError(`We received your payment but could not confirm order ${payment.orderId} yet (${err.message}). Please contact us with this order number; you will not be charged twice.`);
        } finally {
          setIsProcessingPayment(false);
        }
      },
      modal: {
        ondismiss: () => setIsProcessingPayment(false)
      }
    });

    rzp.on('payment.failed', (resp) => {
      showError(`Payment failed: ${resp?.error?.description || 'please try again or use another method'}.`);
    });

    rzp.open();
  };

  // Final Order Submission: the server prices the cart and creates the order
  const handleOrderSubmission = async (e) => {
    e.preventDefault();
    if (isProcessingPayment) return;

    if (!shippingName.trim() || !shippingPhone.trim() || !shippingAddress.trim()) {
      showError('Please fill in recipient name, phone number, and address.');
      return;
    }
    if (cart.length === 0) {
      showError('Your cart is empty.');
      return;
    }

    setIsProcessingPayment(true);

    // Retrying an online payment for the same cart reuses the order already created
    if (paymentMethod === 'razorpay' && pendingPayment && pendingPayment.signature === checkoutSignature()) {
      openRazorpay(pendingPayment);
      return;
    }

    try {
      const result = await callFunction('placeOrder', {
        items: cart.map(i => ({ id: i.id, qty: i.qty, variant: i.variant || null, type: i.type || 'buy' })),
        couponCode: appliedCoupon?.code || null,
        customer: { name: shippingName, phone: shippingPhone, email: shippingEmail },
        shippingAddress: { address: shippingAddress, city: shippingCity, pincode: shippingPincode },
        gstDetails: isGstEnabled ? { companyName: gstCompanyName, gstNumber } : null,
        paymentMethod
      }, { limitedUse: true });

      if (paymentMethod !== 'razorpay') {
        completeOrder(result.order);
        setIsProcessingPayment(false);
        return;
      }

      if (Math.abs((result.total || 0) - cartTotal) >= 0.01) {
        showToast?.(`Prices were updated: your order total is ₹${Number(result.total).toLocaleString('en-IN')}.`, 'info', 6000);
      }

      const payment = { ...result, signature: checkoutSignature() };
      setPendingPayment(payment);
      openRazorpay(payment);
    } catch (err) {
      setIsProcessingPayment(false);
      // App Check failures come back as 'unauthenticated' (placeOrder itself needs no sign-in)
      showError(err?.code === 'functions/unauthenticated'
        ? 'Our security check could not confirm this browser. Please refresh the page and try again.'
        : (err?.message || 'Could not place your order. Please try again.'));
    }
  };

  // 1-CLICK PDF GST TAX INVOICE PRINT / DOWNLOAD GENERATOR
  const handlePrintInvoice = () => {
    const inv = placedOrder;
    if (!inv) return;
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const money = (v) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const invoiceDate = (inv.createdAt || new Date().toISOString()).split('T')[0];
    const cgstVal = (inv.total * 0.06).toFixed(2);
    const sgstVal = (inv.total * 0.06).toFixed(2);
    const netTaxable = (inv.total * 0.88).toFixed(2);
    const isPaid = inv.paymentStatus === 'paid';
    const methodLabel = { razorpay: 'RAZORPAY (ONLINE)', cod: 'CASH ON DELIVERY', upi: 'DIRECT UPI' }[inv.paymentMethod] || String(inv.paymentMethod || '').toUpperCase();

    printWindow.document.write(`
      <html>
        <head>
          <title>GST Tax Invoice - ${esc(inv.invoiceNumber || inv.id)}</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1e293b; line-height: 1.5; }
            .invoice-card { border: 2px solid #0d9488; border-radius: 12px; padding: 25px; max-width: 800px; margin: 0 auto; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 15px; margin-bottom: 20px; }
            .logo { font-size: 26px; font-weight: 800; color: #0d9488; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px; }
            .panel { border: 1px solid #cbd5e1; padding: 12px 15px; border-radius: 8px; font-size: 13px; background: #f8fafc; }
            .panel h4 { margin: 0 0 8px; color: #0f766e; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
            th { background: #f1f5f9; border-bottom: 2px solid #cbd5e1; text-align: left; padding: 10px; font-weight: 700; }
            td { border-bottom: 1px solid #e2e8f0; padding: 10px; }
            .totals { width: 320px; margin-left: auto; text-align: right; font-size: 13px; line-height: 1.8; }
            .totals div { display: flex; justify-content: space-between; }
            .grand-total { font-weight: 800; font-size: 16px; border-top: 2px solid #0d9488; color: #0d9488; margin-top: 6px; padding-top: 6px; }
            .footer { border-top: 1px dashed #cbd5e1; text-align: center; font-size: 11px; color: #64748b; margin-top: 30px; padding-top: 15px; }
            .stamp { text-align: right; margin-top: 20px; font-size: 12px; font-weight: 700; color: #0f766e; }
          </style>
        </head>
        <body>
          <div class="invoice-card">
            <div class="header">
              <div>
                <div class="logo">AeonCare Healthcare</div>
                <div>Aeon Healthcare Pvt Ltd, Porur, Chennai - 600089</div>
                <div><strong>GSTIN:</strong> ${storeSettings?.gstNumber || '33AAAAA0000A1Z5'} | <strong>PAN:</strong> ${storeSettings?.panNumber || 'AAAAA0000A'}</div>
                <div>Email: ${storeSettings?.storeEmail || 'billing@aeoncare.in'} | Tel: ${storeSettings?.storePhone || '+91 98401 23456'}</div>
              </div>
              <div style="text-align: right;">
                <h2 style="margin: 0; color: #0d9488;">TAX INVOICE</h2>
                <div style="font-size: 13px; margin-top: 6px;">Invoice No: <strong>${esc(inv.invoiceNumber || inv.id)}</strong></div>
                <div style="font-size: 13px;">Order: ${esc(inv.id)}</div>
                <div style="font-size: 13px;">Date: ${invoiceDate}</div>
                <div style="font-size: 13px;">Place of Supply: Tamil Nadu (33)</div>
              </div>
            </div>

            <div class="grid">
              <div class="panel">
                <h4>BILLED TO (RECIPIENT)</h4>
                <div><strong>${esc(inv.shippingAddress?.name || inv.customerName)}</strong></div>
                <div>${esc(inv.shippingAddress?.address)}</div>
                <div>${esc(inv.shippingAddress?.city)} - ${esc(inv.shippingAddress?.pincode)}</div>
                <div>Phone: ${esc(inv.customerPhone)}</div>
              </div>
              <div class="panel">
                <h4>GST & PAYMENT SUMMARY</h4>
                ${inv.gstDetails ? `
                  <div>Company: <strong>${esc(inv.gstDetails.companyName)}</strong></div>
                  <div>GSTIN: <strong>${esc(inv.gstDetails.gstNumber)}</strong></div>
                ` : `
                  <div>Customer Type: B2C End Consumer</div>
                `}
                <div>Payment Method: <strong>${esc(methodLabel)}</strong></div>
                <div>Payment Status: <span style="color: ${isPaid ? 'green' : '#b45309'}; font-weight: bold;">${isPaid ? 'PAID / VERIFIED' : 'PAYMENT DUE'}</span></div>
                ${inv.razorpayPaymentId ? `<div>Txn Ref: <strong>${esc(inv.razorpayPaymentId)}</strong></div>` : ''}
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item Description</th>
                  <th>HSN Code</th>
                  <th>Qty</th>
                  <th>Rate (₹)</th>
                  <th>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                ${(inv.items || []).map((item, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${esc(item.title)}</strong>${item.variant ? ` (${esc(item.variant)})` : ''}</td>
                    <td>9021.10</td>
                    <td>${esc(item.qty)}</td>
                    <td>₹${money(item.price)}</td>
                    <td>₹${money(item.lineTotal ?? item.price * item.qty)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="totals">
              <div><span>Taxable Amount:</span> <span>₹${netTaxable}</span></div>
              <div><span>CGST (6%):</span> <span>₹${cgstVal}</span></div>
              <div><span>SGST (6%):</span> <span>₹${sgstVal}</span></div>
              ${inv.discountAmount ? `<div><span>Discount${inv.couponCode ? ` (${esc(inv.couponCode)})` : ''}:</span> <span>-₹${money(inv.discountAmount)}</span></div>` : ''}
              <div><span>Freight / Shipping:</span> <span>₹${money(inv.shippingFee)}</span></div>
              <div class="grand-total"><span>Grand Total:</span> <span>₹${money(inv.total)}</span></div>
            </div>

            <div class="stamp">
              <div>For Aeon Healthcare Private Limited</div>
              <div style="margin-top: 30px;">[ Authorized Signatory Stamp ]</div>
            </div>

            <div class="footer">
              This is a computer-generated tax invoice issued in accordance with GST Rules 2017. 
              <br/>Thank you for trusting AeonCare Healthcare with your family's medical care!
            </div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Launch WhatsApp Message Alert
  const handleOpenWhatsAppAlert = () => {
    if (!placedOrder) return;
    const rawPhone = String(placedOrder.customerPhone || shippingPhone).replace(/[^0-9]/g, '');
    const formattedPhone = rawPhone.startsWith('91') ? rawPhone : `91${rawPhone}`;
    const text = `📦 AeonCare Order Alert: Hi ${placedOrder.customerName}! Your order #${placedOrder.id} (₹${Number(placedOrder.total).toLocaleString('en-IN')}) has been received & confirmed. Invoice & delivery updates will be sent here!`;
    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '1rem 0 3rem' }}>
      
      {/* Checkout Progress Stepper */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '2.5rem', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: step >= 1 ? 'hsl(var(--primary))' : 'hsl(var(--text-muted))', fontWeight: '700' }}>
          <span style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: step >= 1 ? 'hsl(var(--primary))' : 'hsl(var(--muted))', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>1</span>
          Cart Review
        </div>
        <ChevronRight size={18} style={{ color: 'hsl(var(--text-muted))' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: step >= 2 ? 'hsl(var(--primary))' : 'hsl(var(--text-muted))', fontWeight: '700' }}>
          <span style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: step >= 2 ? 'hsl(var(--primary))' : 'hsl(var(--muted))', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>2</span>
          Shipping & Payment
        </div>
        <ChevronRight size={18} style={{ color: 'hsl(var(--text-muted))' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: step === 3 ? 'hsl(var(--primary))' : 'hsl(var(--text-muted))', fontWeight: '700' }}>
          <span style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: step === 3 ? 'hsl(var(--primary))' : 'hsl(var(--muted))', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>3</span>
          Confirmation
        </div>
      </div>

      {/* STEP 1: CART REVIEW */}
      {step === 1 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '2rem', alignItems: 'start' }}>
          
          <div className="card" style={{ padding: '1.5rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ShoppingBag size={20} /> Shopping Cart ({cart.reduce((a, b) => a + b.qty, 0)} items)
            </h2>

            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                <ShoppingBag size={48} style={{ color: 'hsl(var(--text-muted))', marginBottom: '1rem' }} />
                <h3 style={{ fontSize: '1.1rem', fontWeight: '700' }}>Your cart is empty</h3>
                <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>Explore our catalog to add medical equipment, mobility aids, or consumables.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {cart.map(item => {
                  const itemKey = item.cartItemId || `${item.id}_${item.type || 'buy'}_${item.variant ? String(item.variant).replace(/\s+/g, '_') : 'std'}`;
                  return (
                    <div key={itemKey} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <img src={item.image} alt={item.title} style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '6px' }} />
                        <div>
                          <div style={{ fontWeight: '700', fontSize: '0.95rem' }}>{item.title}</div>
                          {item.variant && (
                            <div style={{ fontSize: '0.75rem', color: '#0d9488', fontWeight: '600' }}>Variant: {item.variant}</div>
                          )}
                          <div style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))' }}>₹{item.price.toLocaleString('en-IN')} each</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid hsl(var(--border))', borderRadius: '6px' }}>
                          <button style={{ padding: '4px 10px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '700' }} onClick={() => updateCartQty(itemKey, Math.max(1, item.qty - 1))}>-</button>
                          <span style={{ padding: '0 8px', fontSize: '0.875rem', fontWeight: '700' }}>{item.qty}</span>
                          <button style={{ padding: '4px 10px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '700' }} onClick={() => updateCartQty(itemKey, item.qty + 1)}>+</button>
                        </div>

                        <div style={{ fontWeight: '800', width: '90px', textAlign: 'right' }}>
                          ₹{(item.price * item.qty).toLocaleString('en-IN')}
                        </div>

                        <button style={{ border: 'none', background: 'none', color: 'hsl(var(--destructive))', cursor: 'pointer' }} onClick={() => removeFromCart(itemKey)}>
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className="card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem' }}>Order Summary</h3>
            
            {/* Coupon Code Input */}
            <form onSubmit={handleApplyCoupon} style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Coupon Code" 
                  value={couponCode} 
                  onChange={(e) => setCouponCode(e.target.value)}
                  style={{ textTransform: 'uppercase', fontSize: '0.85rem' }}
                />
                <button type="submit" className="btn btn-outline btn-sm" style={{ fontWeight: '700' }}>Apply</button>
              </div>
              {couponError && <div style={{ fontSize: '0.75rem', color: 'hsl(var(--destructive))', marginTop: '4px' }}>{couponError}</div>}
              {appliedCoupon && <div style={{ fontSize: '0.75rem', color: 'hsl(var(--success))', marginTop: '4px', fontWeight: '700' }}>✓ Code {appliedCoupon.code} applied!</div>}
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem', fontSize: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'hsl(var(--text-muted))' }}>Subtotal</span>
                <span style={{ fontWeight: '700' }}>₹{cartSubtotal.toLocaleString('en-IN')}.00</span>
              </div>
              {discountVal > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'hsl(var(--success))' }}>
                  <span>Discount</span>
                  <span style={{ fontWeight: '700' }}>-₹{discountVal.toLocaleString('en-IN')}.00</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'hsl(var(--text-muted))' }}>Shipping Charges</span>
                <span>{shippingFee === 0 ? <strong style={{ color: 'hsl(var(--success))' }}>FREE</strong> : `₹${shippingFee}.00`}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: '800', borderTop: '2px solid hsl(var(--primary))', paddingTop: '0.75rem', marginTop: '0.25rem' }}>
                <span>Total Amount</span>
                <span>₹{cartTotal.toLocaleString('en-IN')}.00</span>
              </div>
            </div>

            <button 
              className="btn btn-primary" 
              disabled={cart.length === 0} 
              onClick={() => setStep(2)}
              style={{ width: '100%', marginTop: '1.5rem', padding: '0.75rem', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              Proceed to Shipping <ArrowRight size={18} />
            </button>
          </div>

        </div>
      )}

      {/* STEP 2: SHIPPING & PAYMENT */}
      {step === 2 && (
        <form onSubmit={handleOrderSubmission} style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '2rem', alignItems: 'start' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Address Details Card */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <MapPin size={18} style={{ color: 'hsl(var(--primary))' }} /> Delivery Shipping Address
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Full Name *</label>
                  <input type="text" className="form-input" required value={shippingName} onChange={(e) => setShippingName(e.target.value)} placeholder="e.g. Ramesh Kumar" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Phone Number *</label>
                  <input type="tel" className="form-input" required value={shippingPhone} onChange={(e) => setShippingPhone(e.target.value)} placeholder="9840123456" />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">Email (for order updates)</label>
                <input type="email" className="form-input" value={shippingEmail} onChange={(e) => setShippingEmail(e.target.value)} placeholder="you@example.com" />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">Street Address *</label>
                <input type="text" className="form-input" required value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} placeholder="Flat/House No, Street, Area" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">City</label>
                  <input type="text" className="form-input" value={shippingCity} onChange={(e) => setShippingCity(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Pincode</label>
                  <input type="text" inputMode="numeric" maxLength={6} className="form-input" required value={shippingPincode} onChange={(e) => setShippingPincode(e.target.value.replace(/\D/g, ''))} />
                </div>
              </div>
            </div>

            {authUser && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer', marginTop: '-0.5rem' }}>
                <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                Save this address to my account
              </label>
            )}

            {/* B2B GST Invoice Details Card */}
            <div className="card" style={{ padding: '1.25rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: '700', color: 'hsl(var(--primary))' }}>
                <input type="checkbox" checked={isGstEnabled} onChange={(e) => setIsGstEnabled(e.target.checked)} />
                <span>I require a Tax Invoice with GSTIN for B2B Claim</span>
              </label>

              {isGstEnabled && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid hsl(var(--border))' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Registered Business Name</label>
                    <input type="text" className="form-input" value={gstCompanyName} onChange={(e) => setGstCompanyName(e.target.value)} placeholder="e.g. HealthCare Clinic Pvt Ltd" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">GSTIN Number</label>
                    <input type="text" className="form-input" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="33AAAAA0000A1Z5" />
                  </div>
                </div>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CreditCard size={18} style={{ color: 'hsl(var(--primary))' }} /> Select Payment Method
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                
                {/* Razorpay Option */}
                {storeSettings?.enableRazorpay && (
                  <label style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '1rem', border: `2px solid ${paymentMethod === 'razorpay' ? 'hsl(var(--primary))' : 'hsl(var(--border))'}`,
                    borderRadius: '8px', cursor: 'pointer', backgroundColor: paymentMethod === 'razorpay' ? 'hsl(var(--secondary))' : 'transparent'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <input type="radio" name="payment" checked={paymentMethod === 'razorpay'} onChange={() => setPaymentMethod('razorpay')} />
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.95rem' }}>Razorpay Online (UPI, Cards, Netbanking)</strong>
                        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Secure payment, confirmed instantly</span>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#3b82f6', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>RAZORPAY</span>
                  </label>
                )}

                {/* UPI Direct */}
                {storeSettings?.enableUpiDirect && (
                  <label style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '1rem', border: `2px solid ${paymentMethod === 'upi' ? 'hsl(var(--primary))' : 'hsl(var(--border))'}`,
                    borderRadius: '8px', cursor: 'pointer', backgroundColor: paymentMethod === 'upi' ? 'hsl(var(--secondary))' : 'transparent'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <input type="radio" name="payment" checked={paymentMethod === 'upi'} onChange={() => setPaymentMethod('upi')} />
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.95rem' }}>Direct UPI App Payment ({storeSettings?.upiId})</strong>
                        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Pay by UPI app; our team confirms the payment before dispatch</span>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#10b981', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>UPI</span>
                  </label>
                )}

                {/* COD */}
                {storeSettings?.enableCod && (
                  <label style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '1rem', border: `2px solid ${paymentMethod === 'cod' ? 'hsl(var(--primary))' : 'hsl(var(--border))'}`,
                    borderRadius: '8px', cursor: 'pointer', backgroundColor: paymentMethod === 'cod' ? 'hsl(var(--secondary))' : 'transparent'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <input type="radio" name="payment" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.95rem' }}>Cash / Pay on Delivery (COD)</strong>
                        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Pay cash upon equipment arrival & setup</span>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#64748b', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>COD</span>
                  </label>
                )}

              </div>
            </div>

          </div>

          {/* Right Summary Pane & Submit Button */}
          <div className="card" style={{ padding: '1.5rem', position: 'sticky', top: '90px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem' }}>Payable Amount</h3>
            
            <div style={{ fontSize: '1.75rem', fontWeight: '800', color: 'hsl(var(--primary))', marginBottom: '1rem' }}>
              ₹{cartTotal.toLocaleString('en-IN')}.00
            </div>

            <div style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', marginBottom: '1.25rem', lineHeight: '1.4' }}>
              Prices include GST. The final amount is confirmed securely before payment.
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setStep(1)} style={{ flex: 1 }}>Back</button>
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={isProcessingPayment}
                style={{ flex: 2, padding: '0.75rem', fontWeight: '700' }}
              >
                {isProcessingPayment ? 'Processing…' : paymentMethod === 'razorpay' ? 'Pay Securely' : 'Place Order'}
              </button>
            </div>
          </div>

        </form>
      )}

      {/* STEP 3: ORDER SUCCESS & GST INVOICE DOWNLOAD */}
      {step === 3 && (
        <div className="card animate-fade-in" style={{ padding: '2.5rem', textCenter: 'center', maxWidth: '650px', margin: '0 auto', textAlign: 'center' }}>
          <CheckCircle2 size={64} style={{ color: 'hsl(var(--success))', margin: '0 auto 1rem' }} />
          <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'hsl(var(--primary))' }}>Order Placed Successfully!</h2>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
            Thank you, <strong>{placedOrder?.customerName || shippingName}</strong>. Your order ID is <strong style={{ color: 'hsl(var(--primary))' }}>#{createdOrderId}</strong>.
          </p>
          {placedOrder && placedOrder.paymentStatus !== 'paid' && (
            <p style={{ color: '#b45309', fontSize: '0.9rem', marginTop: '-0.75rem', marginBottom: '1.5rem' }}>
              {placedOrder.paymentMethod === 'cod'
                ? `Please keep ₹${Number(placedOrder.total).toLocaleString('en-IN')} ready to pay on delivery.`
                : `Please pay ₹${Number(placedOrder.total).toLocaleString('en-IN')} to ${storeSettings?.upiId || 'our UPI ID'} with order number ${createdOrderId} in the note. We will confirm it before dispatch.`}
            </p>
          )}

          {/* Action buttons: Print GST Invoice & WhatsApp Alert */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            <button 
              className="btn btn-primary" 
              onClick={handlePrintInvoice}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontWeight: '700', padding: '0.75rem' }}
            >
              <Printer size={18} /> Print 1-Click PDF GST Tax Invoice
            </button>

            <button 
              className="btn btn-outline" 
              onClick={handleOpenWhatsAppAlert}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontWeight: '700', color: '#16a34a', borderColor: '#16a34a' }}
            >
              <MessageSquare size={18} /> Receive WhatsApp Confirmation Alert
            </button>
          </div>

          <button className="btn btn-ghost" onClick={() => setStep(1)}>Return to Home</button>
        </div>
      )}

    </div>
  );
}

export { CartCheckout as Checkout };

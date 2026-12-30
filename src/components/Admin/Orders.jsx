import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { useShowPanel } from './useShowPanel';
import { customerIndex } from '../../customers';
import { findOption, hasOptions, mobileNumber } from '../../cart';
import { callFunction } from '../../config/firebase';
import { escapeHtml as esc, invoiceTax, productTax } from '../../tax';
import OrderWhatsAppPanel from './OrderWhatsAppPanel';
import { isPickup, paymentLabel } from '../../orders';
import { Search, Check, Ban, ChevronRight, FileSpreadsheet, Plus, X, ArrowLeft, Edit, Tag, Trash2, ShoppingBag, Printer } from 'lucide-react';

const METHOD_NAMES = { razorpay: 'online', cod: 'cash', upi: 'UPI', bank: 'bank transfer' };
const STATUS_NAMES = { pending: 'To send', shipped: 'Shipped', fulfilled: 'Delivered', delivered: 'Delivered', awaiting_payment: 'Awaiting payment', cancelled: 'Cancelled' };
const PICKUP_NAMES = { pending: 'To prepare', shipped: 'Ready to collect', fulfilled: 'Collected', delivered: 'Collected' };
const statusName = (o) => (isPickup(o) && PICKUP_NAMES[o.status]) || STATUS_NAMES[o.status] || o.status;

const lineOf = (item) => item.line || item.id;

export default function Orders({ startWith, onStarted }) {
  const { orders, products, customers, createOrder, updateOrderStatus, markOrderPaid, recordManualRefund, exportToCSV, showConfirm, showToast, storeSettings } = useContext(AppContext);
  const [isRefunding, setIsRefunding] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  
  // View Toggle: Table View vs Shopify Create Order Page View
  const [isCreatingOrderPage, setIsCreatingOrderPage] = useState(false);

  // Table View Filter States
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [filterStatus, setFilterStatus] = useState('All'); // All | pending | fulfilled | shipped
  const [searchQuery, setSearchQuery] = useState('');
  const [refundAmount, setRefundAmount] = useState('');

  // -------------------------------------------------------------
  // SHOPIFY-STYLE CREATE ORDER PAGE STATES
  // -------------------------------------------------------------
  const [draftItems, setDraftItems] = useState([]);
  const [showProductPickerModal, setShowProductPickerModal] = useState(false);
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [selectedProductIdsInModal, setSelectedProductIdsInModal] = useState([]);

  const [showCustomItemModal, setShowCustomItemModal] = useState(false);
  const [customItemTitle, setCustomItemTitle] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemQty, setCustomItemQty] = useState(1);

  // Financial adjustment states
  const [discountAmount, setDiscountAmount] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [showShippingInput, setShowShippingInput] = useState(false);

  // Payment & Status Defaults
  const [draftPaymentMethod, setDraftPaymentMethod] = useState('cod');
  const [draftPaymentStatus, setDraftPaymentStatus] = useState('pending');
  const [draftOrderStatus, setDraftOrderStatus] = useState('pending');

  // Sidebar States (Notes, Customer, Markets, Tags)
  const [notes, setNotes] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [orderTags, setOrderTags] = useState('');

  // Customer Selection & Search Dropdown
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerPincode, setCustomerPincode] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  const selectedOrder = orders.find(o => o.id === selectedOrderId);
  const panel = useShowPanel(selectedOrder?.id);

  // Filtered Orders for Table List
  const filteredOrders = orders.filter(o => {
    if (filterStatus !== 'All' && (o.status === 'delivered' ? 'fulfilled' : o.status) !== filterStatus) return false;
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      const matchId = o.id.toLowerCase().includes(q);
      const matchCustomer = String(o.customerName || '').toLowerCase().includes(q);
      const matchPhone = String(o.customerPhone || '').includes(q);
      if (!matchId && !matchCustomer && !matchPhone) return false;
    }
    return true;
  });

  // Calculate Draft Order Financials
  const draftSubtotal = draftItems.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const draftTotal = Math.max(0, draftSubtotal - Number(discountAmount) + Number(shippingFee));

  // Toggle selection of product in Shopify Modal
  const handleToggleProductInModal = (id) => {
    setSelectedProductIdsInModal(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Add all checked products from Shopify modal to draft order
  const handleAddSelectedProductsFromModal = () => {
    const productsToAdd = products.filter(p => selectedProductIdsInModal.includes(p.id));
    setDraftItems(prev => {
      let updated = prev.map(i => ({ ...i })); // copies: changing the old ones would count twice
      productsToAdd.forEach(p => {
        const option = hasOptions(p) ? p.options.find(o => !o.soldOut) || p.options[0] : null;
        const existingIndex = option ? -1 : updated.findIndex(i => i.id === p.id); // each size is a line of its own
        if (existingIndex > -1) {
          updated[existingIndex].qty += 1;
        } else {
          updated.push({
            id: p.id,
            ...(option ? { line: `${p.id}-${Date.now()}`, variant: option.name } : {}),
            title: p.title,
            price: option ? option.price : p.price,
            qty: 1,
            image: p.image,
            category: p.category,
            ...productTax(p, storeSettings)
          });
        }
      });
      return updated;
    });

    setSelectedProductIdsInModal([]);
    setShowProductPickerModal(false);
  };

  // Add Custom Item to Draft
  const handleAddCustomItem = (e) => {
    e.preventDefault();
    if (!customItemTitle || !customItemPrice) return;
    setDraftItems(prev => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        title: customItemTitle,
        price: Number(customItemPrice),
        qty: Number(customItemQty),
        image: '',
        category: 'Custom item'
      }
    ]);
    setCustomItemTitle('');
    setCustomItemPrice('');
    setCustomItemQty(1);
    setShowCustomItemModal(false);
  };

  // Update Quantity of Item in Draft
  const handleUpdateDraftQty = (id, delta) => {
    setDraftItems(prev => prev.map(item => {
      if (lineOf(item) === id) {
        const newQty = item.qty + delta;
        return newQty > 0 ? { ...item, qty: newQty } : item;
      }
      return item;
    }));
  };

  // Remove Item from Draft
  const handleRemoveDraftItem = (id) => {
    setDraftItems(prev => prev.filter(item => lineOf(item) !== id));
  };

  // Fill the form from a known customer, with the address of their last order
  const chooseCustomer = (c) => {
    const last = orders.find(o => o.shippingAddress && !isPickup(o) && customerIndex([{ phone: o.customerPhone, email: o.customerEmail }], c) === 0);
    setCustomerName(c.name);
    setCustomerPhone(c.phone);
    setCustomerEmail(c.email);
    setCustomerAddress(last?.shippingAddress.address || '');
    setCustomerCity(last?.shippingAddress.city || c.location);
    setCustomerPincode(last?.shippingAddress.pincode || '');
    setCustomerSearch('');
    setShowCustomerDropdown(false);
  };

  // Opened from the customer list with "New phone order"
  useEffect(() => {
    if (!startWith) return;
    setIsCreatingOrderPage(true);
    if (startWith.customer) chooseCustomer(startWith.customer);
    onStarted();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetDraft = () => {
    setDraftItems([]);
    [setCustomerName, setCustomerPhone, setCustomerEmail, setCustomerAddress, setCustomerCity, setCustomerPincode, setCustomerSearch, setNotes, setOrderTags].forEach(set => set(''));
    setDiscountAmount(0);
    setShippingFee(0);
    setDraftPaymentMethod('cod');
    setDraftPaymentStatus('pending');
    setDraftOrderStatus('pending');
  };

  // Submit & Save Draft Order
  const handleSaveDraftOrder = async (e) => {
    if (e) e.preventDefault();
    if (isSavingOrder) return;
    const problem = draftItems.length === 0 ? 'add at least one product or custom item'
      : !customerName.trim() ? "enter the customer's name"
        : !mobileNumber(customerPhone) ? 'enter a 10-digit mobile number'
          : customerPincode && !/^[1-9]\d{5}$/.test(customerPincode) ? 'the pincode must have 6 digits'
            : Number(discountAmount) > draftSubtotal ? 'the discount is more than the products cost' : null;
    if (problem) return showToast(`Error: ${problem}.`, 'error');

    const name = customerName.trim();
    const phone = `+91${mobileNumber(customerPhone)}`;
    setIsSavingOrder(true);
    const saved = await createOrder({
      customerName: name,
      customerEmail: customerEmail.trim(),
      customerPhone: phone,
      items: draftItems.map(({ line: _line, ...item }) => item),
      subtotal: draftSubtotal,
      depositTotal: 0,
      discountAmount: Number(discountAmount) || 0,
      shippingFee: Number(shippingFee) || 0,
      total: draftTotal,
      totalPaise: Math.round(draftTotal * 100),
      paymentMethod: draftPaymentMethod,
      paymentStatus: draftPaymentStatus,
      status: draftOrderStatus,
      shippingAddress: { name, phone, address: customerAddress.trim(), city: customerCity.trim(), pincode: customerPincode.trim() },
      orderType: 'buy',
      notes,
      tags: orderTags
    });
    setIsSavingOrder(false);
    if (!saved) return; // the reason has been shown; the form keeps what was typed
    showToast(saved.stockUpdated
      ? `Order ${saved.id} saved and its stock updated.`
      : `Order ${saved.id} saved. Its stock could not be updated automatically: please change it in Inventory.`, saved.stockUpdated ? 'success' : 'info', saved.stockUpdated ? 3500 : 9000);
    setSelectedOrderId(saved.id);
    setIsCreatingOrderPage(false);
    resetDraft();
  };

  const handleProcessRefund = (e) => {
    e.preventDefault();
    if (!selectedOrder || isRefunding) return;
    const order = selectedOrder;
    const amount = refundAmount === '' ? null : Number(refundAmount);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
      showToast('Error: enter a valid refund amount, or leave it empty for a full refund.', 'error');
      return;
    }
    const remaining = Number(order.total || 0) - Number(order.refundedPaise || 0) / 100;
    const label = `₹${(amount ?? remaining).toLocaleString('en-IN')}`;
    if ((amount ?? remaining) > remaining) {
      showToast(`Error: only ₹${remaining.toLocaleString('en-IN')} is left to refund on this order.`, 'error');
      return;
    }

    // Online payments: real refund through Razorpay (server checks the staff role)
    if (order.paymentMethod === 'razorpay' && order.razorpayPaymentId) {
      showConfirm(
        'Refund via Razorpay',
        `Send ${label} back to the customer for order #${order.id}? Razorpay processes this immediately and it cannot be undone.`,
        async () => {
          setIsRefunding(true);
          try {
            const result = await callFunction('refundRazorpayPayment', { orderId: order.id, amount });
            setRefundAmount('');
            showToast(`Refund of ₹${Number(result.amount).toLocaleString('en-IN')} sent to Razorpay (${result.refundId}).`);
          } catch (err) {
            showToast(`Error: refund failed. ${err.message}`, 'error', 7000);
          } finally {
            setIsRefunding(false);
          }
        },
        `Refund ${label}`
      );
      return;
    }

    // Cash / manual UPI: no gateway, so this only records that staff returned the money
    showConfirm(
      'Record manual refund',
      `This order was not paid online, so no money is sent automatically. Record the refund on order #${order.id} once you have returned ${label} to the customer yourself.`,
      async () => {
        if (!await recordManualRefund(order, amount ?? remaining)) return;
        setRefundAmount('');
        showToast(`Refund of ${label} recorded for order #${order.id}.`);
      },
      'Record refund'
    );
  };

  const handleStatus = async (order, status) => {
    if (await updateOrderStatus(order.id, status)) showToast(`Order #${order.id}: ${statusName({ ...order, status }).toLowerCase()}.`);
  };

  const handleMarkPaid = (order) => showConfirm(
    'Payment received',
    `Have you received ₹${Number(order.total || 0).toLocaleString('en-IN')} for order #${order.id}?`,
    async () => { if (await markOrderPaid(order.id)) showToast(`Order #${order.id} marked as paid.`); },
    'Mark as paid'
  );

  const handleCancelOrder = (order) => {
    const onServer = !!order.finalizedAt || order.source === 'storefront'; // its stock was taken by the server
    const notes = [
      `Cancel order #${order.id}?`,
      onServer && (order.status === 'shipped' ? 'Its stock is put back, so do this only once the goods have been returned.' : 'Its stock is put back.'),
      ['paid', 'partially_refunded'].includes(order.paymentStatus) && 'The payment is not refunded automatically: use "Issue refunds" as well.',
      'This cannot be undone.'
    ].filter(Boolean).join(' ');
    showConfirm('Cancel order', notes, async () => {
      // Older orders entered by staff never reduced stock, so only their status changes
      if (!onServer) {
        if (await updateOrderStatus(order.id, 'cancelled')) showToast(`Order #${order.id} cancelled.`);
        return;
      }
      setIsCancelling(true);
      try {
        await callFunction('cancelOrder', { orderId: order.id });
        showToast(`Order #${order.id} cancelled and its stock put back.`);
      } catch (err) {
        showToast(`Error: the order was not cancelled. ${err.message}`, 'error', 7000);
      } finally {
        setIsCancelling(false);
      }
    }, 'Cancel order');
  };

  const handlePrintGstLabel = (order) => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Shipping Label - ${esc(order.id)}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; text-align: center; }
            .label-box { border: 3px double #000; padding: 20px; border-radius: 8px; max-width: 450px; margin: 0 auto; text-align: left; }
            .header { border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px; display: flex; justify-content: space-between; }
            .pincode { font-size: 24px; font-weight: bold; border: 2px solid #000; padding: 5px 10px; display: inline-block; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="label-box">
            <div class="header">
              <div>
                <strong>${esc(storeSettings?.storeName || 'AyuMedCare')} Ship Label</strong><br/>
                Order ${esc(order.id)}
              </div>
              <div><strong>${order.paymentStatus === 'pending' ? `COLLECT ₹${Number(order.total || 0).toLocaleString('en-IN')}` : order.paymentStatus === 'paid' ? 'PAID' : ''}</strong></div>
            </div>
            <div>To: <strong>${esc(order.shippingAddress.name)}</strong></div>
            <div>Phone: ${esc(order.shippingAddress.phone)}</div>
            <div>Address: ${esc(order.shippingAddress.address)}</div>
            <div>City: ${esc(order.shippingAddress.city)}</div>
            <div class="pincode">PIN: ${esc(order.shippingAddress.pincode)}</div>
            <hr/>
            <div><strong>Items:</strong> ${order.items.map(i => `${esc(i.title)} (x${esc(i.qty)})`).join(', ')}</div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePrintB2bTaxInvoice = (order) => {
    const { lines, rates, interState, total } = invoiceTax(order, products, storeSettings);
    const noHsn = lines.filter(l => !l.hsnCode).length;
    if (noHsn) showToast(`${noHsn} item(s) on this invoice have no HSN code. Add it on the product page.`, 'info', 7000);
    const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const printWindow = window.open('', '_blank');

    printWindow.document.write(`
      <html>
        <head>
          <title>GST Tax Invoice - ${esc(order.id)}</title>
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
          </style>
        </head>
        <body>
          <div class="invoice-card">
            <div class="header">
              <div>
                <div class="logo">${esc(storeSettings?.storeName || 'AyuMedCare')}</div>
                <div>${esc([storeSettings?.legalEntityName, storeSettings?.addressLine1, storeSettings?.addressLine2, storeSettings?.city, storeSettings?.pincode].filter(Boolean).join(', '))}</div>
                <div><strong>GSTIN:</strong> ${esc(storeSettings?.gstNumber)} | <strong>PAN:</strong> ${esc(storeSettings?.panNumber)}</div>
              </div>
              <div style="text-align: right;">
                <h2 style="margin: 0; color: #0d9488;">TAX INVOICE</h2>
                <div style="font-size: 13px; margin-top: 6px;">Invoice No: <strong>${esc(order.invoiceNumber || order.id)}</strong></div>
                <div style="font-size: 13px;">Order: ${esc(order.id)}</div>
                <div style="font-size: 13px;">Date: ${esc(order.date)}</div>
              </div>
            </div>

            <div class="grid">
              <div class="panel">
                <h4>BILLED TO (RECIPIENT)</h4>
                <div><strong>${esc(order.gstDetails?.companyName || order.customerName)}</strong></div>
                ${order.gstDetails?.gstNumber ? `<div>GSTIN: ${esc(order.gstDetails.gstNumber)}</div>` : ''}
                ${isPickup(order) ? `<div>Collected from: ${esc(order.shippingAddress.address)}</div>` : `<div>${esc(order.shippingAddress.address)}</div>
                <div>${esc(order.shippingAddress.city)} - ${esc(order.shippingAddress.pincode)}</div>`}
                <div>Phone: ${esc(order.customerPhone)}</div>
              </div>
              <div class="panel">
                <h4>PAYMENT & STATUS</h4>
                <div>Payment Method: <strong>${esc(order.paymentMethod).toUpperCase()}</strong></div>
                <div>Payment Status: <strong>${esc(order.paymentStatus).toUpperCase()}</strong></div>
                <div>Fulfillment: <strong>${esc(order.status).toUpperCase()}</strong></div>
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
                  <th>GST</th>
                  <th>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                ${lines.map((item, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${esc(item.title)}</strong>${item.variant ? ` (${esc(item.variant)})` : ''}</td>
                    <td>${esc(item.hsnCode) || '—'}</td>
                    <td>${esc(item.qty)}</td>
                    <td>${money(item.price)}</td>
                    <td>${item.gstRate}%</td>
                    <td>${money(item.amount)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="totals">
              ${order.discountAmount > 0 ? `<div><span>Discount:</span> <span>−${money(order.discountAmount)}</span></div>` : ''}
              ${order.shippingFee > 0 ? `<div><span>Delivery:</span> <span>${money(order.shippingFee)}</span></div>` : ''}
              ${rates.map(r => `
                <div><span>Taxable value at ${r.gstRate}%:</span> <span>${money(r.taxable)}</span></div>
                ${interState
                  ? `<div><span>IGST (${r.gstRate}%):</span> <span>${money(r.tax)}</span></div>`
                  : `<div><span>CGST (${r.gstRate / 2}%):</span> <span>${money(r.tax / 2)}</span></div>
                     <div><span>SGST (${r.gstRate / 2}%):</span> <span>${money(r.tax / 2)}</span></div>`}
              `).join('')}
              <div class="grand-total"><span>Grand Total:</span> <span>${money(total)}</span></div>
              <div><small>Prices include GST.</small></div>
            </div>

            <div class="footer">
              This is a computer-generated tax invoice issued in accordance with GST Rules 2017.
            </div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // -------------------------------------------------------------
  // RENDER SHOPIFY "CREATE ORDER" PAGE VIEW
  // -------------------------------------------------------------
  if (isCreatingOrderPage) {
    const filteredProductsForPicker = products.filter(p => {
      if (productCategoryFilter !== 'All' && p.category !== productCategoryFilter) return false;
      if (!productSearchQuery.trim()) return true;
      return p.title.toLowerCase().includes(productSearchQuery.toLowerCase()) || String(p.sku || '').toLowerCase().includes(productSearchQuery.toLowerCase()) || String(p.category || '').toLowerCase().includes(productSearchQuery.toLowerCase());
    });

    const filteredCustomersForSearch = (customers || []).filter(c => {
      if (!customerSearch.trim()) return true;
      const q = customerSearch.toLowerCase();
      return c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.email.toLowerCase().includes(q);
    });

    return (
      <div className="animate-fade-in" style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '4rem' }}>
        
        {/* Top Header Breadcrumb & Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#64748b', marginBottom: '0.25rem' }}>
              <button 
                onClick={() => setIsCreatingOrderPage(false)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#2563eb', fontWeight: '700', padding: 0, display: 'flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <ArrowLeft size={16} /> Drafts
              </button>
              <span>/</span>
              <span>Create order</span>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              Create order
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              className="btn btn-outline" 
              onClick={() => { setIsCreatingOrderPage(false); resetDraft(); }}
              style={{ fontWeight: '600' }}
            >
              Discard
            </button>
            <button 
              className="btn btn-primary" 
              onClick={handleSaveDraftOrder}
              disabled={isSavingOrder}
              style={{ padding: '0.65rem 1.5rem', fontWeight: '700' }}
            >
              {isSavingOrder ? 'Saving…' : 'Save Order'}
            </button>
          </div>
        </div>

        {/* Shopify 2-Column Dashboard Grid: Main Left Pane (2/3) + Sidebar Right Cards (1/3) */}
        <div className="admin-form-split">
          
          {/* LEFT MAIN PANE */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* 1. PRODUCTS CARD */}
            <div className="card" style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Products</h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button 
                    type="button" 
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowProductPickerModal(true)}
                    style={{ fontSize: '0.8rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Plus size={14} /> Add product
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowCustomItemModal(true)}
                    style={{ fontSize: '0.8rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Plus size={14} /> Add custom item
                  </button>
                </div>
              </div>

              {/* Draft Items List */}
              {draftItems.length === 0 ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                  <ShoppingBag size={32} style={{ color: '#94a3b8', marginBottom: '0.5rem' }} />
                  <div style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: '600' }}>
                    Add a product to calculate total and view payment options
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {draftItems.map((item) => (
                    <div key={lineOf(item)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#ffffff' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <img src={item.image || undefined} alt="" style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px', backgroundColor: '#f1f5f9' }} />
                        <div>
                          <div style={{ fontSize: '0.9rem', fontWeight: '700', color: '#1e293b' }}>{item.title}</div>
                          {item.variant && (
                            <select className="form-input" aria-label={`Option for ${item.title}`} value={item.variant} style={{ margin: '0.25rem 0', padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                              onChange={(e) => {
                                const option = findOption(products.find(p => p.id === item.id), e.target.value);
                                if (option) setDraftItems(prev => prev.map(i => (lineOf(i) === lineOf(item) ? { ...i, variant: option.name, price: option.price } : i)));
                              }}>
                              {(products.find(p => p.id === item.id)?.options || [{ name: item.variant, price: item.price }]).map(o => <option key={o.name} value={o.name}>{o.name} (₹{Number(o.price).toLocaleString('en-IN')}){o.soldOut ? ', sold out' : ''}</option>)}
                            </select>
                          )}
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>₹{item.price.toLocaleString('en-IN')} each</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                        {/* Quantity Counter */}
                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden' }}>
                          <button 
                            type="button" 
                            onClick={() => handleUpdateDraftQty(lineOf(item), -1)}
                            style={{ padding: '4px 10px', border: 'none', backgroundColor: '#f1f5f9', cursor: 'pointer', fontWeight: '700' }}
                          >-</button>
                          <span style={{ padding: '0 12px', fontSize: '0.85rem', fontWeight: '700' }}>{item.qty}</span>
                          <button 
                            type="button" 
                            onClick={() => handleUpdateDraftQty(lineOf(item), 1)}
                            style={{ padding: '4px 10px', border: 'none', backgroundColor: '#f1f5f9', cursor: 'pointer', fontWeight: '700' }}
                          >+</button>
                        </div>

                        <div style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b', width: '90px', textAlign: 'right' }}>
                          ₹{(item.price * item.qty).toLocaleString('en-IN')}
                        </div>

                        <button 
                          type="button" 
                          onClick={() => handleRemoveDraftItem(lineOf(item))}
                          style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#ef4444', padding: '4px' }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. PAYMENT CARD */}
            <div className="card" style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1e293b', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                Payment
              </h3>

              {/* Financial Calculation Box */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', backgroundColor: '#fafafa', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.65rem', fontSize: '0.9rem' }}>
                  <span style={{ color: '#64748b' }}>Subtotal</span>
                  <span style={{ fontWeight: '700', color: '#1e293b' }}>₹{draftSubtotal.toLocaleString('en-IN')}</span>
                </div>

                {/* Add Discount Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', fontSize: '0.9rem' }}>
                  <button 
                    type="button" 
                    onClick={() => setShowDiscountInput(!showDiscountInput)}
                    style={{ border: 'none', background: 'none', color: '#2563eb', cursor: 'pointer', padding: 0, fontSize: '0.9rem', fontWeight: '600' }}
                  >
                    {showDiscountInput ? 'Discount' : 'Add discount'}
                  </button>
                  {showDiscountInput ? (
                    <input 
                      type="number" 
                      className="form-input" 
                      value={discountAmount} 
                      onChange={(e) => setDiscountAmount(e.target.value)} 
                      placeholder="Amount ₹"
                      style={{ width: '110px', padding: '2px 8px', fontSize: '0.85rem' }}
                    />
                  ) : (
                    <span style={{ color: '#64748b' }}>₹{discountAmount}</span>
                  )}
                </div>

                {/* Add Shipping Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', fontSize: '0.9rem' }}>
                  <button 
                    type="button" 
                    onClick={() => setShowShippingInput(!showShippingInput)}
                    style={{ border: 'none', background: 'none', color: '#2563eb', cursor: 'pointer', padding: 0, fontSize: '0.9rem', fontWeight: '600' }}
                  >
                    {showShippingInput ? 'Shipping Fee' : 'Add shipping or delivery'}
                  </button>
                  {showShippingInput ? (
                    <input 
                      type="number" 
                      className="form-input" 
                      value={shippingFee} 
                      onChange={(e) => setShippingFee(e.target.value)} 
                      placeholder="Amount ₹"
                      style={{ width: '110px', padding: '2px 8px', fontSize: '0.85rem' }}
                    />
                  ) : (
                    <span style={{ color: '#64748b' }}>₹{shippingFee}</span>
                  )}
                </div>

                {/* Tax row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', fontSize: '0.9rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.65rem' }}>
                  <span style={{ color: '#64748b' }}>GST</span>
                  <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Included in prices</span>
                </div>

                {/* Total */}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: '800', color: '#1e293b' }}>
                  <span>Total</span>
                  <span>₹{draftTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Order Fulfillment & Payment Options Controls */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Payment method</label>
                  <select className="form-input" value={draftPaymentMethod} onChange={(e) => setDraftPaymentMethod(e.target.value)}>
                    <option value="cod">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="razorpay">Razorpay payment link</option>
                    <option value="bank">Bank transfer</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Payment Status</label>
                  <select className="form-input" value={draftPaymentStatus} onChange={(e) => setDraftPaymentStatus(e.target.value)}>
                    <option value="pending">Not paid yet</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Fulfillment Status</label>
                  <select className="form-input" value={draftOrderStatus} onChange={(e) => setDraftOrderStatus(e.target.value)}>
                    <option value="pending">Pending</option>
                    <option value="shipped">Shipped</option>
                    <option value="fulfilled">Delivered</option>
                  </select>
                </div>
              </div>

            </div>

          </div>

          {/* RIGHT SIDEBAR PANE (Shopify Stacked Cards) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* CARD 1: NOTES */}
            <div className="card" style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Notes</h4>
                <button 
                  type="button" 
                  onClick={() => setIsEditingNotes(!isEditingNotes)}
                  style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
                >
                  <Edit size={16} />
                </button>
              </div>
              {isEditingNotes ? (
                <textarea 
                  className="form-input" 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)} 
                  placeholder="Add internal order notes..."
                  style={{ minHeight: '70px', fontSize: '0.85rem' }}
                />
              ) : (
                <div style={{ fontSize: '0.85rem', color: notes ? '#334155' : '#94a3b8' }}>
                  {notes || 'No notes'}
                </div>
              )}
            </div>

            {/* CARD 2: CUSTOMER (SHOPIFY EXACT MATCH DROPDOWN & SELECTED STATE) */}
            <div className="card" style={{ padding: '1.25rem' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: '800', marginBottom: '0.75rem' }}>Customer</h4>
              <div style={{ position: 'relative', marginBottom: '1rem' }}>
                <input
                  type="search"
                  className="form-input"
                  aria-label="Find an existing customer"
                  value={customerSearch}
                  onFocus={() => setShowCustomerDropdown(true)}
                  onBlur={() => setShowCustomerDropdown(false)}
                  onChange={(e) => { setCustomerSearch(e.target.value); setShowCustomerDropdown(true); }}
                  placeholder="Find an existing customer"
                />
                {showCustomerDropdown && customerSearch.trim() && (
                  <div className="card" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 30, maxHeight: '260px', overflowY: 'auto', marginTop: '4px', padding: 0 }}>
                    {filteredCustomersForSearch.length === 0
                      ? <p style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'hsl(var(--text-muted))' }}>Not found. Fill in the details below; they are added to your customers.</p>
                      : filteredCustomersForSearch.slice(0, 20).map(c => (
                        // onMouseDown: before the search box loses focus and closes the list
                        <button type="button" key={c.id} onMouseDown={(e) => { e.preventDefault(); chooseCustomer(c); }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.65rem 0.85rem', borderBottom: '1px solid hsl(var(--border))' }}>
                          <strong style={{ display: 'block', fontSize: '0.85rem' }}>{c.name}</strong>
                          <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>{c.phone}</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
              {[
                ['Name *', customerName, setCustomerName, {}],
                ['Mobile number *', customerPhone, setCustomerPhone, { type: 'tel', inputMode: 'tel' }],
                ['Email', customerEmail, setCustomerEmail, { type: 'email' }],
                ['Address', customerAddress, setCustomerAddress, { placeholder: 'House number, street, area' }],
                ['City or town', customerCity, setCustomerCity, {}],
                ['Pincode', customerPincode, setCustomerPincode, { inputMode: 'numeric', maxLength: 6 }]
              ].map(([label, value, set, props]) => (
                <div className="form-group" key={label} style={{ marginBottom: '0.75rem' }}>
                  <label className="form-label">{label}
                    <input className="form-input" {...props} value={value} onChange={(e) => set(e.target.value)} />
                  </label>
                </div>
              ))}
            </div>

            {/* CARD 4: TAGS */}
            <div className="card" style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Tags</h4>
                <Tag size={16} style={{ color: '#64748b' }} />
              </div>
              <input 
                type="text" 
                className="form-input" 
                value={orderTags} 
                onChange={(e) => setOrderTags(e.target.value)} 
                placeholder="e.g. urgent, vip, chennai"
                style={{ fontSize: '0.85rem' }}
              />
            </div>

          </div>

        </div>

        {/* SHOPIFY-STYLE "SELECT PRODUCTS" MULTI-SELECTION MODAL */}
        {showProductPickerModal && (
          <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}>
            <div className="card animate-fade-in" style={{
              backgroundColor: '#ffffff',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '85vh',
              borderRadius: '16px',
              padding: 0,
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}>
              
              {/* Modal Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Select products</h3>
                <button type="button" onClick={() => setShowProductPickerModal(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}>
                  <X size={20} />
                </button>
              </div>

              {/* Search & Filter Bar */}
              <div style={{ padding: '1rem 1.5rem 0.75rem', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={productSearchQuery} 
                      onChange={(e) => setProductSearchQuery(e.target.value)} 
                      placeholder="Search products"
                      style={{ paddingLeft: '2.25rem', borderColor: '#2563eb' }}
                    />
                    <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  </div>

                  <select 
                    className="form-input" 
                    value={productCategoryFilter} 
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                    style={{ width: '160px', fontSize: '0.85rem' }}
                  >
                    <option value="All">Search by All</option>
                    <option value="Mobility Aid">Mobility Aid</option>
                    <option value="Hospital Beds">Hospital Beds</option>
                    <option value="Respiratory Care">Respiratory Care</option>
                    <option value="Orthopedic Braces">Orthopedic Braces</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button 
                    type="button" 
                    className="btn btn-ghost btn-sm" 
                    onClick={() => { setProductSearchQuery(''); setProductCategoryFilter('All'); }}
                    style={{ fontSize: '0.75rem', color: '#64748b', padding: '2px 8px', border: '1px solid #e2e8f0' }}
                  >
                    Add filter +
                  </button>
                </div>
              </div>

              {/* Table Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '0 1.5rem' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.75rem 0.5rem', width: '36px' }}>
                        <input 
                          type="checkbox" 
                          checked={filteredProductsForPicker.length > 0 && selectedProductIdsInModal.length === filteredProductsForPicker.length} 
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedProductIdsInModal(filteredProductsForPicker.map(p => p.id));
                            } else {
                              setSelectedProductIdsInModal([]);
                            }
                          }}
                          style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                        />
                      </th>
                      <th style={{ padding: '0.75rem 0.5rem' }}>Product</th>
                      <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center', width: '100px' }}>Available</th>
                      <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right', width: '130px' }}>Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProductsForPicker.length === 0 ? (
                      <tr>
                        <td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>No products found matching filters.</td>
                      </tr>
                    ) : (
                      filteredProductsForPicker.map(p => {
                        const isChecked = selectedProductIdsInModal.includes(p.id);
                        return (
                          <tr 
                            key={p.id} 
                            style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', backgroundColor: isChecked ? '#f0f7ff' : 'transparent' }}
                            onClick={() => handleToggleProductInModal(p.id)}
                          >
                            <td style={{ padding: '0.75rem 0.5rem' }} onClick={(e) => e.stopPropagation()}>
                              <input 
                                type="checkbox" 
                                checked={isChecked} 
                                onChange={() => handleToggleProductInModal(p.id)}
                                style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                              />
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <img src={p.image || undefined} alt={p.title} style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', backgroundColor: '#f1f5f9' }} />
                                <div>
                                  <div style={{ fontWeight: '700', color: '#1e293b', lineHeight: '1.3' }}>{p.title}</div>
                                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>{p.category}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center', fontWeight: '700', color: (p.stock !== undefined ? p.stock : 20) > 0 ? '#1e293b' : '#d97706' }}>
                              {p.stock !== undefined ? p.stock : 20}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', fontWeight: '800', color: '#1e293b' }}>
                              ₹{Number(p.price || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Modal Footer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#fafafa' }}>
                <span style={{ fontSize: '0.8rem', color: '#64748b', backgroundColor: '#f1f5f9', padding: '4px 10px', borderRadius: '12px', fontWeight: '600' }}>
                  {selectedProductIdsInModal.length} / {products.length} variants selected
                </span>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button 
                    type="button" 
                    className="btn btn-outline btn-sm" 
                    onClick={() => { setSelectedProductIdsInModal([]); setShowProductPickerModal(false); }}
                    style={{ fontWeight: '600' }}
                  >
                    Cancel
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-primary btn-sm" 
                    disabled={selectedProductIdsInModal.length === 0}
                    onClick={handleAddSelectedProductsFromModal}
                    style={{ fontWeight: '700', padding: '0.5rem 1.25rem', opacity: selectedProductIdsInModal.length === 0 ? 0.5 : 1 }}
                  >
                    Add
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* MODAL: ADD CUSTOM ITEM */}
        {showCustomItemModal && (
          <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}>
            <div className="card animate-fade-in" style={{ backgroundColor: '#ffffff', maxWidth: '450px', width: '100%', borderRadius: '12px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Add custom item</h3>
                <button type="button" onClick={() => setShowCustomItemModal(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}>
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddCustomItem}>
                <div className="form-group">
                  <label className="form-label">Item Title *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required 
                    value={customItemTitle} 
                    onChange={(e) => setCustomItemTitle(e.target.value)} 
                    placeholder="e.g. Special Express Cargo Setup" 
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Price (₹) *</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      required 
                      value={customItemPrice} 
                      onChange={(e) => setCustomItemPrice(e.target.value)} 
                      placeholder="1500" 
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Quantity</label>
                    <input 
                      type="number" 
                      min="1" 
                      className="form-input" 
                      value={customItemQty} 
                      onChange={(e) => setCustomItemQty(e.target.value)} 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowCustomItemModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Add Item</button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    );
  }

  // -------------------------------------------------------------
  // RENDER NORMAL ORDERS MANAGEMENT TABLE VIEW
  // -------------------------------------------------------------
  return (
    <div className="animate-fade-in">
      
      {/* Top Header Bar with "+ Create order" button on Top Right */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Order Management</h1>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem', margin: '4px 0 0' }}>Track outright purchases, fulfillment logs, manual draft orders, and print shipping labels.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button 
            className="btn btn-primary" 
            onClick={() => setIsCreatingOrderPage(true)} 
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '700', padding: '0.65rem 1.25rem' }}
          >
            <Plus size={18} /> Create Order
          </button>
          <button className="btn btn-outline" onClick={() => exportToCSV('orders_export', orders)} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <FileSpreadsheet size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div className={`admin-split ${selectedOrder ? 'has-side' : ''}`} style={{ '--side': '420px' }}>
        
        {/* Left Side: Order Listing Grid */}
        <div className="card" style={{ padding: '1.25rem' }}>
          
          {/* Filters Row */}
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem', alignItems: 'center' }}>
            <div style={{ flex: 1, minWidth: '200px', position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Search by Order ID, name, or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '2.25rem' }}
              />
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'hsl(var(--text-muted))' }} />
            </div>

            <select className="form-input" style={{ width: '180px' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="shipped">Shipped</option>
              <option value="fulfilled">Delivered</option>
              <option value="awaiting_payment">Awaiting payment</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Grid list table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid hsl(var(--border))', textAlign: 'left' }}>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Order ID</th>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Customer</th>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Date</th>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Type</th>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Total</th>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Payment</th>
                  <th style={{ padding: '0.75rem', fontWeight: '700' }}>Status</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '700' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: 'hsl(var(--text-muted))' }}>No orders found matching filters.</td>
                  </tr>
                ) : (
                  filteredOrders.map(order => (
                    <tr 
                      key={order.id} 
                      style={{ 
                        borderBottom: '1px solid hsl(var(--border))', 
                        backgroundColor: selectedOrderId === order.id ? 'hsl(var(--secondary))' : 'transparent',
                        cursor: 'pointer'
                      }}
                      onClick={() => setSelectedOrderId(order.id)}
                    >
                      <td style={{ padding: '0.75rem', fontWeight: '700', color: 'hsl(var(--primary))' }}>{order.id}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <div><strong>{order.customerName}</strong></div>
                        <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>{order.customerPhone}</div>
                      </td>
                      <td style={{ padding: '0.75rem', color: 'hsl(var(--text-muted))' }}>{order.date}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <span style={{
                          fontSize: '0.7rem',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          fontWeight: '700',
                          backgroundColor: order.orderType === 'rental' ? 'hsl(var(--accent) / 0.15)' : 'hsl(var(--secondary))',
                          color: order.orderType === 'rental' ? 'hsl(var(--accent-foreground))' : 'hsl(var(--primary))'
                        }}>
                          {order.orderType === 'rental' ? 'Rental' : 'Buy'}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', fontWeight: '700' }}>₹{Number(order.total || 0).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <span style={{
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          color: order.paymentStatus === 'paid' ? 'hsl(var(--success))' : 'hsl(var(--warning))'
                        }}>
                          {paymentLabel(order)} ({METHOD_NAMES[order.paymentMethod] || order.paymentMethod})
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <span className={`badge ${
                          order.status === 'fulfilled' ? 'badge-success' :
                          order.status === 'shipped' ? 'badge-accent' :
                          order.status === 'delivered' ? 'badge-primary' : 'badge-warning'
                        }`}>
                          {statusName(order)}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        <button 
                          className="btn btn-ghost btn-sm" 
                          onClick={(e) => { e.stopPropagation(); setSelectedOrderId(order.id); }}
                          style={{ padding: '4px 8px' }}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>

        {/* Right Side Drawer: Detailed Fulfillment / Label Print */}
        {selectedOrder && (
          <aside ref={panel} className="card animate-fade-in" style={{ padding: '1.5rem', border: '2px solid hsl(var(--primary))' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid hsl(var(--border))', paddingBottom: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '800' }}>Order Details #{selectedOrder.id}</h3>
                <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Placed on {selectedOrder.date}</span>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedOrderId('')}>Close</button>
            </div>

            {/* Customer Info */}
            <div style={{ marginBottom: '1.25rem', fontSize: '0.85rem' }}>
              <div style={{ fontWeight: '700', color: 'hsl(var(--primary))', marginBottom: '0.25rem' }}>{isPickup(selectedOrder) ? 'CUSTOMER & STORE PICKUP' : 'CUSTOMER & DELIVERY ADDRESS'}</div>
              <div><strong>Name:</strong> {selectedOrder.customerName}</div>
              <div><strong>Phone:</strong> {selectedOrder.customerPhone}</div>
              {selectedOrder.customerEmail && <div><strong>Email:</strong> {selectedOrder.customerEmail}</div>}
              <div style={{ marginTop: '0.5rem', backgroundColor: 'hsl(var(--secondary))', padding: '0.5rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                <div><strong>{isPickup(selectedOrder) ? 'Customer collects from:' : 'Shipping Address:'}</strong></div>
                <div>{[selectedOrder.shippingAddress?.address, selectedOrder.shippingAddress?.city, selectedOrder.shippingAddress?.pincode].filter(Boolean).join(', ') || 'No address given'}</div>
              </div>
            </div>

            {/* Order Items */}
            <div style={{ marginBottom: '1.25rem', fontSize: '0.85rem' }}>
              <div style={{ fontWeight: '700', color: 'hsl(var(--primary))', marginBottom: '0.5rem' }}>PURCHASED ITEMS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {selectedOrder.items.map((item, index) => (
                  <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid hsl(var(--border))', paddingBottom: '0.4rem' }}>
                    <div>
                      <div style={{ fontWeight: '600' }}>{item.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Qty: {item.qty} × ₹{item.price}</div>
                    </div>
                    <div style={{ fontWeight: '700' }}>₹{(item.price * item.qty).toLocaleString('en-IN')}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontWeight: '800', fontSize: '0.95rem' }}>
                <span>Total Amount:</span>
                <span>₹{Number(selectedOrder.total || 0).toLocaleString('en-IN')}</span>
              </div>
              <div style={{ marginTop: '0.35rem' }}>Payment: <strong>{paymentLabel(selectedOrder)}</strong>{selectedOrder.refundedPaise > 0 && ` (₹${(selectedOrder.refundedPaise / 100).toLocaleString('en-IN')} refunded)`}</div>
              {selectedOrder.notes && <div style={{ marginTop: '0.35rem' }}>Notes: {selectedOrder.notes}</div>}
            </div>

            {/* Quick Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem' }}>
              {!isPickup(selectedOrder) && <button className="btn btn-primary btn-sm" onClick={() => handlePrintGstLabel(selectedOrder)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                <Printer size={14} /> Print GST Courier Shipping Label
              </button>}

              <button className="btn btn-outline btn-sm" onClick={() => handlePrintB2bTaxInvoice(selectedOrder)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontWeight: '700' }}>
                <FileSpreadsheet size={14} /> Print 1-Click B2B Tax Invoice
              </button>

              {selectedOrder.paymentStatus === 'pending' && selectedOrder.status !== 'cancelled' && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => handleMarkPaid(selectedOrder)}>
                  <Check size={14} aria-hidden="true" /> Mark as paid
                </button>
              )}

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                {!['fulfilled', 'delivered', 'cancelled', 'awaiting_payment'].includes(selectedOrder.status) && (
                  <button 
                    className="btn btn-accent btn-sm" 
                    onClick={() => handleStatus(selectedOrder, 'fulfilled')}
                    style={{ flex: 1 }}
                  >
                    {isPickup(selectedOrder) ? 'Mark as collected' : 'Mark as delivered'}
                  </button>
                )}
                {!['shipped', 'fulfilled', 'delivered', 'cancelled', 'awaiting_payment'].includes(selectedOrder.status) && (
                  <button 
                    className="btn btn-secondary btn-sm" 
                    onClick={() => handleStatus(selectedOrder, 'shipped')}
                    style={{ flex: 1 }}
                  >
                    {isPickup(selectedOrder) ? 'Mark as ready to collect' : 'Mark as shipped'}
                  </button>
                )}
              </div>
              {!['cancelled', 'fulfilled', 'delivered', 'awaiting_payment'].includes(selectedOrder.status) && (
                <button type="button" className="btn btn-ghost btn-sm" disabled={isCancelling} onClick={() => handleCancelOrder(selectedOrder)} style={{ color: 'hsl(var(--destructive))' }}>
                  <Ban size={14} aria-hidden="true" /> {isCancelling ? 'Cancelling…' : 'Cancel order'}
                </button>
              )}
            </div>

            <OrderWhatsAppPanel order={selectedOrder} />

            {/* Issue Refund Form: only when there is money to give back */}
            {['paid', 'partially_refunded'].includes(selectedOrder.paymentStatus) && <div style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '700', marginBottom: '0.5rem' }}>ISSUE REFUNDS</div>
              <form onSubmit={handleProcessRefund} style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="number"
                  className="form-input"
                  placeholder="Amount (₹), empty = full"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  style={{ padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                />
                <button className="btn btn-ghost" disabled={isRefunding} style={{ padding: '0.35rem 0.75rem', color: 'hsl(var(--destructive))', fontSize: '0.8rem', border: '1px solid hsl(var(--border))' }}>{isRefunding ? 'Refunding…' : 'Refund'}</button>
              </form>
            </div>}

            {/* Timeline Logs */}
            <div style={{ borderTop: '1px solid hsl(var(--border))', marginTop: '1.25rem', paddingTop: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '700', marginBottom: '0.5rem' }}>ORDER ACTIVITY TIMELINE</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '120px', overflowY: 'auto' }}>
                {(selectedOrder.timeline || []).map((log, i) => (
                  <div key={i} style={{ fontSize: '0.7rem', borderLeft: '2px solid hsl(var(--primary))', paddingLeft: '0.5rem', marginLeft: '0.25rem' }}>
                    <span style={{ color: 'hsl(var(--text-muted))', display: 'block' }}>{log.time}</span>
                    <span>{log.text}</span>
                  </div>
                ))}
              </div>
            </div>

          </aside>
        )}

      </div>

    </div>
  );
}

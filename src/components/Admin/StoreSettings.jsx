import React, { useContext, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { DEFAULT_PICKUP_ADDRESS } from '../../cart';
import RolesSettings from './RolesSettings';
import { useEdits } from './useEdits';
import { 
  Globe, MapPin, Percent, DollarSign, Save, 
  Building, CreditCard, 
  ChevronRight, Settings, MessageSquare, Shield
} from 'lucide-react';

export default function StoreSettings() {
  const { storeSettings, updateStoreSettings, showToast } = useContext(AppContext);

  // Side Menu Active Tab State: 'payments' | 'general' | 'domain' | 'location' | 'taxes' | 'shipping' | 'whatsapp'
  const [activeSettingsTab, setActiveSettingsTab] = useState('payments');

  // What is saved now. Fields edited here are kept on top of it until they are saved.
  const s = storeSettings || {};
  const { values, changes, dirty, set, clear } = useEdits({
    storeName: s.storeName || 'AyuMedCare',
    slogan: s.slogan || '',
    storeEmail: s.storeEmail || '',
    storePhone: s.storePhone || '',
    whatsappPhone: s.whatsappPhone || '',
    domain: s.domain || 'health-care-ecommerce.vercel.app',
    addressLine1: s.addressLine1 || '',
    addressLine2: s.addressLine2 || '',
    city: s.city || '',
    state: s.state || '',
    pincode: s.pincode || '',
    country: s.country || 'India',
    taxRate: s.taxRate ?? 12,
    gstNumber: s.gstNumber || '',
    freeShippingThreshold: s.freeShippingThreshold ?? 2000,
    enablePickup: s.enablePickup ?? true,
    pickupAddress: s.pickupAddress ?? DEFAULT_PICKUP_ADDRESS,
    enableRazorpay: s.enableRazorpay ?? true,
    razorpayMerchantName: s.razorpayMerchantName || 'AyuMedCare',
    enableCod: s.enableCod ?? true,
    enableWhatsappOrders: s.enableWhatsappOrders ?? true,
    enableUpiDirect: s.enableUpiDirect ?? true,
    upiId: s.upiId || '',
    // Shown on the Terms, Privacy, Refund and Shipping pages
    legalEntityName: s.legalEntityName ?? '',
    grievanceOfficerName: s.grievanceOfficerName ?? '',
    grievanceOfficerEmail: s.grievanceOfficerEmail ?? '',
    grievanceOfficerPhone: s.grievanceOfficerPhone ?? '',
    returnWindowDays: s.returnWindowDays ?? 7,
    refundProcessingDays: s.refundProcessingDays ?? 7,
    deliveryDaysLocal: s.deliveryDaysLocal ?? '1–2',
    deliveryDaysOther: s.deliveryDaysOther ?? '3–7',
    policyEffectiveDate: s.policyEffectiveDate ?? ''
  });
  const {
    storeName, slogan, storeEmail, storePhone, whatsappPhone, domain, addressLine1, addressLine2, city, state, pincode, country,
    taxRate, gstNumber, freeShippingThreshold, enablePickup, pickupAddress, enableRazorpay, razorpayMerchantName, enableCod, enableUpiDirect, upiId
  } = values;
  const setStoreName = set('storeName');
  const setSlogan = set('slogan');
  const setStoreEmail = set('storeEmail');
  const setStorePhone = set('storePhone');
  const setWhatsappPhone = set('whatsappPhone');
  const setDomain = set('domain');
  const setAddressLine1 = set('addressLine1');
  const setAddressLine2 = set('addressLine2');
  const setCity = set('city');
  const setState = set('state');
  const setPincode = set('pincode');
  const setCountry = set('country');
  const setTaxRate = set('taxRate');
  const setGstNumber = set('gstNumber');
  const setFreeShippingThreshold = set('freeShippingThreshold');
  const setEnableRazorpay = set('enableRazorpay');
  const setRazorpayMerchantName = set('razorpayMerchantName');
  const setEnableCod = set('enableCod');
  const setEnableUpiDirect = set('enableUpiDirect');
  const setUpiId = set('upiId');

  const [saving, setSaving] = useState(false);

  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    if (!dirty) return showToast('Nothing to save: these settings are already in use.', 'info');
    const done = { ...changes };
    for (const [key, least, otherwise] of [['taxRate', 0, 0], ['freeShippingThreshold', 0, 0], ['returnWindowDays', 0, 0], ['refundProcessingDays', 1, 7]]) {
      if (key in done) done[key] = Math.max(least, Number(done[key]) || otherwise);
    }
    if (done.domain) done.domain = done.domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    setSaving(true);
    const ok = await updateStoreSettings(done);
    setSaving(false);
    if (!ok) return;
    clear(changes);
    showToast('Settings saved. The website now uses them.');
  };

  const sideMenuCategories = [
    { id: 'payments', label: 'Payments', desc: 'Razorpay, UPI & Cash on Delivery', icon: CreditCard },
    { id: 'whatsapp', label: 'WhatsApp', desc: 'Number customers message', icon: MessageSquare },
    { id: 'general', label: 'Branding & Contact', desc: 'Store Name, Email & Helpline', icon: Building },
    { id: 'domain', label: 'Custom Domain & SEO', desc: 'Domain Link & Canonical URL', icon: Globe },
    { id: 'location', label: 'Store Location', desc: 'Physical Address & City', icon: MapPin },
    { id: 'taxes', label: 'Taxes & GST', desc: 'GSTIN & Default Rate', icon: Percent },
    { id: 'shipping', label: 'Delivery & pickup', desc: 'Free delivery, store pickup', icon: DollarSign },
    { id: 'roles', label: 'Roles & Staff Permissions', desc: 'Manage Staff Scopes & Access', icon: Shield, badge: 'Security' }
  ];

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1100px', margin: '0 auto', paddingBottom: '3rem' }}>
      
      {/* Top Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.6rem', margin: 0 }}>
            <Settings size={24} style={{ color: '#2563eb' }} />
            Store Settings
          </h1>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.85rem', margin: '4px 0 0' }}>
            Select a configuration category from the side menu to view and update store parameters.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleSaveSettings} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '700', padding: '0.65rem 1.4rem' }}>
          <Save size={16} /> {saving ? 'Saving…' : dirty ? 'Save changes' : 'All changes saved'}
        </button>
      </div>

      {/* Main Layout Grid: Side Menu (260px) + Content Pane */}
      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* SIDE MENU PANEL */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '0.75rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          position: 'sticky',
          top: '20px'
        }}>
          <div style={{ padding: '0.5rem 0.75rem 0.6rem', fontSize: '0.7rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Settings Categories
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {sideMenuCategories.map(cat => {
              const Icon = cat.icon;
              const isActive = activeSettingsTab === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveSettingsTab(cat.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    padding: '0.75rem 0.85rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: isActive ? '#eff6ff' : 'transparent',
                    color: isActive ? '#2563eb' : '#334155',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease-in-out',
                    borderLeft: isActive ? '4px solid #2563eb' : '4px solid transparent'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <Icon size={18} style={{ color: isActive ? '#2563eb' : '#64748b', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: isActive ? '800' : '600', lineHeight: '1.2' }}>
                        {cat.label}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: isActive ? '#3b82f6' : '#94a3b8', marginTop: '2px' }}>
                        {cat.desc}
                      </div>
                    </div>
                  </div>
                  {cat.badge ? (
                    <span style={{ fontSize: '0.65rem', backgroundColor: isActive ? '#2563eb' : '#e2e8f0', color: isActive ? '#ffffff' : '#475569', padding: '1px 6px', borderRadius: '10px', fontWeight: '700' }}>
                      {cat.badge}
                    </span>
                  ) : (
                    <ChevronRight size={14} style={{ color: isActive ? '#2563eb' : '#cbd5e1' }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT CONTENT PANE */}
        <div>

          {/* 1. ONLINE PAYMENT GATEWAYS */}
          {activeSettingsTab === 'payments' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CreditCard size={20} style={{ color: '#2563eb' }} />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>
                    Ways to pay at checkout
                  </h3>
                </div>
                <span style={{ fontSize: '0.75rem', backgroundColor: '#eff6ff', color: '#2563eb', padding: '2px 8px', borderRadius: '12px', fontWeight: '700' }}>
                  Checkout Gateways
                </span>
              </div>

              {/* RAZORPAY SECTION */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '1.25rem', marginBottom: '1.5rem', backgroundColor: '#fafafa' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ backgroundColor: '#02042b', color: '#3395ff', fontWeight: '800', fontSize: '0.85rem', padding: '4px 10px', borderRadius: '4px' }}>
                      Razorpay
                    </span>
                    <strong style={{ fontSize: '0.9rem', color: '#1e293b' }}>Razorpay Gateway (UPI, Cards, NetBanking, Wallets)</strong>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '700', color: enableRazorpay ? '#16a34a' : '#64748b' }}>
                    <input 
                      type="checkbox" 
                      checked={enableRazorpay} 
                      onChange={(e) => setEnableRazorpay(e.target.checked)} 
                      style={{ accentColor: '#2563eb', width: '16px', height: '16px' }}
                    />
                    {enableRazorpay ? 'Active on Checkout' : 'Disabled'}
                  </label>
                </div>

                {enableRazorpay && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} className="animate-fade-in">
                    <div style={{ fontSize: '0.8rem', color: '#475569', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.65rem 0.75rem', lineHeight: '1.5' }}>
                      The Razorpay key and secret are kept on the server (<code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in Cloud Functions), not here.
                      Test or live payments depend on which key is set there.
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Merchant Name Displayed on Checkout Modal</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={razorpayMerchantName} 
                        onChange={(e) => setRazorpayMerchantName(e.target.value)} 
                        placeholder="e.g. AyuMedCare" 
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ADDITIONAL ONLINE PAYMENT OPTIONS */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', backgroundColor: '#ffffff' }}>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', marginBottom: '0.5rem' }}>
                    <strong style={{ fontSize: '0.85rem', color: '#1e293b' }}>Direct UPI Payments (GooglePay / PhonePe)</strong>
                    <input 
                      type="checkbox" 
                      checked={enableUpiDirect} 
                      onChange={(e) => setEnableUpiDirect(e.target.checked)}
                    />
                  </label>
                  {enableUpiDirect && (
                    <input 
                      type="text" 
                      className="form-input" 
                      value={upiId} 
                      onChange={(e) => setUpiId(e.target.value)} 
                      placeholder="e.g. aeoncare@okicici"
                      style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}
                    />
                  )}
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', backgroundColor: '#ffffff' }}>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <strong style={{ fontSize: '0.85rem', color: '#1e293b', display: 'block' }}>Cash on Delivery (COD)</strong>
                      <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Allow customers to pay upon delivery at home</span>
                    </div>
                    <input 
                      type="checkbox" 
                      checked={enableCod} 
                      onChange={(e) => setEnableCod(e.target.checked)}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', marginTop: '1rem' }}>
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.85rem' }}>“Order on WhatsApp” at checkout</strong>
                      <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Customers can send you their cart and address as a message instead of ordering online</span>
                    </div>
                    <input type="checkbox" checked={values.enableWhatsappOrders} onChange={(e) => set('enableWhatsappOrders')(e.target.checked)} />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* WHATSAPP & SMS CATEGORY */}
          {activeSettingsTab === 'whatsapp' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <MessageSquare size={20} style={{ color: '#16a34a' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>WhatsApp</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>WhatsApp number</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={whatsappPhone} 
                    onChange={(e) => setWhatsappPhone(e.target.value)} 
                    placeholder="+919342563200"
                  />
                  <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    With country code. The WhatsApp buttons on the website open a chat with this number.
                  </span>
                </div>

              </div>
            </div>
          )}

          {/* 2. STORE BRANDING */}
          {activeSettingsTab === 'general' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <Building size={20} style={{ color: '#2563eb' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Store Branding & Contact</h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Store / Brand Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={storeName} 
                    onChange={(e) => setStoreName(e.target.value)} 
                    placeholder="e.g. AyuMedCare"
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Brand Slogan / Tagline</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={slogan} 
                    onChange={(e) => setSlogan(e.target.value)} 
                    placeholder="e.g. Caring for your family, right at home."
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Support Email Address</label>
                  <input 
                    type="email" 
                    className="form-input" 
                    value={storeEmail} 
                    onChange={(e) => setStoreEmail(e.target.value)} 
                    placeholder="support@aeoncare.in"
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Customer Helpline Phone</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={storePhone} 
                    onChange={(e) => setStorePhone(e.target.value)} 
                    placeholder="+91 93425 63200"
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b', margin: '0 0 0.25rem' }}>Legal & policy details</h4>
                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0 0 1rem' }}>
                  Used on the Terms, Privacy, Refund and Shipping pages. Indian e-commerce rules require a named grievance officer. Have a lawyer review the policy pages before launch.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  {[
                    ['legalEntityName', 'Registered business name', 'e.g. AyuMedCare'],
                    ['policyEffectiveDate', 'Policies effective from', 'e.g. 1 January 2027'],
                    ['grievanceOfficerName', 'Grievance officer name', 'Full name'],
                    ['grievanceOfficerEmail', 'Grievance officer email', 'grievance@yourdomain.in'],
                    ['grievanceOfficerPhone', 'Grievance officer phone', '+91 …'],
                    ['returnWindowDays', 'Return window (days after delivery)', '7', 'number'],
                    ['refundProcessingDays', 'Refund processing (business days)', '7', 'number'],
                    ['deliveryDaysLocal', 'Delivery time in your city (days)', '1–2'],
                    ['deliveryDaysOther', 'Delivery time elsewhere in India (days)', '3–7']
                  ].map(([key, label, placeholder, type]) => (
                    <div key={key} className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontWeight: '700' }}>{label}</label>
                      <input type={type || 'text'} min={type === 'number' ? 0 : undefined} className="form-input" value={values[key]} onChange={(e) => set(key)(e.target.value)} placeholder={placeholder} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. DOMAIN & SEO */}
          {activeSettingsTab === 'domain' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <Globe size={20} style={{ color: '#2563eb' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Custom Domain & SEO Link Settings</h3>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Store Custom Domain</label>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <span style={{ backgroundColor: '#f1f5f9', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRight: 'none', borderTopLeftRadius: '6px', borderBottomLeftRadius: '6px', fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
                    https://
                  </span>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={domain} 
                    onChange={(e) => setDomain(e.target.value.toLowerCase().replace(/^https?:\/\//, ''))} 
                    placeholder="e.g. aeoncare.in"
                    style={{ borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }}
                  />
                </div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  Used in Google search snippets, canonical URLs, and shareable product links.
                </span>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.8rem', color: '#334155' }}>
                <strong>Live Canonical URL Format:</strong> <code style={{ color: '#2563eb', backgroundColor: '#eff6ff', padding: '2px 6px', borderRadius: '4px' }}>https://{domain || 'health-care-ecommerce.vercel.app'}/products/example-product</code>
              </div>
            </div>
          )}

          {/* 4. LOCATION */}
          {activeSettingsTab === 'location' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <MapPin size={20} style={{ color: '#2563eb' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Physical Store Location & Business Address</h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Address Line 1</label>
                  <input type="text" className="form-input" value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Address Line 2 / Area</label>
                  <input type="text" className="form-input" value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">City</label>
                  <input type="text" className="form-input" value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">State</label>
                  <input type="text" className="form-input" value={state} onChange={(e) => setState(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Pincode</label>
                  <input type="text" className="form-input" value={pincode} onChange={(e) => setPincode(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Country</label>
                  <input type="text" className="form-input" value={country} onChange={(e) => setCountry(e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* 5. TAXES */}
          {activeSettingsTab === 'taxes' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <Percent size={20} style={{ color: '#2563eb' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Taxes & GST Configuration</h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Default GST rate (%), for products without their own</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={taxRate} 
                    onChange={(e) => setTaxRate(e.target.value)} 
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>GSTIN / Tax ID Number</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={gstNumber} 
                    onChange={(e) => setGstNumber(e.target.value)} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 6. SHIPPING */}
          {activeSettingsTab === 'shipping' && (
            <div className="card animate-fade-in" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <DollarSign size={20} style={{ color: '#2563eb' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Delivery & pickup</h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Free delivery on orders from (₹)</label>
                  <input type="number" className="form-input" value={freeShippingThreshold} onChange={(e) => setFreeShippingThreshold(e.target.value)} />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', margin: '1.5rem 0 1rem', fontWeight: 700, cursor: 'pointer' }}>
                <input type="checkbox" checked={enablePickup} onChange={(e) => set('enablePickup')(e.target.checked)} />
                Let customers collect orders from the store (free)
              </label>
              {enablePickup && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="pickup-address">Pickup address, as customers see it</label>
                  <input id="pickup-address" type="text" className="form-input" maxLength={300} value={pickupAddress} onChange={(e) => set('pickupAddress')(e.target.value)} placeholder="Door number, street, Maduravoyal, Chennai, pincode" />
                  <small style={{ color: 'hsl(var(--text-muted))' }}>Include the door number, street and pincode so customers can find you. If this is empty, pickup is not offered.</small>
                </div>
              )}
            </div>
          )}

          {/* 7. ROLES & STAFF PERMISSIONS */}
          {activeSettingsTab === 'roles' && (
            <div className="animate-fade-in">
              <RolesSettings />
            </div>
          )}

        </div>

      </div>

    </div>
  );
}

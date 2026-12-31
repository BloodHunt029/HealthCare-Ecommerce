import React, { useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { pickupPlace } from '../../cart';
import { LEGAL_PAGES } from '../../routing';
import { isTrackingId } from '../../tracking';
import { VisitChoice } from './VisitCounter';

// Policy pages built from Store Settings. These are starting drafts written for an Indian
// online seller of medical equipment (Consumer Protection (E-Commerce) Rules 2020, Digital
// Personal Data Protection Act 2023). Have them reviewed by a lawyer before launch.

function useStoreFacts() {
  const { storeSettings: s = {}, layout } = useContext(AppContext);
  const address = [s.addressLine1, s.addressLine2, s.city, s.state && s.pincode ? `${s.state} ${s.pincode}` : s.state || s.pincode, s.country]
    .filter(Boolean).join(', ');
  return {
    brand: s.storeName || 'our store',
    entity: s.legalEntityName || s.storeName || 'the seller',
    address,
    email: s.storeEmail || '',
    phone: s.storePhone || '',
    domain: s.domain || '',
    gstin: s.gstNumber || '',
    pickup: pickupPlace(s),
    city: s.city || 'our city',
    state: s.state || '',
    grievanceName: s.grievanceOfficerName || '',
    grievanceEmail: s.grievanceOfficerEmail || s.storeEmail || '',
    grievancePhone: s.grievanceOfficerPhone || s.storePhone || '',
    returnDays: Number(s.returnWindowDays ?? 7),
    refundDays: Number(s.refundProcessingDays ?? 7),
    deliveryLocal: s.deliveryDaysLocal || '1–2',
    deliveryOther: s.deliveryDaysOther || '3–7',
    freeShipping: Number(s.freeShippingThreshold || 0),
    effective: s.policyEffectiveDate || '',
    cod: s.enableCod !== false,
    online: s.enableRazorpay !== false,
    visitors: isTrackingId(layout?.visitorsId)
  };
}

const H = ({ children }) => <h2 style={{ fontSize: '1.15rem', fontWeight: '800', margin: '2rem 0 0.6rem' }}>{children}</h2>;
const P = ({ children }) => <p style={{ margin: '0 0 0.85rem' }}>{children}</p>;
const UL = ({ items }) => (
  <ul style={{ margin: '0 0 0.85rem', paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
    {items.filter(Boolean).map((t, i) => <li key={i}>{t}</li>)}
  </ul>
);
const Mail = ({ to }) => (to ? <a href={`mailto:${to}`}>{to}</a> : <em>our support email</em>);

function Grievance({ f }) {
  return (
    <>
      <H>Grievance officer</H>
      <P>
        In line with the Consumer Protection (E-Commerce) Rules, 2020 and the Digital Personal Data Protection Act, 2023,
        you can contact our grievance officer with any complaint about an order, a product or your personal data:
      </P>
      <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '0.85rem', fontSize: '0.9rem' }}>
        {f.grievanceName && <div><strong>{f.grievanceName}</strong>, Grievance Officer</div>}
        <div>{f.entity}</div>
        {f.address && <div>{f.address}</div>}
        {f.grievanceEmail && <div>Email: <Mail to={f.grievanceEmail} /></div>}
        {f.grievancePhone && <div>Phone: {f.grievancePhone}</div>}
      </div>
      <P>We acknowledge complaints within 48 hours and aim to resolve them within one month of receipt.</P>
    </>
  );
}

function Terms({ f }) {
  return (
    <>
      <P>
        These terms apply when you browse {f.domain ? <strong>{f.domain}</strong> : 'this website'} or buy from us. The website is operated by {f.entity}
        {f.address ? `, ${f.address}` : ''}{f.gstin ? ` (GSTIN ${f.gstin})` : ''}. By placing an order you agree to these terms.
      </P>
      <H>Products and medical use</H>
      <UL items={[
        'Product descriptions, images and specifications are provided for information. Minor differences in colour or finish may occur.',
        'Our products are aids for home and patient care. Information on this website is not medical advice. Consult a qualified doctor before using any device for diagnosis or treatment, and follow the manufacturer\'s instructions.',
        'Some devices are sold only against a valid prescription or for use under medical supervision; we may ask for one before dispatch.'
      ]} />
      <H>Prices and payment</H>
      <UL items={[
        'All prices are in Indian Rupees and include GST unless stated otherwise. Shipping charges, if any, are shown at checkout before you pay.',
        'The price charged is the one confirmed by our server when you place the order. If a price or stock level has changed, we show the updated amount before you pay.',
        [f.online && 'Online payments are processed securely by Razorpay; we never see or store your full card details.', f.cod && 'Cash on delivery is available on eligible orders.'].filter(Boolean).join(' ')
      ]} />
      <H>Orders</H>
      <UL items={[
        'Your order is confirmed when you receive an order number. We may cancel an order (with a full refund of anything paid) if an item is out of stock, a price was listed in error, or we cannot deliver to your address.',
        'You must give accurate contact and delivery details. You are responsible for anything done with your account.'
      ]} />
      <H>Returns, refunds and delivery</H>
      <P>See our <a href="/pages/refund-policy">Returns &amp; Refund Policy</a> and <a href="/pages/shipping-policy">Shipping &amp; Delivery Policy</a>.</P>
      <H>Warranty and liability</H>
      <UL items={[
        'Products carry the manufacturer\'s warranty where stated. Warranty claims are handled as described in the product documentation; we will help you raise them.',
        'To the extent permitted by law, we are not liable for indirect or consequential loss, or for harm caused by using a product against its instructions. Nothing in these terms limits your rights under the Consumer Protection Act, 2019.'
      ]} />
      <H>Governing law</H>
      <P>These terms are governed by the laws of India. Courts at {f.city}{f.state ? `, ${f.state}` : ''} have jurisdiction, without affecting your right to approach a consumer commission.</P>
      <Grievance f={f} />
    </>
  );
}

function Privacy({ f }) {
  return (
    <>
      <P>
        This policy explains how {f.entity} ("we") collects and uses your personal data when you use {f.domain || 'this website'}, as required by the
        Digital Personal Data Protection Act, 2023 (DPDP Act). We are the Data Fiduciary for this data.
      </P>
      <H>What we collect</H>
      <UL items={[
        'Contact and delivery details you give us: name, mobile number, email, delivery address, and GSTIN for business invoices.',
        'Order details: items, amounts, payment status and delivery status. We do not receive your card, UPI PIN or net-banking credentials; payments are handled by Razorpay.',
        'Account details if you create an account: your email, sign-in provider (for example Google), saved addresses and wishlist.',
        'Callback and enquiry requests: name, phone, pincode and what you need help with.',
        'Technical data: device and browser information and security signals used to protect checkout from abuse (Google reCAPTCHA / Firebase App Check).',
        f.visitors && 'Visit details, only if you agree: pages and products viewed, search words, shopping steps, order number and value, how you found us, device type and approximate location.'
      ]} />
      {f.visitors && <VisitChoice />}
      <H>Why we use it</H>
      <UL items={[
        'To process, deliver and support your orders, issue GST invoices and handle returns and refunds.',
        'To contact you about your order or enquiry by phone, SMS, WhatsApp or email.',
        'To prevent fraud and keep the website secure.',
        'To meet legal obligations, such as tax and accounting record-keeping.',
        'We do not sell your personal data. We send marketing messages only if you have agreed to receive them, and you can opt out at any time.'
      ]} />
      <H>Who we share it with</H>
      <UL items={[
        'Payment processing: Razorpay.',
        'Hosting, database and sign-in: Google Firebase / Google Cloud.',
        f.visitors && 'Visitor counts, only if you agree: Google Analytics, which uses cookies and may process this data outside India. We do not use it for advertising.',
        'Delivery partners, who receive only what they need to deliver your order.',
        'Government authorities, where the law requires it.'
      ]} />
      <H>How long we keep it</H>
      <P>
        We keep order and invoice records for as long as tax law requires (currently at least eight years under the GST Act). Account data is kept until you delete your account
        or ask us to erase it. Unpaid online orders are cancelled automatically after a short time.
      </P>
      <H>Your rights</H>
      <UL items={[
        'Access a summary of the personal data we hold about you and how it is used.',
        'Correct, complete or update your data (signed-in customers can edit their profile and saved addresses in My Account).',
        'Erase your data where we no longer need it for the purpose it was collected or to meet a legal obligation.',
        'Withdraw consent you have given, as easily as you gave it.',
        'Nominate another person to exercise your rights in the event of death or incapacity.',
        'Raise a grievance with us (details below) and, if unresolved, complain to the Data Protection Board of India.'
      ]} />
      <P>To exercise any right, email <Mail to={f.grievanceEmail} /> from the email or phone number linked to your order or account.</P>
      <H>Security and children</H>
      <P>
        Data is stored with Google Cloud with access limited to authorised staff. Our services are meant for adults; a child's data (under 18) should be provided by a parent or lawful guardian.
      </P>
      <Grievance f={f} />
    </>
  );
}

function Refund({ f }) {
  return (
    <>
      <H>Returns</H>
      <UL items={[
        f.returnDays > 0
          ? `You can ask to return an unused product in its original, sealed packaging within ${f.returnDays} days of delivery.`
          : 'Products can be returned only if they arrive damaged, defective or different from what you ordered.',
        'For health and hygiene reasons, we cannot accept returns of opened or used personal-care and consumable items (for example adult diapers, catheters, masks, gloves, dressings), or of products customised or set up for a specific patient, unless they arrived damaged or defective.',
        'If a product arrives damaged, defective or wrong, tell us within 48 hours of delivery with photos, and we will replace it or refund you in full, including any shipping charge.'
      ]} />
      <H>How to request a return</H>
      <P>
        Contact us at <Mail to={f.email} />{f.phone ? ` or ${f.phone}` : ''} with your order number. We will arrange a pickup or tell you how to send the item back.
        Items are inspected when they reach us.
      </P>
      <H>Refunds</H>
      <UL items={[
        `Approved refunds are started within ${f.refundDays} business days of us receiving and checking the item.`,
        'Online payments are refunded to the original payment method. Your bank may take a further 5–7 business days to show the credit.',
        f.cod && 'Cash-on-delivery orders are refunded by bank transfer or UPI to an account you nominate.',
        'Shipping charges are refunded when the return is due to our error or a defective product.'
      ]} />
      <H>Cancellations</H>
      <P>
        You can cancel an order free of charge before it is shipped. Contact us with your order number. Once shipped, the returns process above applies.
        Online orders that are not paid are cancelled automatically.
      </P>
      <Grievance f={f} />
    </>
  );
}

function Shipping({ f }) {
  return (
    <>
      <H>Where we deliver</H>
      <P>We deliver across India. At checkout we ask for a 6-digit pincode; if we cannot deliver to your area, we will contact you and refund anything you have paid.</P>
      <H>Delivery times</H>
      <UL items={[
        `In and around ${f.city}: usually ${f.deliveryLocal} business days after the order is confirmed.`,
        `Elsewhere in India: usually ${f.deliveryOther} business days.`,
        'Large items such as hospital beds may need a scheduled delivery slot; we will call you to arrange it. Set-up help is available where stated on the product page.',
        'Delivery times are estimates and may be affected by stock, weather or courier delays. We will keep you informed.'
      ]} />
      {f.pickup && <>
        <H>Store pickup</H>
        <P>You can collect your order yourself, free of charge, from {f.pickup}. Choose “Store pickup” at checkout. We will call or message you when it is ready.</P>
      </>}
      <H>Shipping charges</H>
      <P>
        {f.freeShipping > 0
          ? `Shipping is free on orders of ₹${f.freeShipping.toLocaleString('en-IN')} or more. Below that, a shipping fee is shown at checkout before you pay.`
          : 'Any shipping fee is shown at checkout before you pay.'}
      </P>
      <H>Tracking your order</H>
      <P>
        You can check the status of your order at any time on our <a href="/track">order tracking page</a> using your order number and mobile number,
        or in My Account if you placed the order while signed in.
      </P>
      <H>Damaged deliveries</H>
      <P>Please check your parcel on delivery. If anything is damaged or missing, tell us within 48 hours with photos; see our <a href="/pages/refund-policy">Returns &amp; Refund Policy</a>.</P>
      <Grievance f={f} />
    </>
  );
}

const BODIES = { terms: Terms, privacy: Privacy, 'refund-policy': Refund, 'shipping-policy': Shipping };

export default function LegalPage({ page, onNavigate }) {
  const f = useStoreFacts();
  const Body = BODIES[page];
  if (!Body) return null;

  // Internal links inside the policy text navigate without reloading the page
  const handleClick = (e) => {
    const a = e.target.closest?.('a');
    const href = a?.getAttribute('href');
    if (href && href.startsWith('/') && !e.metaKey && !e.ctrlKey && !e.shiftKey && onNavigate) {
      e.preventDefault();
      onNavigate(href);
    }
  };

  return (
    <article onClick={handleClick} style={{ maxWidth: '780px', margin: '0 auto', padding: '2.5rem 1.5rem 3rem', flex: 1, width: '100%', lineHeight: 1.65, fontSize: '0.95rem', color: 'hsl(var(--text-main))' }} className="animate-fade-in">
      <h1 style={{ fontSize: '2rem', fontWeight: '800', margin: '0 0 0.35rem' }}>{LEGAL_PAGES[page]}</h1>
      <p style={{ fontSize: '0.82rem', color: 'hsl(var(--text-muted))', margin: '0 0 1.5rem' }}>
        {f.brand}{f.effective ? ` · Effective ${f.effective}` : ''}
      </p>
      <Body f={f} />
      <nav style={{ marginTop: '2.5rem', paddingTop: '1rem', borderTop: '1px solid hsl(var(--border))', display: 'flex', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
        {Object.entries(LEGAL_PAGES).filter(([key]) => key !== page).map(([key, title]) => (
          <a key={key} href={`/pages/${key}`}>{title}</a>
        ))}
      </nav>
    </article>
  );
}

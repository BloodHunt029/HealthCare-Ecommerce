import React, { useContext, useEffect, useState } from 'react';
import { Heart, LogOut, MapPin, Package, Plus, UserCircle } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { formatPrice, imageUrl } from '../../catalog';
import { checkoutErrors, maxQuantity, mobileNumber, findOption, hasOptions, isRental } from '../../cart';
import { orderDate, orderStage, paymentLabel, stageLabel } from '../../orders';
import CustomerAuth from './CustomerAuth';
import Field from './Field';
import ProductCard from './ProductCard';

const Empty = ({ icon: Icon, text, onBrowse }) => (
  <div className="cart-empty">
    <Icon size={40} aria-hidden="true" />
    <p>{text}</p>
    <button type="button" className="btn btn-primary" onClick={onBrowse}>Browse products</button>
  </div>
);

function Orders({ onNavigate, onBrowse, toggleCartOpen }) {
  const { myOrders, authUser, cart, addToCart, storeProducts, showToast } = useContext(AppContext);

  // Add everything still on sale, at today's price and within stock
  const buyAgain = (order) => {
    const missed = [];
    let added = 0;
    const adding = {};
    (order.items || []).forEach(item => {
      const product = storeProducts.find(p => String(p.id) === String(item.id));
      const already = product ? cart.filter(i => i.id === product.id).reduce((n, i) => n + i.qty, 0) + (adding[product.id] || 0) : 0;
      const option = findOption(product, item.variant);
      const sellable = product && !isRental(product) && !option?.soldOut && (option || !hasOptions(product));
      const qty = sellable ? Math.min(Number(item.qty) || 1, maxQuantity(product) - already) : 0;
      if (qty <= 0) return missed.push(item.title);
      if (qty < item.qty) missed.push(item.title);
      adding[product.id] = (adding[product.id] || 0) + qty;
      addToCart({ id: product.id, title: product.title, price: (option || product).price, image: product.image, type: 'buy', variant: item.variant || null }, qty);
      added += qty;
    });
    if (missed.length) showToast(`${added ? 'Some items are' : 'Nothing was added. These are'} not available in that quantity: ${missed.join(', ')}`, 'info', 6000);
    if (added) toggleCartOpen();
  };
  const track = (path) => (e) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  if (!myOrders?.length) return <Empty icon={Package} text={authUser ? 'You have no orders yet.' : 'No orders were placed on this device.'} onBrowse={onBrowse} />;
  return myOrders.map(order => {
    const stage = orderStage(order);
    const path = `/track/${encodeURIComponent(order.id)}`;
    return (
      <article key={order.id} className="panel">
        <div className="order-head">
          <div><h3>Order {order.id}</h3><p>{orderDate(order)}</p></div>
          {/* A guest's copy on this device isn't updated, so it doesn't claim a status */}
          {authUser && <span className={`badge ${stage === 'cancelled' ? 'badge-danger' : stage === 'delivered' ? 'badge-success' : 'badge-primary'}`}>{stageLabel(order, stage)}</span>}
        </div>
        <ul className="order-items">
          {(order.items || []).map((item, i) => (
            <li key={i}>
              {item.image && <img src={imageUrl(item.image, 100)} alt="" width="44" height="44" />}
              <span>{item.title}{item.variant ? ` (${item.variant})` : ''} × {item.qty}</span>
              <span>{formatPrice(item.lineTotal ?? item.price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="order-foot">
          <span><strong>{formatPrice(order.total)}</strong>{authUser && paymentLabel(order) && ` · ${paymentLabel(order)}`}</span>
          <div>
            <a className="btn btn-outline" href={path} onClick={track(path)}>Track</a>
            <button type="button" className="btn btn-outline" onClick={() => buyAgain(order)}>Buy again</button>
          </div>
        </div>
      </article>
    );
  });
}

const NO_ADDRESS = { name: '', phone: '', address: '', city: '', pincode: '', isDefault: false };

function Addresses() {
  const { userAddresses, addUserAddress, updateUserAddress, deleteUserAddress, customerProfile, authUser } = useContext(AppContext);
  const [editing, setEditing] = useState(null); // the address being added or edited
  const [errors, setErrors] = useState({});
  const [removing, setRemoving] = useState(null);

  const set = (name) => (e) => {
    const value = name === 'pincode' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value;
    setEditing(a => ({ ...a, [name]: value }));
    setErrors(({ [name]: _fixed, ...rest }) => rest);
  };
  const field = (name) => ({ id: `address-${name}`, value: editing[name] || '', onChange: set(name), error: errors[name] });
  const save = (e) => {
    e.preventDefault();
    const found = checkoutErrors(editing);
    setErrors(found);
    const first = ['name', 'phone', 'address', 'city', 'pincode'].find(k => found[k]);
    if (first) return document.getElementById(`address-${first}`)?.focus();
    const address = { ...editing, name: editing.name.trim(), phone: mobileNumber(editing.phone), address: editing.address.trim(), city: editing.city.trim() };
    (address.id ? updateUserAddress : addUserAddress)(address);
    setEditing(null);
  };

  if (editing) {
    return (
      <form className="panel" onSubmit={save} noValidate>
        <h3>{editing.id ? 'Edit address' : 'New address'}</h3>
        <div className="field-row">
          <Field label="Full name" autoComplete="name" {...field('name')} />
          <Field label="Mobile number" type="tel" autoComplete="tel" {...field('phone')} />
        </div>
        <Field label="Address" autoComplete="street-address" placeholder="House number, street, area" {...field('address')} />
        <div className="field-row">
          <Field label="City or town" autoComplete="address-level2" {...field('city')} />
          <Field label="Pincode" inputMode="numeric" autoComplete="postal-code" {...field('pincode')} />
        </div>
        {!(editing.id && userAddresses.find(a => a.id === editing.id)?.isDefault) && userAddresses.length > 0 && (
          <label className="check-row"><input type="checkbox" checked={!!editing.isDefault} onChange={e => setEditing(a => ({ ...a, isDefault: e.target.checked }))} /> Use this address by default</label>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">Save address</button>
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="address-grid">
        {userAddresses.map(a => (
          <div key={a.id} className="panel">
            <div className="order-head"><h3>{a.name}</h3>{a.isDefault && <span className="badge badge-primary">Default</span>}</div>
            <p>{a.address}<br />{a.city} {a.pincode}<br />{a.phone}</p>
            {removing === a.id ? (
              <div className="form-actions">
                <button type="button" className="btn btn-outline danger" onClick={() => { deleteUserAddress(a.id); setRemoving(null); }}>Yes, remove</button>
                <button type="button" className="btn btn-ghost" onClick={() => setRemoving(null)}>Keep</button>
              </div>
            ) : (
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setErrors({}); setEditing(a); }}>Edit</button>
                <button type="button" className="btn btn-ghost" onClick={() => setRemoving(a.id)}>Remove</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {userAddresses.length >= 10 ? <p>You can save up to 10 addresses.</p> : (
        <button type="button" className="btn btn-primary" onClick={() => {
          setErrors({});
          setEditing({ ...NO_ADDRESS, name: customerProfile?.name || authUser?.displayName || '', phone: customerProfile?.phone || '' });
        }}><Plus size={18} aria-hidden="true" /> Add address</button>
      )}
    </>
  );
}

function Profile() {
  const { authUser, customerProfile, updateCustomerProfile, showToast } = useContext(AppContext);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setName(customerProfile?.name || authUser?.displayName || '');
    setPhone(customerProfile?.phone || '');
  }, [customerProfile?.name, customerProfile?.phone, authUser?.displayName]);

  const save = async (e) => {
    e.preventDefault();
    if (phone.trim() && !mobileNumber(phone)) return setError('Enter a 10-digit mobile number.');
    setBusy(true);
    try {
      await updateCustomerProfile({ name, phone: mobileNumber(phone) });
      showToast('Details saved.');
    } catch {
      showToast('Your details could not be saved. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="panel" onSubmit={save} noValidate>
      <Field id="profile-email" label="Email" value={authUser.email || ''} readOnly hint="You sign in with this email." />
      <Field id="profile-name" label="Full name" autoComplete="name" maxLength={100} value={name} onChange={e => setName(e.target.value)} />
      <Field id="profile-phone" label="Mobile number" type="tel" autoComplete="tel" maxLength={20} value={phone} error={error} onChange={e => { setPhone(e.target.value); setError(''); }} />
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
    </form>
  );
}

export default function UserPortal({ setSelectedProductId, setActiveTab, toggleCartOpen, onNavigate }) {
  const { storeProducts, wishlist, toggleWishlist, authUser, authLoading, customerProfile, signOutStaff } = useContext(AppContext);
  const [chosen, setChosen] = useState('orders');

  const tabs = [
    ['orders', 'Orders', Package],
    ['addresses', 'Addresses', MapPin],
    ['wishlist', 'Wishlist', Heart],
    ...(authUser ? [['profile', 'My details', UserCircle]] : [])
  ];
  const tab = tabs.some(([id]) => id === chosen) ? chosen : 'orders';
  const title = tabs.find(([id]) => id === tab)[1];
  const browse = () => { setSelectedProductId(null); setActiveTab('catalog'); };
  const saved = storeProducts.filter(p => wishlist.includes(p.id));
  const firstName = (customerProfile?.name || authUser?.displayName || '').trim().split(/\s+/)[0];

  return (
    <div className="account-page">
      <div className="account-head">
        <div>
          <h1>{authUser && firstName ? `Hello, ${firstName}` : 'My account'}</h1>
          {authUser && <p>{authUser.email}</p>}
        </div>
        {authUser && <button type="button" className="btn btn-outline" onClick={() => { signOutStaff(); setChosen('orders'); }}><LogOut size={18} aria-hidden="true" /> Sign out</button>}
      </div>

      <div className={!authUser && !authLoading ? 'account-guest' : ''}>
        {!authUser && !authLoading && (
          <CustomerAuth title="Sign in" subtitle="See your orders, addresses and wishlist on any device. You can also order without an account." />
        )}
        <div className="account-main">
          <nav className="account-tabs" aria-label="Account">
            {tabs.map(([id, label, Icon]) => (
              <button key={id} type="button" className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setChosen(id)}>
                <Icon size={18} aria-hidden="true" /> {label}
              </button>
            ))}
          </nav>
          <section aria-label={title}>
            {!authUser && !authLoading && tab !== 'profile' && <p className="account-note">Saved on this device only.</p>}
            {authLoading ? <p role="status">Loading…</p> : (
              <>
                {tab === 'orders' && <Orders onNavigate={onNavigate} onBrowse={browse} toggleCartOpen={toggleCartOpen} />}
                {tab === 'addresses' && <Addresses />}
                {tab === 'profile' && <Profile />}
                {tab === 'wishlist' && (saved.length === 0 ? <Empty icon={Heart} text="Your wishlist is empty." onBrowse={browse} /> : (
                  <div className="product-grid">
                    {saved.map(p => (
                      <div key={p.id}>
                        <ProductCard product={p} onOpen={(id) => { setSelectedProductId(id); setActiveTab('catalog'); }} />
                        <button type="button" className="link-button" aria-label={`Remove ${p.title} from wishlist`} onClick={() => toggleWishlist(p.id)}>Remove</button>
                      </div>
                    ))}
                  </div>
                ))}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

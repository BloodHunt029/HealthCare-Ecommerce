import React, { useContext, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { useShowPanel } from './useShowPanel';
import { customerIndex } from '../../customers';
import { mobileNumber } from '../../cart';
import { customerMatches, PAGE_SIZE } from '../../adminLists';
import { PageHead, Pager, SearchField } from './ListTools';
import { UserPlus, PhoneCall, Download } from 'lucide-react';

const EMPTY = { name: '', phone: '', email: '', location: '', tags: '' };

export default function Customers({ startWith, onOpen }) {
  const onNewOrder = (customer) => onOpen('orders', { customer });
  const { customers, orders, saveCustomer, showToast, exportToCSV } = useContext(AppContext);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState(startWith?.customerId || '');
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);
  const panel = useShowPanel(selectedCustomer?.id);
  const filteredCustomers = customers.filter(c => customerMatches(c, searchQuery));
  const theirOrders = selectedCustomer ? orders.filter(o => customerIndex([selectedCustomer], { phone: o.customerPhone, email: o.customerEmail }) === 0) : [];

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    const mobile = mobileNumber(form.phone);
    if (!mobile) return showToast('Error: enter a 10-digit mobile number.', 'error');
    const known = customerIndex(customers, { phone: mobile, email: form.email }) >= 0;
    setIsSaving(true);
    const saved = await saveCustomer({ ...form, name: form.name.trim(), phone: `+91${mobile}` });
    setIsSaving(false);
    if (!saved) return; // the reason has been shown; the form keeps what was typed
    showToast(known ? 'This customer was already in the list. Their details are updated.' : 'Customer added.');
    setForm(EMPTY);
    setIsAdding(false);
  };

  return (
    <div className="animate-fade-in">
      
      <PageHead title="Customers" text="Everyone who has ordered, and people you add yourself.">
        <button className="btn btn-outline" onClick={() => exportToCSV('customers_list', customers)}><Download size={16} /> Export CSV</button>
        <button className="btn btn-outline" onClick={() => setIsAdding(true)}><UserPlus size={16} /> Add customer</button>
        <button className="btn btn-primary" onClick={() => onNewOrder(null)}><PhoneCall size={16} /> New phone order</button>
      </PageHead>

      <div className={`admin-split ${selectedCustomer || isAdding ? 'has-side' : ''}`} style={{ '--side': '400px' }}>
        
        {/* Left Side Customer list grid */}
        <div className="card admin-list">
          <div className="admin-filters"><SearchField value={searchQuery} onChange={(v) => { setSearchQuery(v); setPage(0); }} placeholder="Search by name, phone, email or city" /></div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Name</th><th>Contact</th><th>City</th><th className="num">Orders</th><th className="num">Total spent</th><th>Tags</th></tr></thead>
              <tbody>
                {filteredCustomers.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(c => (
                  <tr key={c.id} className={`open${selectedCustomerId === c.id ? ' chosen' : ''}`} onClick={() => { setSelectedCustomerId(c.id); setIsAdding(false); }}>
                    <td><button type="button" className="admin-link">{c.name || 'No name'}</button></td>
                    <td>{c.phone}{c.email && <small>{c.email}</small>}</td>
                    <td>{c.location}</td>
                    <td className="num">{c.ordersCount}</td>
                    <td className="num">₹{c.totalSpent.toLocaleString('en-IN')}</td>
                    <td><div className="admin-tags">{c.tags.map((t, idx) => <span key={idx} className="badge badge-primary">{t}</span>)}</div></td>
                  </tr>
                ))}
                {!filteredCustomers.length && <tr><td colSpan="6" className="admin-none">No customers found.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={page} total={filteredCustomers.length} onPage={setPage} />
        </div>

        {/* Right Side manual creation OR customer inspect panel */}
        {isAdding && (
          <form onSubmit={handleSave} className="card animate-fade-in">
            <h3 style={{ fontSize: '1rem', fontWeight: '800', marginBottom: '1.25rem' }}>New customer</h3>
            {[
              ['name', 'Name', { required: true }],
              ['phone', 'Mobile number', { required: true, type: 'tel' }],
              ['email', 'Email (optional)', { type: 'email' }],
              ['location', 'City or town (optional)', {}],
              ['tags', 'Tags (optional)', { placeholder: 'Separate with commas' }]
            ].map(([field, label, props]) => (
              <div className="form-group" key={field}>
                <label className="form-label">{label}
                  <input className="form-input" {...props} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
                </label>
              </div>
            ))}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={isSaving}>{isSaving ? 'Saving…' : 'Save customer'}</button>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setIsAdding(false)}>Cancel</button>
            </div>
          </form>
        )}

        {selectedCustomer && !isAdding && (
          <aside ref={panel} className="card animate-fade-in" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid hsl(var(--border))', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: '800' }}>Customer</h3>
              <button className="btn btn-ghost" style={{ padding: '4px' }} onClick={() => setSelectedCustomerId('')}>Close</button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.25rem' }}>
                {selectedCustomer.name.substring(0, 1)}
              </div>
              <div>
                <h4 style={{ fontWeight: '800', fontSize: '1.1rem' }}>{selectedCustomer.name}</h4>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              {selectedCustomer.email && <div><strong>Email:</strong> {selectedCustomer.email}</div>}
              <div><strong>Phone:</strong> {selectedCustomer.phone}</div>
              {selectedCustomer.location && <div><strong>City:</strong> {selectedCustomer.location}</div>}
              {selectedCustomer.notes && <div><strong>Notes:</strong> {selectedCustomer.notes}</div>}
              <div><strong>Total Spend:</strong> ₹{selectedCustomer.totalSpent.toLocaleString('en-IN')}</div>
              <div><strong>Orders:</strong> {selectedCustomer.ordersCount}</div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginBottom: '1.25rem' }} onClick={() => onNewOrder(selectedCustomer)}><PhoneCall size={14} aria-hidden="true" /> New order for this customer</button>

            {theirOrders.length > 0 && <div style={{ marginBottom: '1rem' }}>
              <h4 style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}>Their orders</h4>
              {theirOrders.slice(0, 10).map(o => (
                <button key={o.id} type="button" className="admin-row-button" onClick={() => onOpen('orders', { orderId: o.id })}><span><strong>{o.id}</strong><small>{o.date}</small></span><b>₹{Number(o.total || 0).toLocaleString('en-IN')}</b></button>
              ))}
            </div>}

            <div style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '700', marginBottom: '0.5rem' }}>Tags</div>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {selectedCustomer.tags.map((t, i) => (
                  <span key={i} className="badge badge-primary">{t}</span>
                ))}
              </div>
            </div>
          </aside>
        )}

      </div>
    </div>
  );
}

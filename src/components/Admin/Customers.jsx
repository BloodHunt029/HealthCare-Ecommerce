import React, { useContext, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { useShowPanel } from './useShowPanel';
import { customerIndex } from '../../customers';
import { mobileNumber } from '../../cart';
import { UserPlus, Search, PhoneCall, Download } from 'lucide-react';

const EMPTY = { name: '', phone: '', email: '', location: '', tags: '' };

export default function Customers({ onNewOrder }) {
  const { customers, saveCustomer, showToast, exportToCSV } = useContext(AppContext);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);
  const panel = useShowPanel(selectedCustomer?.id);
  const q = searchQuery.trim().toLowerCase();
  const filteredCustomers = customers.filter(c => [c.name, c.email, c.phone].some(v => v.toLowerCase().includes(q)));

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
      
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800' }}>Customers</h1>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>Everyone who has ordered, and people you add yourself.</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }} onClick={() => exportToCSV('customers_list', customers)}>
            <Download size={16} /> Export CSV
          </button>
          <button className="btn btn-outline" onClick={() => setIsAdding(true)}>
            <UserPlus size={16} /> Add customer
          </button>
          <button className="btn btn-primary" onClick={() => onNewOrder(null)}>
            <PhoneCall size={16} /> New phone order
          </button>
        </div>
      </div>

      <div className={`admin-split ${selectedCustomer || isAdding ? 'has-side' : ''}`} style={{ '--side': '400px' }}>
        
        {/* Left Side Customer list grid */}
        <div className="card" style={{ padding: '1.25rem' }}>
          
          <div className="form-group" style={{ maxWidth: '400px' }}>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Search by name, email, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '2.25rem' }}
              />
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'hsl(var(--text-muted))' }} />
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid hsl(var(--border))', color: 'hsl(var(--text-muted))' }}>
                  <th style={{ padding: '0.5rem' }}>Name</th>
                  <th>Contact</th>
                  <th>City</th>
                  <th>Orders</th>
                  <th>Total spent</th>
                  <th>Tags</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map(c => (
                  <tr 
                    key={c.id} 
                    style={{ 
                      borderBottom: '1px solid hsl(var(--border))',
                      cursor: 'pointer',
                      backgroundColor: selectedCustomerId === c.id ? 'hsl(var(--secondary) / 0.3)' : 'transparent'
                    }}
                    onClick={() => { setSelectedCustomerId(c.id); setIsAdding(false); }}
                  >
                    <td style={{ padding: '0.75rem 0.5rem', fontWeight: '700' }}>{c.name}</td>
                    <td>
                      <div>{c.email}</div>
                      <div style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem' }}>{c.phone}</div>
                    </td>
                    <td>{c.location}</td>
                    <td style={{ fontWeight: '600' }}>{c.ordersCount}</td>
                    <td style={{ fontWeight: '700' }}>₹{c.totalSpent.toLocaleString('en-IN')}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                        {c.tags.map((t, idx) => (
                          <span key={idx} className="badge badge-primary" style={{ fontSize: '0.65rem' }}>{t}</span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>Inspect</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
              <h3 style={{ fontSize: '1rem', fontWeight: '800' }}>Inspect Customer Profile</h3>
              <button className="btn btn-ghost" style={{ padding: '4px' }} onClick={() => setSelectedCustomerId('')}>Close</button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.25rem' }}>
                {selectedCustomer.name.substring(0, 1)}
              </div>
              <div>
                <h4 style={{ fontWeight: '800', fontSize: '1.1rem' }}>{selectedCustomer.name}</h4>
                <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Client ID: {selectedCustomer.id}</span>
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

            <div style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '700', marginBottom: '0.5rem' }}>SEGMENTATION LABELS</div>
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

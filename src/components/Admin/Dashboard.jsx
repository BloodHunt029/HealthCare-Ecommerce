import React, { useContext, useMemo, useState } from 'react';
import { ArrowUpRight, Inbox, IndianRupee, Receipt, ShieldAlert, ShoppingBag } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { canOpen } from '../../adminAccess';
import { paymentLabel } from '../../orders';
import { dateRange, orderDay, ordersBetween, saleAmount, salesChart } from '../../sales';
import { addDays, istDate } from '../../time';

const PRESETS = {
  today: 'Today', yesterday: 'Yesterday', '7days': 'Last 7 days', '30days': 'Last 30 days',
  this_month: 'This month', last_month: 'Last month', all_time: 'All time', custom: 'Choose dates'
};
const rupees = (amount) => `₹${Math.round(amount).toLocaleString('en-IN')}`;

function StatCard({ icon: Icon, label, value, note }) {
  return (
    <div className="card" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
      <div style={{ backgroundColor: 'hsl(var(--secondary))', color: 'hsl(var(--secondary-foreground))', padding: '0.75rem', borderRadius: '12px' }}>
        <Icon size={24} aria-hidden="true" />
      </div>
      <div>
        <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', fontWeight: '600', display: 'block' }}>{label}</span>
        <strong style={{ fontSize: '1.35rem' }}>{value}</strong>
        {note && <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', display: 'block' }}>{note}</span>}
      </div>
    </div>
  );
}

export default function Dashboard({ setActiveAdminTab }) {
  const { orders, products, leads, layout, userRole } = useContext(AppContext);
  const today = istDate();
  const [preset, setPreset] = useState('7days');
  const [customStart, setCustomStart] = useState(addDays(today, -6));
  const [customEnd, setCustomEnd] = useState(today);

  const seesOrders = canOpen('orders', userRole);
  const seesProducts = canOpen('products', userRole);
  const shown = (key) => layout?.adminDashboardWidgets?.[key] !== false;

  const range = useMemo(() => dateRange(preset, today, { start: customStart, end: customEnd }), [preset, today, customStart, customEnd]);
  const sold = useMemo(() => ordersBetween(orders, range), [orders, range]);
  const chart = useMemo(() => salesChart(sold, range), [sold, range]);
  const recent = useMemo(() => [...sold].sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || ''))).slice(0, 5), [sold]);

  const sales = sold.reduce((sum, o) => sum + saleAmount(o), 0);
  const highest = Math.max(1, ...chart.map(b => b.sales));
  // Work to do now, whatever dates are chosen above
  const toSend = orders.filter(o => o.status === 'pending').length;
  const lowStock = products.filter(p => p.stock <= (p.lowStockThreshold || 5)).length;
  const newLeads = leads.filter(l => (l.status || 'new') === 'new').length;

  const tasks = [
    seesOrders && toSend > 0 && [`${toSend} ${toSend === 1 ? 'order' : 'orders'} to send`, 'orders'],
    seesOrders && newLeads > 0 && [`${newLeads} ${newLeads === 1 ? 'person is' : 'people are'} waiting for a call back`, 'leads'],
    seesProducts && lowStock > 0 && [`${lowStock} products are low in stock`, 'products']
  ].filter(Boolean);

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0 }}>Home</h1>
        {seesOrders && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            {preset === 'custom' && (
              <>
                <input type="date" className="form-input" aria-label="From" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} style={{ width: 'auto' }} />
                <input type="date" className="form-input" aria-label="To" value={customEnd} min={customStart} max={today} onChange={(e) => setCustomEnd(e.target.value)} style={{ width: 'auto' }} />
              </>
            )}
            <select className="form-input" aria-label="Dates" value={preset} onChange={(e) => setPreset(e.target.value)} style={{ width: 'auto' }}>
              {Object.entries(PRESETS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        {seesOrders && shown('showRevenue') && <StatCard icon={IndianRupee} label="Sales" value={rupees(sales)} note="After discounts and refunds" />}
        {seesOrders && shown('showTotalOrders') && <StatCard icon={ShoppingBag} label="Orders" value={sold.length} />}
        {seesOrders && shown('showConversionRate') && <StatCard icon={Receipt} label="Average order" value={sold.length ? rupees(sales / sold.length) : '–'} />}
        {seesOrders && shown('showFulfillment') && <StatCard icon={Inbox} label="Orders to send" value={toSend} note="All dates" />}
        {seesProducts && shown('showTotalProducts') && <StatCard icon={ShoppingBag} label="Products" value={products.length} />}
        {seesProducts && shown('showLowStock') && <StatCard icon={ShieldAlert} label="Low in stock" value={lowStock} />}
      </div>

      {shown('showTaskCenter') && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem' }}>To do</h2>
          {tasks.length === 0
            ? <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>Nothing is waiting for you.</p>
            : tasks.map(([text, tab]) => (
              <div key={tab} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.5rem 0', fontSize: '0.875rem' }}>
                <span>{text}</span>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveAdminTab(tab)}>Open</button>
              </div>
            ))}
        </div>
      )}

      {seesOrders && shown('showSalesChart') && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem' }}>Sales, {PRESETS[preset].toLowerCase()}</h2>
          {sales === 0
            ? <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>No sales in these dates.</p>
            : (
              <div style={{ overflowX: 'auto' }}>
                <div style={{ height: '240px', display: 'flex', alignItems: 'stretch', minWidth: `${chart.length * 56}px` }}>
                  {chart.map(bar => (
                    <div key={bar.label} data-bar={bar.sales} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}>
                      {bar.sales > 0 && <span style={{ color: 'hsl(var(--text-muted))' }}>{rupees(bar.sales)}</span>}
                      <div style={{ width: '60%', maxWidth: '64px', height: `${(bar.sales / highest) * 160}px`, backgroundColor: 'hsl(var(--primary))', borderRadius: '4px 4px 0 0' }} />
                      <span style={{ fontWeight: '600', minHeight: '2.2em' }}>{bar.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {seesOrders && shown('showRecentTransactions') && (
        <div className="card">
          <h2 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem' }}>Latest orders</h2>
          {recent.length === 0
            ? <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>No orders in these dates.</p>
            : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid hsl(var(--border))' }}>
                      <th style={{ padding: '0.5rem' }}>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th><span className="sr-only">Open</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map(o => (
                      <tr key={o.id} style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                        <td style={{ padding: '0.75rem 0.5rem', fontWeight: '700' }}>{o.id}</td>
                        <td>{o.customerName}</td>
                        <td>{orderDay(o)}</td>
                        <td>₹{Number(o.total || 0).toLocaleString('en-IN')}</td>
                        <td>{paymentLabel(o)}</td>
                        <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveAdminTab('orders')}>Orders <ArrowUpRight size={14} aria-hidden="true" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      )}
    </div>
  );
}

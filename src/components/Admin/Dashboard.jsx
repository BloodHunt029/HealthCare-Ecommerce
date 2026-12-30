import React, { useContext, useMemo, useState } from 'react';
import { ChevronRight, Inbox, IndianRupee, Plus, Receipt, ShieldAlert, ShoppingBag, Boxes } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { canOpen } from '../../adminAccess';
import { paymentLabel } from '../../orders';
import { dateRange, orderDay, ordersBetween, saleAmount, salesChart } from '../../sales';
import { addDays, istDate, istStamp } from '../../time';
import { bestSellers, hasNoPhoto, inTab, isLowStock, isSoldOut, ORDER_TABS, percentChange, previousRange, PRODUCT_TABS } from '../../adminLists';

const SAMPLE_GST = '33AAAAA0000A1Z5'; // came with the shop's first settings; never a real number

const PRESETS = {
  today: 'Today', yesterday: 'Yesterday', '7days': 'Last 7 days', '30days': 'Last 30 days',
  this_month: 'This month', last_month: 'Last month', all_time: 'All time', custom: 'Choose dates'
};
const rupees = (amount) => `₹${Math.round(amount).toLocaleString('en-IN')}`;

function StatCard({ icon: Icon, label, value, note, change }) {
  return (
    <div className="card admin-stat">
      <Icon size={18} aria-hidden="true" />
      <span>{label}</span>
      <strong>{value}</strong>
      {change != null && <em className={change > 0 ? 'up' : change < 0 ? 'down' : ''}>{change > 0 ? '▲' : change < 0 ? '▼' : ''} {change === 0 ? 'Same as before' : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than before`}</em>}
      {note && <small>{note}</small>}
    </div>
  );
}

export default function Dashboard({ onOpen }) {
  const { orders, products, leads, layout, userRole, storeSettings, productsLoaded } = useContext(AppContext);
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
  const before = useMemo(() => { const r = previousRange(range); return r ? ordersBetween(orders, r) : []; }, [orders, range]);
  const salesBefore = before.reduce((sum, o) => sum + saleAmount(o), 0);
  const best = useMemo(() => bestSellers(orders, range), [orders, range]);
  const hour = Number(istStamp().slice(11, 13));

  // Work to do now, whatever dates are chosen above
  const onSale = useMemo(() => products.filter(inTab(PRODUCT_TABS, 'active')), [products]);
  const toSend = orders.filter(inTab(ORDER_TABS, 'tosend')).length;
  const toCollect = orders.filter(inTab(ORDER_TABS, 'unpaid'));
  const lowStock = onSale.filter(isLowStock).length;
  const soldOut = onSale.filter(isSoldOut).length;
  const noPhoto = onSale.filter(hasNoPhoto).length;
  const newLeads = leads.filter(l => (l.status || 'new') === 'new').length;
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

  const tasks = [
    seesOrders && toSend > 0 && [many(toSend, 'order to send', 'orders to send'), 'orders', { tab: 'tosend' }],
    seesOrders && newLeads > 0 && [many(newLeads, 'person is waiting for a call back', 'people are waiting for a call back'), 'leads'],
    seesOrders && toCollect.length > 0 && [`${many(toCollect.length, 'order', 'orders')} not paid yet, ${rupees(toCollect.reduce((sum, o) => sum + (Number(o.total) || 0), 0))} to collect`, 'orders', { tab: 'unpaid' }],
    seesProducts && soldOut > 0 && [many(soldOut, 'product is sold out', 'products are sold out'), 'inventory', { tab: 'soldout' }],
    seesProducts && lowStock > 0 && [many(lowStock, 'product is low in stock', 'products are low in stock'), 'inventory', { tab: 'low' }],
    seesProducts && productsLoaded && noPhoto > 0 && [many(noPhoto, 'product has no photo', 'products have no photo'), 'products', { tab: 'nophoto' }],
    canOpen('settings', userRole) && storeSettings?.gstNumber === SAMPLE_GST && ['The GST number is still a sample. Enter your own before sending invoices.', 'settings']
  ].filter(Boolean);

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 className="admin-greeting">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</h1>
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

      <div className="admin-stats">
        {seesOrders && shown('showRevenue') && <StatCard icon={IndianRupee} label="Sales" value={rupees(sales)} change={percentChange(sales, salesBefore)} note="After discounts and refunds" />}
        {seesOrders && shown('showTotalOrders') && <StatCard icon={ShoppingBag} label="Orders" value={sold.length} change={percentChange(sold.length, before.length)} />}
        {seesOrders && shown('showConversionRate') && <StatCard icon={Receipt} label="Average order" value={sold.length ? rupees(sales / sold.length) : '–'} change={sold.length && before.length ? percentChange(sales / sold.length, salesBefore / before.length) : null} />}
        {seesOrders && shown('showFulfillment') && <StatCard icon={Inbox} label="Orders to send" value={toSend} note="All dates" />}
        {seesProducts && !seesOrders && shown('showTotalProducts') && <StatCard icon={ShoppingBag} label="Products on the website" value={onSale.length} />}
        {seesProducts && !seesOrders && shown('showLowStock') && <StatCard icon={ShieldAlert} label="Low in stock" value={lowStock} />}
      </div>

      {(seesOrders || seesProducts) && (
        <div className="admin-shortcuts">
          {seesOrders && <button type="button" className="btn btn-outline btn-sm" onClick={() => onOpen('orders', { customer: null })}><Plus size={15} aria-hidden="true" /> New phone order</button>}
          {seesProducts && <button type="button" className="btn btn-outline btn-sm" onClick={() => onOpen('products', { add: true })}><Plus size={15} aria-hidden="true" /> New product</button>}
          {seesProducts && <button type="button" className="btn btn-outline btn-sm" onClick={() => onOpen('inventory')}><Boxes size={15} aria-hidden="true" /> Update stock</button>}
        </div>
      )}

      {shown('showTaskCenter') && (
        <div className="card admin-tasks">
          <h2>To do</h2>
          {tasks.length === 0
            ? <p className="muted">Nothing is waiting for you.</p>
            : tasks.map(([text, ...to]) => <button key={text} type="button" onClick={() => onOpen(...to)}><span>{text}</span><ChevronRight size={16} aria-hidden="true" /></button>)}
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

      {seesOrders && (
        <div className="admin-two">
          {shown('showRecentTransactions') && (
            <div className="card">
              <h2>Latest orders</h2>
              {recent.length === 0 ? <p className="muted">No orders in these dates.</p> : recent.map(o => (
                <button key={o.id} type="button" className="admin-row-button" onClick={() => onOpen('orders', { orderId: o.id })}>
                  <span><strong>{o.customerName || o.id}</strong><small>{o.id} · {orderDay(o)} · {paymentLabel(o)}</small></span><b>{rupees(Number(o.total) || 0)}</b>
                </button>
              ))}
            </div>
          )}
          <div className="card">
            <h2>Best sellers</h2>
            {best.length === 0 ? <p className="muted">Nothing sold in these dates.</p> : best.map(b => (
              <button key={b.id || b.title} type="button" className="admin-row-button" disabled={!seesProducts || !products.some(p => p.id === b.id)} onClick={() => onOpen('products', { productId: b.id })}>
                <span><strong>{b.title}</strong><small>{b.qty} sold</small></span><b>{rupees(b.sales)}</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

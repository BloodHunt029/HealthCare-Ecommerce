import React from 'react';
import { Trash2 } from 'lucide-react';
import { formatPrice } from '../../catalog';
import { MAX_QTY } from '../../cart';

/** Lower prices for larger quantities: [{ qty, off }], `off` is how many rupees less each piece costs. */
export default function BulkPriceEditor({ tiers, prices, stock, onChange }) {
  const change = (i, field, value) => onChange(tiers.map((t, n) => (n === i ? { ...t, [field]: value } : t)));
  const low = Math.min(...prices), high = Math.max(...prices);
  const result = (off) => {
    if (!(Number(off) > 0) || !(low > Number(off))) return '';
    return `Customer pays ${formatPrice(low - off)}${high > low ? ` to ${formatPrice(high - off)}` : ''} each instead of ${formatPrice(low)}${high > low ? ` to ${formatPrice(high)}` : ''}`;
  };

  return (
    <div className="card bulk-editor" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <h3 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '0.35rem', color: '#1e293b' }}>Lower price for larger quantities</h3>
      <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>
        For example, for 5 or more, ₹10 less each. Different sizes of this product count together. Coupons still work on top.
      </p>
      {tiers.map((t, i) => (
        <div key={i} className="bulk-row">
          <label>For <input className="form-input" type="number" min="2" max={MAX_QTY} aria-label={`Quantity ${i + 1}`} value={t.qty} onChange={(e) => change(i, 'qty', e.target.value)} /> or more,</label>
          <label>₹ <input className="form-input" type="number" min="0" step="any" aria-label={`Rupees less each ${i + 1}`} value={t.off} onChange={(e) => change(i, 'off', e.target.value)} /> less each</label>
          <button type="button" className="icon" aria-label={`Delete quantity price ${i + 1}`} onClick={() => onChange(tiers.filter((_, n) => n !== i))}><Trash2 size={16} style={{ color: '#ef4444' }} /></button>
          <small>{result(t.off)}{Number(t.qty) > Number(stock) && <span> You have only {Number(stock) || 0} in stock, so shoppers don't see this yet.</span>}</small>
        </div>
      ))}
      <button type="button" className="btn btn-outline" onClick={() => onChange([...tiers, { qty: '', off: '' }])}>+ Add a quantity price</button>
    </div>
  );
}

/** Why these quantity prices can't be saved, or null. */
export function bulkProblem(tiers, prices) {
  const list = tiers.map(t => ({ qty: Number(t.qty), off: Number(t.off) }));
  if (list.some(t => !Number.isInteger(t.qty) || t.qty < 2 || t.qty > MAX_QTY)) return `each quantity price needs a whole number from 2 to ${MAX_QTY}.`;
  if (list.some(t => !(t.off > 0))) return 'enter how many rupees less each piece costs.';
  if (list.some(t => t.off >= Math.min(...prices))) return 'a quantity price takes off more than the product costs.';
  if (new Set(list.map(t => t.qty)).size < list.length) return 'two quantity prices start at the same number.';
  const sorted = list.sort((a, b) => a.qty - b.qty);
  if (sorted.some((t, i) => i && t.off <= sorted[i - 1].off)) return 'a larger quantity must take off more than a smaller one.';
  return null;
}

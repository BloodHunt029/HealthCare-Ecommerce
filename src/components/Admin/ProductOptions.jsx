import React from 'react';
import { Trash2 } from 'lucide-react';

/** Sizes, packs or colours of a product, each with its own price. They share the product's stock. */
export default function ProductOptions({ options, optionName, price, mrp, onOptions, onName }) {
  const change = (i, field, value) => onOptions(options.map((o, n) => (n === i ? { ...o, [field]: value } : o)));
  const add = () => onOptions([...options, { name: '', price: options.at(-1)?.price ?? (Number(price) || ''), mrp: options.at(-1)?.mrp ?? (Number(mrp) || ''), soldOut: false }]);

  return (
    <div className="card product-options-editor" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <h3 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '0.35rem', color: '#1e293b' }}>Sizes and other options</h3>
      <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>
        Shoppers must choose one before they can buy. All options share the stock number below; tick “Sold out” for one that has run out.
      </p>
      {options.length > 0 && (
        <>
          <label className="form-label" htmlFor="option-name">What is being chosen?</label>
          <input id="option-name" className="form-input" style={{ maxWidth: '260px', marginBottom: '1rem' }} value={optionName} maxLength={40} placeholder="Size" onChange={(e) => onName(e.target.value)} />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead><tr style={{ textAlign: 'left' }}><th>Option</th><th>Price (₹)</th><th>MRP (₹)</th><th>Sold out</th><th /></tr></thead>
            <tbody>
              {options.map((o, i) => (
                <tr key={i}>
                  <td><input className="form-input" aria-label={`Option ${i + 1} name`} value={o.name} maxLength={80} placeholder="e.g. Large" onChange={(e) => change(i, 'name', e.target.value)} /></td>
                  <td style={{ width: '110px' }}><input className="form-input" type="number" min="0" aria-label={`Option ${i + 1} price`} value={o.price} onChange={(e) => change(i, 'price', e.target.value)} /></td>
                  <td style={{ width: '110px' }}><input className="form-input" type="number" min="0" aria-label={`Option ${i + 1} MRP`} value={o.mrp || ''} onChange={(e) => change(i, 'mrp', e.target.value)} /></td>
                  <td style={{ width: '70px', textAlign: 'center' }}><input type="checkbox" aria-label={`Option ${i + 1} sold out`} checked={!!o.soldOut} onChange={(e) => change(i, 'soldOut', e.target.checked)} /></td>
                  <td style={{ width: '40px' }}><button type="button" aria-label={`Delete option ${i + 1}`} onClick={() => onOptions(options.filter((_, n) => n !== i))}><Trash2 size={16} style={{ color: '#ef4444' }} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <button type="button" className="btn btn-outline" style={{ marginTop: '0.75rem' }} onClick={add}>+ Add an option</button>
    </div>
  );
}

/** Why these options can't be saved, or null. */
export function optionsProblem(options) {
  if (!options.length) return null;
  const names = options.map(o => String(o.name).trim());
  if (options.length === 1) return 'add at least two options, or delete the only one.';
  if (names.some(n => !n)) return 'give every option a name.';
  if (new Set(names.map(n => n.toLowerCase())).size < names.length) return 'two options have the same name.';
  if (options.some(o => !(Number(o.price) > 0))) return 'give every option a price.';
  return null;
}

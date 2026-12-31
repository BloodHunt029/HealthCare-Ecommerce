import React, { useState } from 'react';
import { formatPrice } from '../../catalog';
import { findOption, priceRange } from '../../cart';

/**
 * Size, colour or pack as buttons. "Size / Colour" options become one row for each part.
 * `value` is the chosen option's name; '' until every part is chosen.
 */
export default function OptionPicker({ id = 'product-options', product, value, onChange, error }) {
  const labels = String(product.optionName || 'Size').split(' / ');
  const split = product.options.map(o => o.name.split(' / '));
  const inParts = labels.length > 1 && split.every(s => s.length === labels.length);
  const names = inParts ? split : product.options.map(o => [o.name]);
  const rows = inParts ? labels : [labels.join(' / ')];
  const [picked, setPicked] = useState(() => (value ? names[product.options.findIndex(o => o.name === value)] : null) || rows.map(() => ''));
  const showPrices = !inParts && priceRange(product).varies;

  const optionFor = (parts) => findOption(product, parts.join(' / '));
  const available = (row, name) => product.options.some((o, i) => !o.soldOut && names[i][row] === name
    && names[i].every((part, r) => r === row || !picked[r] || picked[r] === part));

  const pick = (row, name) => {
    let next = picked.map((p, r) => (r === row ? name : p));
    if (!available(row, name)) next = rows.map((_, r) => (r === row ? name : '')); // start again from this choice
    setPicked(next);
    onChange(next.every(Boolean) ? optionFor(next)?.name || '' : '');
  };

  return (
    <div className="option-picker" id={id} tabIndex={-1}>
      {rows.map((label, row) => (
        <div key={label} role="group" aria-label={label}>
          <div className="option-label">{label}{picked[row] && <>: <strong>{picked[row]}</strong></>}</div>
          <div className="option-buttons">
            {[...new Set(names.map(n => n[row]))].map(name => {
              const option = !inParts && findOption(product, name);
              const gone = inParts ? names.every((n, i) => n[row] !== name || product.options[i].soldOut) : option.soldOut;
              return (
                <button key={name} type="button" aria-pressed={picked[row] === name} disabled={gone}
                  className={!gone && !available(row, name) ? 'other' : undefined} onClick={() => pick(row, name)}>
                  <span>{name}</span>
                  {gone ? <small>Out of stock</small> : showPrices && <small>{formatPrice(option.price)}</small>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {error && <div className="field-error" role="alert">{error}</div>}
    </div>
  );
}

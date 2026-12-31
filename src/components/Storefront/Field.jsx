import React from 'react';

/** A labelled text field with its hint or error underneath. */
export default function Field({ id, label, error, optional, hint, multiline = false, ...input }) {
  const Input = multiline ? 'textarea' : 'input';
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>{label}{optional && <span className="optional"> (optional)</span>}</label>
      <Input id={id} className="form-input" aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-note` : undefined} {...input} />
      {(error || hint) && <div id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{error || hint}</div>}
    </div>
  );
}

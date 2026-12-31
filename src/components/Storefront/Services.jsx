import React, { useContext, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { SERVICES, isChennaiPincode, serviceLead, serviceRequestErrors } from '../../services';
import { siteValue } from '../../design';
import ContactButtons from './ContactButtons';
import Field from './Field';

const EMPTY = { service: SERVICES[0].id, name: '', phone: '', pincode: '', details: '' };

export default function Services() {
  const { submitLead, layout } = useContext(AppContext);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('editing'); // editing | sending | sent | failed
  const formRef = useRef(null);

  const service = SERVICES.find(s => s.id === form.service);
  const set = (field, value) => {
    setForm(f => ({ ...f, [field]: value }));
    setErrors(({ [field]: _fixed, ...rest }) => rest);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const found = serviceRequestErrors(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      formRef.current?.querySelector(`#service-${first}`)?.focus();
      return;
    }
    setStatus('sending');
    try {
      await submitLead(serviceLead(form));
      setStatus('sent');
      window.scrollTo(0, 0);
    } catch {
      setStatus('failed');
    }
  };

  if (status === 'sent') {
    return (
      <div className="narrow-page">
        <div className="order-placed" role="status">
          <CheckCircle2 size={48} className="order-placed-icon" aria-hidden="true" />
          <h1>We have your request</h1>
          <p>We'll call {form.phone} about: {service.title.toLowerCase()}.</p>
          <div className="page-help">
            <p>Want to talk sooner?</p>
            <div className="service-contact"><ContactButtons message={`Hello, I requested: ${service.title}.`} /></div>
          </div>
          <button type="button" className="link-button service-again" onClick={() => { setForm(f => ({ ...f, details: '' })); setStatus('editing'); }}>Request another service</button>
        </div>
      </div>
    );
  }

  return (
    <div className="narrow-page" data-edit="services">
      <h1>{siteValue(layout, 'servicesTitle')}</h1>
      <p className="help-lead">{siteValue(layout, 'servicesText')}</p>

      <form ref={formRef} className="checkout-main" onSubmit={handleSubmit} noValidate>
        <fieldset>
          <legend>What do you need?</legend>
          {SERVICES.map(s => (
            <label key={s.id} className={`pay-option service-option ${form.service === s.id ? 'selected' : ''}`}>
              <input type="radio" name="service" value={s.id} checked={form.service === s.id} onChange={() => set('service', s.id)} />
              <span>
                <span className="service-option-head"><strong>{s.title}</strong><span>{s.price}</span></span>
                <small>{s.note}</small>
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Your details</legend>
          <Field id="service-name" label="Your name" autoComplete="name" maxLength={100} value={form.name} error={errors.name} onChange={e => set('name', e.target.value)} />
          <div className="field-row">
            <Field id="service-phone" label="Mobile number" type="tel" autoComplete="tel" maxLength={20} value={form.phone} error={errors.phone} onChange={e => set('phone', e.target.value)} />
            <Field id="service-pincode" label="Pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode} error={errors.pincode}
              hint={form.pincode.length === 6 && !isChennaiPincode(form.pincode) ? "This looks outside Chennai. Send your request and we'll tell you if we can help." : undefined}
              onChange={e => set('pincode', e.target.value.replace(/\D/g, ''))} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="service-details">Anything we should know?<span className="optional"> (optional)</span></label>
            <textarea id="service-details" className="form-input service-details" maxLength={1000} placeholder="For example: my mother is 75 and is coming home after a hip replacement" value={form.details} onChange={e => set('details', e.target.value)} />
          </div>
        </fieldset>

        {status === 'failed' && (
          <div className="checkout-failure" role="alert">
            We couldn't send your request. Check your connection and try again, or contact us directly.
            <div><ContactButtons message={`Hello, I'd like to request: ${service.title}. My pincode is ${form.pincode}.`} /></div>
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-wide" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Request a call'}</button>
      </form>

      {status !== 'failed' && (
        <div className="page-help"><p>Coming home from hospital and need equipment quickly?</p><ContactButtons message="Hello, I need medical equipment at home urgently." /></div>
      )}
    </div>
  );
}

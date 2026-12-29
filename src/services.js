// Home services shoppers can request, and the checks on the request form.
import { mobileNumber } from './cart.js';

export const SERVICES = [
  { id: 'safety', title: 'Home safety assessment', price: '₹999',
    note: 'A therapist visits to check floors, stairs, lighting, bathroom and bedroom, then gives you a written list of what to fix to prevent falls.' },
  { id: 'setup', title: 'Equipment setup', price: 'Free with your purchase',
    note: 'We assemble and test your hospital bed, patient hoist, electric wheelchair or oxygen concentrator, and show you how to use it.' },
  { id: 'caregiver', title: 'Finding a caregiver', price: 'Price on request',
    note: 'We help you find a care assistant, nurse or physiotherapist for recovery after surgery, elderly care or long-term illness.' }
];

export const isChennaiPincode = (pincode) => /^60[01]\d{3}$/.test(pincode);

/** Problems with the request form, by field. Empty when it can be sent. */
export function serviceRequestErrors(form) {
  const errors = {};
  if (!String(form.name || '').trim()) errors.name = 'Enter your name.';
  if (!mobileNumber(form.phone)) errors.phone = 'Enter a 10-digit mobile number.';
  if (!/^[1-9]\d{5}$/.test(form.pincode || '')) errors.pincode = 'Enter a 6-digit pincode.';
  return errors;
}

/** The enquiry staff see in the admin. */
export function serviceLead(form) {
  const service = SERVICES.find(s => s.id === form.service) || SERVICES[0];
  const details = String(form.details || '').trim();
  return {
    name: form.name.trim(), phone: mobileNumber(form.phone), pincode: form.pincode,
    need: details ? `${service.title}: ${details}` : service.title
  };
}

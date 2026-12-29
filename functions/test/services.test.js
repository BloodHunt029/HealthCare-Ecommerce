import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SERVICES, isChennaiPincode, serviceLead, serviceRequestErrors } from '../../src/services.js';

const form = { service: 'setup', name: ' Test Person ', phone: '+91 90000 00000', pincode: '600041', details: ' Bed on 2nd floor ' };

test('a complete service request has no errors, with or without details', () => {
  assert.deepEqual(serviceRequestErrors(form), {});
  assert.deepEqual(serviceRequestErrors({ ...form, details: '' }), {});
});

test('missing or wrong fields are each reported', () => {
  assert.deepEqual(Object.keys(serviceRequestErrors({})), ['name', 'phone', 'pincode']);
  assert.ok(serviceRequestErrors({ ...form, phone: '12345' }).phone);
  assert.ok(serviceRequestErrors({ ...form, pincode: '0600' }).pincode);
});

test('the enquiry names the service and has a clean phone number', () => {
  assert.deepEqual(serviceLead(form), { name: 'Test Person', phone: '9000000000', pincode: '600041', need: 'Equipment setup: Bed on 2nd floor' });
  assert.equal(serviceLead({ ...form, service: 'caregiver', details: ' ' }).need, SERVICES[2].title);
});

test('Chennai pincodes start with 600 or 601', () => {
  assert.ok(isChennaiPincode('600041') && isChennaiPincode('601301'));
  assert.ok(!isChennaiPincode('641001') && !isChennaiPincode('60004'));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_NAME_LENGTH,
  MAX_CATEGORY_LENGTH,
  MAX_NOTES_LENGTH,
  validateSubscriptionInput,
  validatePaymentInput,
  validatePaymentUpdateInput,
} = require('../src/utils/validation');

test('validateSubscriptionInput enforces max lengths and types for name, category, and notes', () => {
  const longName = 'A'.repeat(MAX_NAME_LENGTH + 1);
  const longCategory = 'B'.repeat(MAX_CATEGORY_LENGTH + 1);
  const longNotes = 'C'.repeat(MAX_NOTES_LENGTH + 1);

  const errors = validateSubscriptionInput({
    name: longName,
    amount: 199,
    billingCycle: 'MONTHLY',
    nextRenewalDate: '2026-12-30',
    category: longCategory,
    notes: longNotes,
  });

  assert.equal(errors.length, 3);
  assert.match(errors[0], /Service name/);
  assert.match(errors[1], /Category/);
  assert.match(errors[2], /Notes/);

  const nonStringNotes = validateSubscriptionInput({
    name: 'Netflix',
    amount: 199,
    billingCycle: 'MONTHLY',
    nextRenewalDate: '2026-12-30',
    category: 'Entertainment',
    notes: 12345,
  });
  assert.equal(nonStringNotes.length, 1);
  assert.match(nonStringNotes[0], /Notes must be a text value/);
});

test('validatePaymentInput and validatePaymentUpdateInput validate amounts, dates, statuses, and notes', () => {
  const createErrors = validatePaymentInput({
    subscriptionId: 'sub_123',
    amount: -10,
    paymentDate: 'not-a-date',
    status: 'INVALID',
    notes: 'x'.repeat(MAX_NOTES_LENGTH + 1),
  });
  assert.equal(createErrors.length, 4);

  const updateErrors = validatePaymentUpdateInput({
    amount: 0,
    status: 'PAID',
    notes: 'Confirmed via UPI',
  });
  assert.equal(updateErrors.length, 1);
  assert.match(updateErrors[0], /positive number/);

  const validUpdate = validatePaymentUpdateInput({
    status: 'PAID',
    notes: 'Confirmed via UPI',
  });
  assert.deepEqual(validUpdate, []);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { advanceRenewalDate, formatUTCDate, getBillingCycleKey } = require('../src/utils/dates');

test('advanceRenewalDate handles weekly +7 days', () => {
  const next = advanceRenewalDate('2026-12-24', 'WEEKLY');
  assert.equal(formatUTCDate(next), '2026-12-31');
});

test('advanceRenewalDate clamps month-end dates (Jan 31 -> Feb 28 / Feb 29)', () => {
  const nonLeap = advanceRenewalDate('2026-01-31', 'MONTHLY');
  assert.equal(formatUTCDate(nonLeap), '2026-02-28');

  const leap = advanceRenewalDate('2024-01-31', 'MONTHLY');
  assert.equal(formatUTCDate(leap), '2024-02-29');
});

test('advanceRenewalDate handles quarterly and half-yearly by calendar months', () => {
  const q = advanceRenewalDate('2026-11-30', 'QUARTERLY');
  assert.equal(formatUTCDate(q), '2027-02-28');

  const h = advanceRenewalDate('2026-08-31', 'HALF_YEARLY');
  assert.equal(formatUTCDate(h), '2027-02-28');
});

test('advanceRenewalDate handles Feb 29 yearly into non-leap year', () => {
  const next = advanceRenewalDate('2024-02-29', 'YEARLY');
  assert.equal(formatUTCDate(next), '2025-02-28');
});

test('getBillingCycleKey generates deterministic cycle keys', () => {
  assert.equal(getBillingCycleKey('2026-12-30', 'MONTHLY'), 'MONTHLY:2026-12-30');
});

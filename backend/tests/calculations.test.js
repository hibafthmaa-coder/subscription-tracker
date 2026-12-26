const test = require('node:test');
const assert = require('node:assert/strict');
const { toMonthlyEquivalent, calculateTotals } = require('../src/utils/calculations');

test('toMonthlyEquivalent calculates all 5 billing cycles for 1200 INR', () => {
  assert.equal(toMonthlyEquivalent(1200, 'WEEKLY'), 5200);
  assert.equal(toMonthlyEquivalent(1200, 'MONTHLY'), 1200);
  assert.equal(toMonthlyEquivalent(1200, 'QUARTERLY'), 400);
  assert.equal(toMonthlyEquivalent(1200, 'HALF_YEARLY'), 200);
  assert.equal(toMonthlyEquivalent(1200, 'YEARLY'), 100);
});

test('calculateTotals matches PRD illustrative example and excludes non-active subscriptions', () => {
  const subs = [
    { name: 'Netflix', amount: 199, billingCycle: 'MONTHLY', category: 'Entertainment', status: 'ACTIVE' },
    { name: 'Spotify', amount: 119, billingCycle: 'MONTHLY', category: 'Music', status: 'ACTIVE' },
    { name: 'Cloud Storage', amount: 1200, billingCycle: 'YEARLY', category: 'Software', status: 'ACTIVE' },
    { name: 'Learning Platform', amount: 900, billingCycle: 'QUARTERLY', category: 'Learning', status: 'ACTIVE' },
    { name: 'Paused App', amount: 500, billingCycle: 'MONTHLY', category: 'Software', status: 'PAUSED' },
    { name: 'Cancelled App', amount: 999, billingCycle: 'MONTHLY', category: 'Entertainment', status: 'CANCELLED' },
    { name: 'Expired App', amount: 300, billingCycle: 'MONTHLY', category: 'Music', status: 'EXPIRED' },
  ];

  const totals = calculateTotals(subs);
  assert.equal(totals.activeCount, 4);
  assert.equal(totals.monthlyEquivalent, 718);
  assert.equal(totals.yearlyEquivalent, 8616);

  const categorySum = totals.categoryTotals.reduce((acc, c) => acc + c.monthlyEquivalent, 0);
  assert.equal(categorySum, 718);
});

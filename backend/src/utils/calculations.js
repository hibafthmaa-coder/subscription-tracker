const BILLING_CYCLES = ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY'];
const SUBSCRIPTION_STATUSES = ['ACTIVE', 'PAUSED', 'CANCELLED', 'EXPIRED'];
const PAYMENT_STATUSES = ['PAID', 'PENDING'];

/**
 * Convert a decimal/number/string amount to integer paise to avoid floating-point drift.
 */
function toPaise(amount) {
  const num = typeof amount === 'object' && amount !== null && typeof amount.toNumber === 'function'
    ? amount.toNumber()
    : Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromPaise(paise) {
  return Number((paise / 100).toFixed(2));
}

/**
 * Calculate the monthly equivalent in paise for a single subscription amount and billing cycle.
 */
function toMonthlyEquivalentPaise(amount, billingCycle) {
  const paise = toPaise(amount);
  switch (billingCycle) {
    case 'WEEKLY':
      return Math.round((paise * 52) / 12);
    case 'MONTHLY':
      return paise;
    case 'QUARTERLY':
      return Math.round(paise / 3);
    case 'HALF_YEARLY':
      return Math.round(paise / 6);
    case 'YEARLY':
      return Math.round(paise / 12);
    default:
      throw new Error(`Unsupported billing cycle: ${billingCycle}`);
  }
}

function toMonthlyEquivalent(amount, billingCycle) {
  return fromPaise(toMonthlyEquivalentPaise(amount, billingCycle));
}

/**
 * Calculate total monthly equivalent, yearly equivalent, and category breakdown
 * using ACTIVE subscriptions only.
 */
function calculateTotals(subscriptions) {
  const activeSubs = subscriptions.filter((sub) => sub.status === 'ACTIVE');
  let totalMonthlyPaise = 0;
  const categoryMap = new Map();

  for (const sub of activeSubs) {
    const monthlyPaise = toMonthlyEquivalentPaise(sub.amount, sub.billingCycle);
    totalMonthlyPaise += monthlyPaise;

    const category = (sub.category || 'Other').trim() || 'Other';
    categoryMap.set(category, (categoryMap.get(category) || 0) + monthlyPaise);
  }

  const totalYearlyPaise = totalMonthlyPaise * 12;
  const categoryTotals = Array.from(categoryMap.entries())
    .map(([category, paise]) => ({
      category,
      monthlyEquivalent: fromPaise(paise),
      yearlyEquivalent: fromPaise(paise * 12),
    }))
    .sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent);

  return {
    activeCount: activeSubs.length,
    monthlyEquivalent: fromPaise(totalMonthlyPaise),
    yearlyEquivalent: fromPaise(totalYearlyPaise),
    categoryTotals,
  };
}

function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

module.exports = {
  BILLING_CYCLES,
  SUBSCRIPTION_STATUSES,
  PAYMENT_STATUSES,
  toPaise,
  fromPaise,
  toMonthlyEquivalentPaise,
  toMonthlyEquivalent,
  calculateTotals,
  formatINR,
};

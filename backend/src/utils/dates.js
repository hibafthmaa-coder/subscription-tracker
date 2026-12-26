/**
 * Parse a YYYY-MM-DD string or Date into a UTC midnight Date object.
 */
function toUTCDate(input) {
  if (input instanceof Date) {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }
  if (typeof input === 'string') {
    const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const d = new Date(Date.UTC(year, month, day));
      if (
        d.getUTCFullYear() === year &&
        d.getUTCMonth() === month &&
        d.getUTCDate() === day
      ) {
        return d;
      }
    }
  }
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: ${input}`);
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

function formatUTCDate(date) {
  const d = toUTCDate(date);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysInMonthUTC(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function addDaysUTC(date, days) {
  const d = toUTCDate(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days));
}

/**
 * Add calendar months while clamping to the last valid day of the target month
 * (e.g. Jan 31 + 1 month -> Feb 28/29; Feb 29 + 12 months -> Feb 28 on non-leap year).
 */
function addMonthsClampedUTC(date, months) {
  const d = toUTCDate(date);
  const origDay = d.getUTCDate();
  const totalMonths = d.getUTCFullYear() * 12 + d.getUTCMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = daysInMonthUTC(targetYear, targetMonth);
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(origDay, maxDay)));
}

function advanceRenewalDate(currentDate, billingCycle) {
  switch (billingCycle) {
    case 'WEEKLY':
      return addDaysUTC(currentDate, 7);
    case 'MONTHLY':
      return addMonthsClampedUTC(currentDate, 1);
    case 'QUARTERLY':
      return addMonthsClampedUTC(currentDate, 3);
    case 'HALF_YEARLY':
      return addMonthsClampedUTC(currentDate, 6);
    case 'YEARLY':
      return addMonthsClampedUTC(currentDate, 12);
    default:
      throw new Error(`Unsupported billing cycle: ${billingCycle}`);
  }
}

function getBillingCycleKey(renewalDate, billingCycle) {
  return `${billingCycle}:${formatUTCDate(renewalDate)}`;
}

function formatReadableDate(date) {
  const d = toUTCDate(date);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

module.exports = {
  toUTCDate,
  formatUTCDate,
  daysInMonthUTC,
  addDaysUTC,
  addMonthsClampedUTC,
  advanceRenewalDate,
  getBillingCycleKey,
  formatReadableDate,
};

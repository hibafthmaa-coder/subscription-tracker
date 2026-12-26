const { BILLING_CYCLES, SUBSCRIPTION_STATUSES, PAYMENT_STATUSES } = require('./calculations');
const { toUTCDate } = require('./dates');

const MAX_NAME_LENGTH = 100;
const MAX_CATEGORY_LENGTH = 50;
const MAX_NOTES_LENGTH = 500;

function validatePositiveAmount(value, fieldName = 'Amount') {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return `${fieldName} must be a positive number greater than 0.`;
  }
  return null;
}

function validateOptionalNotes(notes) {
  if (notes === undefined || notes === null) return null;
  if (typeof notes !== 'string') {
    return 'Notes must be a text value.';
  }
  if (notes.trim().length > MAX_NOTES_LENGTH) {
    return `Notes must be ${MAX_NOTES_LENGTH} characters or fewer.`;
  }
  return null;
}

function validateSubscriptionInput(body, { partial = false } = {}) {
  const errors = [];

  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      errors.push('Service name is required.');
    } else if (body.name.trim().length > MAX_NAME_LENGTH) {
      errors.push(`Service name must be ${MAX_NAME_LENGTH} characters or fewer.`);
    }
  }

  if (!partial || body.amount !== undefined) {
    const amountErr = validatePositiveAmount(body.amount, 'Amount');
    if (amountErr) errors.push(amountErr);
  }

  if (!partial || body.billingCycle !== undefined) {
    if (!BILLING_CYCLES.includes(body.billingCycle)) {
      errors.push(`Billing cycle must be one of: ${BILLING_CYCLES.join(', ')}.`);
    }
  }

  if (!partial || body.nextRenewalDate !== undefined) {
    if (!body.nextRenewalDate) {
      errors.push('Next renewal date is required.');
    } else {
      try {
        toUTCDate(body.nextRenewalDate);
      } catch {
        errors.push('Next renewal date must be a valid date.');
      }
    }
  }

  if (!partial || body.category !== undefined) {
    if (typeof body.category !== 'string' || !body.category.trim()) {
      errors.push('Category is required.');
    } else if (body.category.trim().length > MAX_CATEGORY_LENGTH) {
      errors.push(`Category must be ${MAX_CATEGORY_LENGTH} characters or fewer.`);
    }
  }

  if (body.status !== undefined && !SUBSCRIPTION_STATUSES.includes(body.status)) {
    errors.push(`Status must be one of: ${SUBSCRIPTION_STATUSES.join(', ')}.`);
  }

  const notesErr = validateOptionalNotes(body.notes);
  if (notesErr) errors.push(notesErr);

  return errors;
}

function validatePaymentInput(body) {
  const errors = [];

  if (!body.subscriptionId || typeof body.subscriptionId !== 'string') {
    errors.push('Subscription is required.');
  }

  const amountErr = validatePositiveAmount(body.amount, 'Payment amount');
  if (amountErr) errors.push(amountErr);

  if (!body.paymentDate) {
    errors.push('Payment date is required.');
  } else {
    try {
      toUTCDate(body.paymentDate);
    } catch {
      errors.push('Payment date must be a valid date.');
    }
  }

  if (!PAYMENT_STATUSES.includes(body.status)) {
    errors.push(`Payment status must be one of: ${PAYMENT_STATUSES.join(', ')}.`);
  }

  const notesErr = validateOptionalNotes(body.notes);
  if (notesErr) errors.push(notesErr);

  return errors;
}

function validatePaymentUpdateInput(body) {
  const errors = [];

  if (body.amount !== undefined) {
    const amountErr = validatePositiveAmount(body.amount, 'Payment amount');
    if (amountErr) errors.push(amountErr);
  }

  if (body.paymentDate !== undefined) {
    if (!body.paymentDate) {
      errors.push('Payment date must be a valid date.');
    } else {
      try {
        toUTCDate(body.paymentDate);
      } catch {
        errors.push('Payment date must be a valid date.');
      }
    }
  }

  if (body.status !== undefined && !PAYMENT_STATUSES.includes(body.status)) {
    errors.push(`Payment status must be one of: ${PAYMENT_STATUSES.join(', ')}.`);
  }

  const notesErr = validateOptionalNotes(body.notes);
  if (notesErr) errors.push(notesErr);

  return errors;
}

module.exports = {
  MAX_NAME_LENGTH,
  MAX_CATEGORY_LENGTH,
  MAX_NOTES_LENGTH,
  validatePositiveAmount,
  validateOptionalNotes,
  validateSubscriptionInput,
  validatePaymentInput,
  validatePaymentUpdateInput,
};

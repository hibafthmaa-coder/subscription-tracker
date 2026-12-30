const { Resend } = require('resend');
const prisma = require('../prisma');
const { formatINR } = require('../utils/calculations');
const { addDaysUTC, toUTCDate, formatReadableDate } = require('../utils/dates');

const REMINDER_OFFSETS = [3, 0];

function isEmailConfigured() {
  return Boolean(process.env.EMAIL_API_KEY && process.env.EMAIL_FROM);
}

function buildReminderEmail({ userName, subscriptionName, amount, renewalDate, daysBefore = 3 }) {
  const formattedAmount = formatINR(amount);
  const formattedDate = formatReadableDate(renewalDate);

  if (daysBefore === 0) {
    const subject = `Your ${subscriptionName} subscription renews today`;
    const text = [
      `Hello ${userName},`,
      '',
      `Your ${subscriptionName} subscription is due for payment today.`,
      `Amount: ${formattedAmount}`,
      `Renewal date: ${formattedDate}`,
      '',
      'Please check your subscription or record your payment once completed.',
    ].join('\n');

    return { subject, text };
  }

  const subject = `Your ${subscriptionName} subscription renews in ${daysBefore} days`;
  const text = [
    `Hello ${userName},`,
    '',
    `Your ${subscriptionName} subscription is scheduled to renew in ${daysBefore} days.`,
    `Amount: ${formattedAmount}`,
    `Renewal date: ${formattedDate}`,
    '',
    'Please check your subscription if you need to make any changes.',
  ].join('\n');

  return { subject, text };
}

/**
 * Determine whether a subscription is eligible for a reminder `daysBefore` days before renewal.
 */
function isEligibleForReminder(subscription, referenceDate = new Date(), daysBefore = 3) {
  if (!subscription || subscription.status !== 'ACTIVE') return false;
  const targetRenewalDate = addDaysUTC(toUTCDate(referenceDate), daysBefore);
  const subRenewalDate = toUTCDate(subscription.nextRenewalDate);
  return subRenewalDate.getTime() === targetRenewalDate.getTime();
}

/**
 * Send email via Resend. Throws a clear error if provider is not configured or send fails.
 */
async function sendReminderEmail({ to, subject, text }) {
  if (!isEmailConfigured()) {
    throw new Error(
      'Email provider is not configured. Set EMAIL_API_KEY and EMAIL_FROM in your environment variables.'
    );
  }

  const resend = new Resend(process.env.EMAIL_API_KEY);
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: [to],
    subject,
    text,
  });

  if (error) {
    throw new Error(error.message || 'Resend failed to send reminder email.');
  }

  return data;
}

let isProcessingReminders = false;

async function sendReminderForSubscription(sub, targetRenewalDate, daysBefore) {
  if (!sub || !sub.user || !sub.user.email) {
    return 'skipped';
  }

  // Idempotent check using unique (subscriptionId, renewalDate, daysBefore)
  const existing = await prisma.reminder.findUnique({
    where: {
      subscriptionId_renewalDate_daysBefore: {
        subscriptionId: sub.id,
        renewalDate: targetRenewalDate,
        daysBefore,
      },
    },
  });

  if (existing && existing.status === 'SENT') {
    return 'skipped';
  }

  let reminder = existing;
  if (!reminder) {
    try {
      reminder = await prisma.reminder.create({
        data: {
          userId: sub.userId,
          subscriptionId: sub.id,
          renewalDate: targetRenewalDate,
          daysBefore,
          scheduledFor: new Date(),
          status: 'PENDING',
        },
      });
    } catch (err) {
      if (err.code === 'P2002') {
        return 'skipped';
      }
      throw err;
    }
  }

  const { subject, text } = buildReminderEmail({
    userName: sub.user.name,
    subscriptionName: sub.name,
    amount: sub.amount,
    renewalDate: sub.nextRenewalDate,
    daysBefore,
  });

  try {
    await sendReminderEmail({
      to: sub.user.email,
      subject,
      text,
    });

    await prisma.reminder.update({
      where: { id: reminder.id },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        errorMessage: null,
      },
    });
    return 'sent';
  } catch (err) {
    await prisma.reminder.update({
      where: { id: reminder.id },
      data: {
        status: 'FAILED',
        errorMessage: err.message,
      },
    });
    return 'failed';
  }
}

/**
 * Immediately check and send a due reminder for a single subscription
 * (e.g. right after creating, editing, or resuming a subscription).
 */
async function checkSubscriptionReminderNow(subscriptionId, referenceDate = new Date()) {
  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  if (!sub || sub.status !== 'ACTIVE' || !sub.user?.email) {
    return { status: 'skipped' };
  }

  for (const daysBefore of REMINDER_OFFSETS) {
    if (isEligibleForReminder(sub, referenceDate, daysBefore)) {
      const result = await sendReminderForSubscription(
        sub,
        toUTCDate(sub.nextRenewalDate),
        daysBefore
      );
      return { status: result, daysBefore };
    }
  }

  return { status: 'not_due' };
}

/**
 * Find all ACTIVE subscriptions renewing in 3 days or today (payment day)
 * and send idempotent email reminders. Safe to run repeatedly across restarts.
 */
async function processDueReminders(referenceDate = new Date()) {
  const baseDate = toUTCDate(referenceDate);

  const summary = {
    referenceDate: baseDate.toISOString().slice(0, 10),
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
  };

  if (isProcessingReminders) {
    return { ...summary, locked: true };
  }

  isProcessingReminders = true;
  try {
    for (const daysBefore of REMINDER_OFFSETS) {
      const targetRenewalDate = addDaysUTC(baseDate, daysBefore);

      const dueSubscriptions = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          nextRenewalDate: targetRenewalDate,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      summary.checked += dueSubscriptions.length;

      for (const sub of dueSubscriptions) {
        const outcome = await sendReminderForSubscription(sub, targetRenewalDate, daysBefore);
        summary[outcome] += 1;
      }
    }

    return summary;
  } finally {
    isProcessingReminders = false;
  }
}

module.exports = {
  REMINDER_OFFSETS,
  isEmailConfigured,
  buildReminderEmail,
  isEligibleForReminder,
  sendReminderEmail,
  checkSubscriptionReminderNow,
  processDueReminders,
};

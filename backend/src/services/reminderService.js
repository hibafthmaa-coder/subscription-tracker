const { Resend } = require('resend');
const nodemailer = require('nodemailer');
const prisma = require('../prisma');
const { formatINR } = require('../utils/calculations');
const { addDaysUTC, toUTCDate, formatReadableDate } = require('../utils/dates');

const REMINDER_OFFSETS = [3, 0];

function isBrevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);
}

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.EMAIL_FROM
  );
}

function isResendConfigured() {
  return Boolean(process.env.EMAIL_API_KEY && process.env.EMAIL_FROM);
}

function isEmailConfigured() {
  return isBrevoConfigured() || isSmtpConfigured() || isResendConfigured();
}

function parseEmailFrom(fromValue) {
  const raw = String(fromValue || '').trim();
  const match = raw.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^["']|["']$/g, '') || 'SubTrack',
      email: match[2].trim(),
    };
  }
  return { name: 'SubTrack', email: raw };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildReminderHtml({ userName, subscriptionName, formattedAmount, formattedDate, daysBefore }) {
  const safeUser = escapeHtml(userName);
  const safeSub = escapeHtml(subscriptionName);
  const badgeText = daysBefore === 0 ? 'Payment Due Today' : `Renews in ${daysBefore} Days`;
  const headline =
    daysBefore === 0
      ? `Your ${safeSub} subscription is due today`
      : `Your ${safeSub} subscription renews in ${daysBefore} days`;

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f0fa;font-family:Arial,Helvetica,sans-serif;color:#1d1548;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 12px 30px rgba(29,21,72,0.08);">
      <tr>
        <td style="background:#1d1548;padding:24px 28px;color:#ffffff;">
          <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#d8b4fe;margin-bottom:8px;">SubTrack • ${badgeText}</div>
          <div style="font-size:20px;font-weight:800;line-height:1.3;">${headline}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <p style="margin:0 0 16px;font-size:15px;color:#4b465c;">Hello ${safeUser},</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf7ff;border:1px solid #ece4f8;border-radius:14px;padding:16px;">
            <tr>
              <td style="padding:6px 0;font-size:13px;color:#68627d;">Service</td>
              <td style="padding:6px 0;font-size:14px;font-weight:700;text-align:right;color:#1d1548;">${safeSub}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;font-size:13px;color:#68627d;">Amount</td>
              <td style="padding:6px 0;font-size:15px;font-weight:800;text-align:right;color:#1d1548;">${escapeHtml(formattedAmount)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;font-size:13px;color:#68627d;">Renewal Date</td>
              <td style="padding:6px 0;font-size:14px;font-weight:700;text-align:right;color:#1d1548;">${escapeHtml(formattedDate)}</td>
            </tr>
          </table>
          <p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#68627d;">
            Please check your subscription if you need to pause, cancel, or record your payment.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildReminderEmail({ userName, subscriptionName, amount, renewalDate, daysBefore = 3 }) {
  const formattedAmount = formatINR(amount);
  const formattedDate = formatReadableDate(renewalDate);
  const html = buildReminderHtml({
    userName,
    subscriptionName,
    formattedAmount,
    formattedDate,
    daysBefore,
  });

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

    return { subject, text, html };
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

  return { subject, text, html };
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
 * Send email via Brevo HTTPS API, SMTP (Nodemailer), or Resend fallback.
 */
async function sendReminderEmail({ to, subject, text, html }) {
  if (isBrevoConfigured()) {
    const sender = parseEmailFrom(process.env.EMAIL_FROM);
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': process.env.BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.message || `Brevo API failed (${response.status}).`);
    }

    return response.json();
  }

  if (isSmtpConfigured()) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    return info;
  }

  if (isResendConfigured()) {
    const resend = new Resend(process.env.EMAIL_API_KEY);
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject,
      text,
      html,
    });

    if (error) {
      throw new Error(error.message || 'Resend failed to send reminder email.');
    }

    return data;
  }

  throw new Error(
    'Email provider is not configured. Set SMTP_HOST/SMTP_USER/SMTP_PASS/EMAIL_FROM (or EMAIL_API_KEY/EMAIL_FROM) in your environment variables.'
  );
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

  const { subject, text, html } = buildReminderEmail({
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
      html,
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

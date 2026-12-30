const express = require('express');
const prisma = require('../prisma');
const { requireAuth } = require('../middleware/auth');
const { validateSubscriptionInput } = require('../utils/validation');
const { toMonthlyEquivalent, SUBSCRIPTION_STATUSES } = require('../utils/calculations');
const { toUTCDate, formatUTCDate } = require('../utils/dates');
const { checkSubscriptionReminderNow } = require('../services/reminderService');

const router = express.Router();
router.use(requireAuth);

function serializeSubscription(sub) {
  const amount = Number(sub.amount);
  return {
    id: sub.id,
    userId: sub.userId,
    name: sub.name,
    amount,
    monthlyEquivalent: toMonthlyEquivalent(amount, sub.billingCycle),
    billingCycle: sub.billingCycle,
    nextRenewalDate: formatUTCDate(sub.nextRenewalDate),
    category: sub.category,
    status: sub.status,
    notes: sub.notes || '',
    createdAt: sub.createdAt,
    updatedAt: sub.updatedAt,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { status, view } = req.query;
    const where = { userId: req.user.id };

    if (view === 'history') {
      where.status = { in: ['PAUSED', 'CANCELLED', 'EXPIRED'] };
    } else if (status && SUBSCRIPTION_STATUSES.includes(status)) {
      where.status = status;
    }

    const subscriptions = await prisma.subscription.findMany({
      where,
      orderBy: [{ status: 'asc' }, { nextRenewalDate: 'asc' }],
    });

    return res.json({
      subscriptions: subscriptions.map(serializeSubscription),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const errors = validateSubscriptionInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    const subscription = await prisma.subscription.create({
      data: {
        userId: req.user.id,
        name: req.body.name.trim(),
        amount: Number(req.body.amount).toFixed(2),
        billingCycle: req.body.billingCycle,
        nextRenewalDate: toUTCDate(req.body.nextRenewalDate),
        category: req.body.category.trim(),
        status: req.body.status || 'ACTIVE',
        notes: typeof req.body.notes === 'string' ? req.body.notes.trim() || null : null,
      },
    });

    if (subscription.status === 'ACTIVE') {
      checkSubscriptionReminderNow(subscription.id).catch((err) => {
        console.error('[ImmediateReminder] Error after create:', err);
      });
    }

    return res.status(201).json({ subscription: serializeSubscription(subscription) });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: {
        payments: {
          orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
        },
        reminders: {
          orderBy: { renewalDate: 'desc' },
        },
      },
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    return res.json({
      subscription: serializeSubscription(subscription),
      payments: subscription.payments.map((p) => ({
        ...p,
        amount: Number(p.amount),
        paymentDate: formatUTCDate(p.paymentDate),
      })),
      reminders: subscription.reminders.map((r) => ({
        ...r,
        renewalDate: formatUTCDate(r.renewalDate),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.subscription.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    const errors = validateSubscriptionInput(req.body, { partial: true });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    if (
      (existing.status === 'CANCELLED' || existing.status === 'EXPIRED') &&
      req.body.status !== undefined &&
      req.body.status !== existing.status
    ) {
      return res.status(400).json({
        error: `Cannot change status of a ${existing.status.toLowerCase()} subscription.`,
      });
    }

    const updateData = {};
    if (req.body.name !== undefined) updateData.name = req.body.name.trim();
    if (req.body.amount !== undefined) updateData.amount = Number(req.body.amount).toFixed(2);
    if (req.body.billingCycle !== undefined) updateData.billingCycle = req.body.billingCycle;
    if (req.body.nextRenewalDate !== undefined) {
      updateData.nextRenewalDate = toUTCDate(req.body.nextRenewalDate);
    }
    if (req.body.category !== undefined) updateData.category = req.body.category.trim();
    if (req.body.status !== undefined) updateData.status = req.body.status;
    if (req.body.notes !== undefined) {
      updateData.notes = typeof req.body.notes === 'string' ? req.body.notes.trim() || null : null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.update({
        where: { id: existing.id },
        data: updateData,
      });

      // Remove outdated unsent PENDING reminders if renewal date or status changed
      if (req.body.nextRenewalDate !== undefined || (req.body.status && req.body.status !== 'ACTIVE')) {
        await tx.reminder.deleteMany({
          where: {
            subscriptionId: existing.id,
            status: 'PENDING',
          },
        });
      }

      return sub;
    });

    if (updated.status === 'ACTIVE') {
      checkSubscriptionReminderNow(updated.id).catch((err) => {
        console.error('[ImmediateReminder] Error after update:', err);
      });
    }

    return res.json({ subscription: serializeSubscription(updated) });
  } catch (err) {
    return next(err);
  }
});

async function transitionStatus(req, res, next, targetStatus) {
  try {
    const existing = await prisma.subscription.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    if (targetStatus === 'PAUSED' && existing.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Only active subscriptions can be paused.' });
    }
    if (targetStatus === 'ACTIVE' && existing.status !== 'PAUSED') {
      return res.status(400).json({ error: 'Only paused subscriptions can be resumed.' });
    }
    if (
      (targetStatus === 'CANCELLED' || targetStatus === 'EXPIRED') &&
      (existing.status === 'CANCELLED' || existing.status === 'EXPIRED')
    ) {
      return res.status(400).json({
        error: `Subscription is already ${existing.status.toLowerCase()}.`,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.update({
        where: { id: existing.id },
        data: { status: targetStatus },
      });

      if (targetStatus !== 'ACTIVE') {
        await tx.reminder.deleteMany({
          where: {
            subscriptionId: existing.id,
            status: 'PENDING',
          },
        });
      }

      return sub;
    });

    if (targetStatus === 'ACTIVE') {
      checkSubscriptionReminderNow(updated.id).catch((err) => {
        console.error('[ImmediateReminder] Error after resume:', err);
      });
    }

    return res.json({ subscription: serializeSubscription(updated) });
  } catch (err) {
    return next(err);
  }
}

router.post('/:id/pause', (req, res, next) => transitionStatus(req, res, next, 'PAUSED'));
router.post('/:id/resume', (req, res, next) => transitionStatus(req, res, next, 'ACTIVE'));
router.post('/:id/cancel', (req, res, next) => transitionStatus(req, res, next, 'CANCELLED'));
router.post('/:id/expire', (req, res, next) => transitionStatus(req, res, next, 'EXPIRED'));

module.exports = router;

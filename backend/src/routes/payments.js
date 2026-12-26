const express = require('express');
const prisma = require('../prisma');
const { requireAuth } = require('../middleware/auth');
const { validatePaymentInput, validatePaymentUpdateInput } = require('../utils/validation');
const { advanceRenewalDate, getBillingCycleKey, toUTCDate, formatUTCDate } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

function canAdvanceRenewal(subscriptionStatus) {
  return subscriptionStatus === 'ACTIVE' || subscriptionStatus === 'PAUSED';
}

function serializePayment(payment) {
  return {
    id: payment.id,
    userId: payment.userId,
    subscriptionId: payment.subscriptionId,
    subscriptionName: payment.subscription ? payment.subscription.name : undefined,
    subscriptionStatus: payment.subscription ? payment.subscription.status : undefined,
    billingCycle: payment.subscription ? payment.subscription.billingCycle : undefined,
    amount: Number(payment.amount),
    paymentDate: formatUTCDate(payment.paymentDate),
    status: payment.status,
    billingCycleKey: payment.billingCycleKey,
    notes: payment.notes || '',
    createdAt: payment.createdAt,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const where = { userId: req.user.id };
    if (req.query.subscriptionId) {
      where.subscriptionId = req.query.subscriptionId;
    }

    const payments = await prisma.payment.findMany({
      where,
      include: {
        subscription: {
          select: { id: true, name: true, billingCycle: true, status: true },
        },
      },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
    });

    return res.json({ payments: payments.map(serializePayment) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const errors = validatePaymentInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    const subscription = await prisma.subscription.findFirst({
      where: { id: req.body.subscriptionId, userId: req.user.id },
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    const billingCycleKey =
      typeof req.body.billingCycleKey === 'string' && req.body.billingCycleKey.trim()
        ? req.body.billingCycleKey.trim()
        : getBillingCycleKey(subscription.nextRenewalDate, subscription.billingCycle);

    const existingPayment = await prisma.payment.findUnique({
      where: {
        subscriptionId_billingCycleKey: {
          subscriptionId: subscription.id,
          billingCycleKey,
        },
      },
    });

    if (existingPayment) {
      return res.status(409).json({
        error: `A payment record already exists for billing cycle ${billingCycleKey}.`,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          userId: req.user.id,
          subscriptionId: subscription.id,
          amount: Number(req.body.amount).toFixed(2),
          paymentDate: toUTCDate(req.body.paymentDate),
          status: req.body.status,
          billingCycleKey,
          notes: typeof req.body.notes === 'string' ? req.body.notes.trim() || null : null,
        },
        include: {
          subscription: {
            select: { id: true, name: true, billingCycle: true, status: true },
          },
        },
      });

      let updatedRenewalDate = formatUTCDate(subscription.nextRenewalDate);
      if (req.body.status === 'PAID' && canAdvanceRenewal(subscription.status)) {
        const nextDate = advanceRenewalDate(subscription.nextRenewalDate, subscription.billingCycle);
        await tx.subscription.update({
          where: { id: subscription.id },
          data: { nextRenewalDate: nextDate },
        });
        await tx.reminder.deleteMany({
          where: { subscriptionId: subscription.id, status: 'PENDING' },
        });
        updatedRenewalDate = formatUTCDate(nextDate);
      }

      return { payment, updatedRenewalDate };
    });

    return res.status(201).json({
      payment: serializePayment(result.payment),
      nextRenewalDate: result.updatedRenewalDate,
    });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: 'A payment record already exists for this subscription billing cycle.',
      });
    }
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.payment.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: {
        subscription: true,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Payment record not found.' });
    }

    const errors = validatePaymentUpdateInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    if (existing.status === 'PAID' && req.body.status === 'PENDING') {
      return res.status(400).json({
        error: 'A confirmed Paid payment cannot be reverted to Pending.',
      });
    }

    const updateData = {};
    if (req.body.amount !== undefined) {
      updateData.amount = Number(req.body.amount).toFixed(2);
    }
    if (req.body.paymentDate !== undefined) {
      updateData.paymentDate = toUTCDate(req.body.paymentDate);
    }
    if (req.body.status !== undefined) {
      updateData.status = req.body.status;
    }
    if (req.body.notes !== undefined) {
      updateData.notes = typeof req.body.notes === 'string' ? req.body.notes.trim() || null : null;
    }

    const transitioningToPaid = existing.status === 'PENDING' && req.body.status === 'PAID';

    const result = await prisma.$transaction(async (tx) => {
      let payment;

      if (transitioningToPaid) {
        const claimed = await tx.payment.updateMany({
          where: {
            id: existing.id,
            userId: req.user.id,
            status: 'PENDING',
          },
          data: updateData,
        });

        if (claimed.count === 0) {
          const conflictErr = new Error(
            'This payment has already been marked as Paid by another request.'
          );
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

        payment = await tx.payment.findUnique({
          where: { id: existing.id },
          include: {
            subscription: {
              select: { id: true, name: true, billingCycle: true, status: true },
            },
          },
        });
      } else {
        payment = await tx.payment.update({
          where: { id: existing.id },
          data: updateData,
          include: {
            subscription: {
              select: { id: true, name: true, billingCycle: true, status: true },
            },
          },
        });
      }

      let updatedRenewalDate = formatUTCDate(existing.subscription.nextRenewalDate);
      if (transitioningToPaid && canAdvanceRenewal(existing.subscription.status)) {
        const nextDate = advanceRenewalDate(
          existing.subscription.nextRenewalDate,
          existing.subscription.billingCycle
        );
        await tx.subscription.update({
          where: { id: existing.subscriptionId },
          data: { nextRenewalDate: nextDate },
        });
        await tx.reminder.deleteMany({
          where: { subscriptionId: existing.subscriptionId, status: 'PENDING' },
        });
        updatedRenewalDate = formatUTCDate(nextDate);
      }

      return { payment, updatedRenewalDate };
    });

    return res.json({
      payment: serializePayment(result.payment),
      nextRenewalDate: result.updatedRenewalDate,
    });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    return next(err);
  }
});

module.exports = router;

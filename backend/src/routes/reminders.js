const express = require('express');
const prisma = require('../prisma');
const { requireAuth } = require('../middleware/auth');
const { isEmailConfigured } = require('../services/reminderService');
const { formatUTCDate } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const reminders = await prisma.reminder.findMany({
      where: { userId: req.user.id },
      include: {
        subscription: { select: { id: true, name: true, amount: true } },
      },
      orderBy: { scheduledFor: 'desc' },
      take: 50,
    });

    return res.json({
      emailConfigured: isEmailConfigured(),
      reminders: reminders.map((r) => ({
        id: r.id,
        subscriptionId: r.subscriptionId,
        subscriptionName: r.subscription?.name,
        renewalDate: formatUTCDate(r.renewalDate),
        daysBefore: r.daysBefore,
        scheduledFor: r.scheduledFor,
        status: r.status,
        sentAt: r.sentAt,
        errorMessage: r.errorMessage,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

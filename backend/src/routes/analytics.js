const express = require('express');
const prisma = require('../prisma');
const { requireAuth } = require('../middleware/auth');
const { calculateTotals, toMonthlyEquivalent } = require('../utils/calculations');
const { formatUTCDate } = require('../utils/dates');

const router = express.Router();
router.use(requireAuth);

router.get('/summary', async (req, res, next) => {
  try {
    const subscriptions = await prisma.subscription.findMany({
      where: { userId: req.user.id },
      orderBy: { nextRenewalDate: 'asc' },
    });

    const totals = calculateTotals(subscriptions);

    const upcomingRenewals = subscriptions
      .filter((sub) => sub.status === 'ACTIVE')
      .slice(0, 8)
      .map((sub) => ({
        id: sub.id,
        name: sub.name,
        amount: Number(sub.amount),
        monthlyEquivalent: toMonthlyEquivalent(sub.amount, sub.billingCycle),
        billingCycle: sub.billingCycle,
        nextRenewalDate: formatUTCDate(sub.nextRenewalDate),
        category: sub.category,
      }));

    return res.json({
      ...totals,
      totalSubscriptions: subscriptions.length,
      upcomingRenewals,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

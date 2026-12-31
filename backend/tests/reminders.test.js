const test = require('node:test');
const assert = require('node:assert/strict');
const prisma = require('../src/prisma');
const {
  isEligibleForReminder,
  buildReminderEmail,
  processDueReminders,
} = require('../src/services/reminderService');

test('isEligibleForReminder supports both 3-day advance and payment-day (0 days) reminders', () => {
  const ref = new Date('2026-12-27T09:00:00Z');

  assert.equal(
    isEligibleForReminder({ status: 'ACTIVE', nextRenewalDate: '2026-12-30' }, ref, 3),
    true
  );
  assert.equal(
    isEligibleForReminder({ status: 'ACTIVE', nextRenewalDate: '2026-12-27' }, ref, 0),
    true
  );
  assert.equal(
    isEligibleForReminder({ status: 'ACTIVE', nextRenewalDate: '2026-12-31' }, ref, 3),
    false
  );
  assert.equal(
    isEligibleForReminder({ status: 'PAUSED', nextRenewalDate: '2026-12-27' }, ref, 0),
    false
  );
  assert.equal(
    isEligibleForReminder({ status: 'CANCELLED', nextRenewalDate: '2026-12-30' }, ref, 3),
    false
  );
  assert.equal(
    isEligibleForReminder({ status: 'EXPIRED', nextRenewalDate: '2026-12-27' }, ref, 0),
    false
  );
});

test('buildReminderEmail formats 3-day advance and payment-day emails', () => {
  const advance = buildReminderEmail({
    userName: 'Aarav',
    subscriptionName: 'Netflix',
    amount: 199,
    renewalDate: '2026-12-30',
    daysBefore: 3,
  });

  assert.equal(advance.subject, 'Your Netflix subscription renews in 3 days');
  assert.match(advance.text, /Hello Aarav,/);
  assert.match(advance.text, /Netflix subscription is scheduled to renew in 3 days/);
  assert.match(advance.text, /30 December 2026/);
  assert.match(advance.html, /SubTrack/);
  assert.match(advance.html, /Renews in 3 Days/);

  const paymentDay = buildReminderEmail({
    userName: 'Aarav',
    subscriptionName: 'Netflix <Test>',
    amount: 199,
    renewalDate: '2026-12-27',
    daysBefore: 0,
  });

  assert.equal(paymentDay.subject, 'Your Netflix <Test> subscription renews today');
  assert.match(paymentDay.text, /due for payment today/);
  assert.match(paymentDay.text, /27 December 2026/);
  assert.match(paymentDay.html, /Payment Due Today/);
  assert.match(paymentDay.html, /Netflix &lt;Test&gt;/);
});

test('processDueReminders prevents overlapping runs and releases lock on error', async (t) => {
  const originalFindMany = prisma.subscription.findMany;
  t.after(() => {
    prisma.subscription.findMany = originalFindMany;
  });

  let releaseFirst;
  const firstPending = new Promise((resolve) => {
    releaseFirst = resolve;
  });

  let callCount = 0;
  let shouldThrow = false;
  prisma.subscription.findMany = async () => {
    callCount += 1;
    if (shouldThrow) {
      throw new Error('Simulated DB error');
    }
    if (callCount === 1) {
      await firstPending;
    }
    return [];
  };

  const firstRun = processDueReminders(new Date('2026-12-27T09:00:00Z'));
  const overlappingRun = await processDueReminders(new Date('2026-12-27T09:00:00Z'));
  assert.equal(overlappingRun.locked, true);
  assert.equal(callCount, 1);

  releaseFirst();
  await firstRun;

  // Next run throws; lock must still be released in finally
  shouldThrow = true;
  await assert.rejects(
    () => processDueReminders(new Date('2026-12-27T09:00:00Z')),
    /Simulated DB error/
  );

  shouldThrow = false;
  const afterErrorRun = await processDueReminders(new Date('2026-12-27T09:00:00Z'));
  assert.equal(afterErrorRun.locked, undefined);
  assert.equal(afterErrorRun.checked, 0);
});

test('processDueReminders skips P2002 duplicate creation without aborting loop', async (t) => {
  const origFindMany = prisma.subscription.findMany;
  const origFindUnique = prisma.reminder.findUnique;
  const origCreate = prisma.reminder.create;
  const origUpdate = prisma.reminder.update;

  t.after(() => {
    prisma.subscription.findMany = origFindMany;
    prisma.reminder.findUnique = origFindUnique;
    prisma.reminder.create = origCreate;
    prisma.reminder.update = origUpdate;
  });

  prisma.subscription.findMany = async ({ where }) => {
    const target = where.nextRenewalDate.toISOString().slice(0, 10);
    if (target === '2026-12-30') {
      return [
        {
          id: 'sub_dup',
          userId: 'u1',
          name: 'DupService',
          amount: 100,
          nextRenewalDate: '2026-12-30',
          user: { id: 'u1', name: 'Aarav', email: 'a@example.com' },
        },
        {
          id: 'sub_next',
          userId: 'u1',
          name: 'NextService',
          amount: 200,
          nextRenewalDate: '2026-12-30',
          user: { id: 'u1', name: 'Aarav', email: 'a@example.com' },
        },
      ];
    }
    return [
      {
        id: 'sub_today',
        userId: 'u1',
        name: 'TodayService',
        amount: 300,
        nextRenewalDate: '2026-12-27',
        user: { id: 'u1', name: 'Aarav', email: 'a@example.com' },
      },
    ];
  };
  prisma.reminder.findUnique = async () => null;
  prisma.reminder.create = async ({ data }) => {
    if (data.subscriptionId === 'sub_dup') {
      const err = new Error('Unique constraint failed');
      err.code = 'P2002';
      throw err;
    }
    return { id: `rem_${data.subscriptionId}`, ...data };
  };
  prisma.reminder.update = async ({ data }) => ({ id: 'rem_updated', ...data });

  const summary = await processDueReminders(new Date('2026-12-27T09:00:00Z'));
  assert.equal(summary.checked, 3);
  assert.equal(summary.skipped, 1);
  // Email provider is not configured in test env, so both remaining items (3-day + payment day) record FAILED
  assert.equal(summary.failed, 2);
});

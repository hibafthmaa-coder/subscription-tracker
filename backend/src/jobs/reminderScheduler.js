const cron = require('node-cron');
const { processDueReminders, isEmailConfigured } = require('../services/reminderService');

let scheduledTask = null;

async function runReminderCheck(triggerLabel) {
  try {
    const result = await processDueReminders(new Date());
    console.log(`[ReminderScheduler] ${triggerLabel} check completed:`, result);
  } catch (err) {
    console.error(`[ReminderScheduler] Error running ${triggerLabel} reminder check:`, err);
  }
}

function startReminderScheduler() {
  const cronExpr = process.env.REMINDER_CRON || '0 9 * * *';

  if (!isEmailConfigured()) {
    console.warn(
      '[ReminderScheduler] EMAIL_API_KEY or EMAIL_FROM is not set. Reminders will be recorded as FAILED until configured.'
    );
  }

  if (!cron.validate(cronExpr)) {
    console.error(`[ReminderScheduler] Invalid REMINDER_CRON expression: "${cronExpr}"`);
    return null;
  }

  // Run an idempotent check on startup so reminders are not missed after a restart
  runReminderCheck('Startup');

  scheduledTask = cron.schedule(
    cronExpr,
    () => {
      runReminderCheck('Daily UTC');
    },
    { timezone: 'UTC' }
  );

  console.log(`[ReminderScheduler] Scheduled with cron "${cronExpr}" (UTC)`);
  return scheduledTask;
}

module.exports = { startReminderScheduler };

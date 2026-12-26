require('dotenv').config();
const app = require('./app');
const { startReminderScheduler } = require('./jobs/reminderScheduler');

const REQUIRED_ENV_VARS = ['DATABASE_URL', 'JWT_SECRET'];
const missingEnv = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

if (missingEnv.length > 0) {
  console.error(
    `[Startup Error] Missing required environment variable(s): ${missingEnv.join(', ')}`
  );
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`Subscription Tracker API listening on port ${PORT}`);
  startReminderScheduler();
});

# SubTrack — Personal Subscription Tracker (Version 1)

A full-stack personal subscription management web application built with **React**, **Node.js + Express**, **PostgreSQL + Prisma**, **Recharts**, and **Resend** for 3-day renewal email reminders.

## Features

- **User Authentication**: Register, login, logout, and JWT-protected private data scoped strictly to the authenticated user.
- **Subscription Management**: Create, view, edit, pause, resume, cancel, and expire subscriptions across 5 billing cycles (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `YEARLY`) in INR (`₹`).
- **Cost Calculations & Spending Analytics**: Normalized monthly and yearly equivalent calculations for `ACTIVE` subscriptions only, plus category-wise Recharts donut visualization.
- **Manual Payment Tracking**: Record `PAID` or `PENDING` payments with duplicate-cycle prevention. Only confirmed `PAID` payments advance the next renewal date (with month-end and leap-year clamping).
- **Subscription History**: Preserves `PAUSED`, `CANCELLED`, and `EXPIRED` subscriptions along with their payment and reminder records.
- **Scheduled Email Reminders**: Daily `node-cron` job checks for `ACTIVE` subscriptions renewing in exactly 3 calendar days and sends idempotent reminders via Resend.

## Prerequisites

1. **Node.js** (v18 or newer, includes `npm`) — https://nodejs.org/
2. **PostgreSQL** (v14 or newer) — https://www.postgresql.org/download/
3. **Resend Account & API Key** (for real email delivery) — https://resend.com/

## Setup Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `backend/.env` and fill in your PostgreSQL connection string, a strong `JWT_SECRET`, and your Resend credentials:

```bash
cp .env.example backend/.env
```

Required variables in `backend/.env`:

- `DATABASE_URL` — PostgreSQL connection string (e.g. `postgresql://postgres:postgres@localhost:5432/subscription_tracker?schema=public`)
- `JWT_SECRET` — Secret key for signing JWT tokens
- `PORT` — Backend port (default `5000`)
- `CLIENT_URL` — Frontend origin for CORS (default `http://localhost:5173`)
- `EMAIL_API_KEY` — Resend API key (`re_...`)
- `EMAIL_FROM` — Verified sender address (e.g. `Subscription Tracker <onboarding@resend.dev>`)
- `REMINDER_CRON` — Cron schedule for reminder checks (default `0 9 * * *`)

> **Note on Email Delivery**: If `EMAIL_API_KEY` or `EMAIL_FROM` is not configured, the scheduler records reminder attempts as `FAILED` with a clear configuration error rather than pretending an email was sent.

### 2. Install Dependencies & Run Database Migrations

```bash
# Backend setup
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init

# Frontend setup
cd ../frontend
npm install
```

### 3. Run the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1: Backend API + Reminder Scheduler (http://localhost:5000)
cd backend
npm run dev
```

```bash
# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
cd frontend
npm run dev
```

### 4. Run Backend Unit Tests

```bash
cd backend
npm test
```

## Project Structure

```text
subscription/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── package.json
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── app.js
│   │   ├── prisma.js
│   │   ├── server.js
│   │   ├── jobs/
│   │   │   └── reminderScheduler.js
│   │   ├── middleware/
│   │   │   └── auth.js
│   │   ├── routes/
│   │   │   ├── analytics.js
│   │   │   ├── auth.js
│   │   │   ├── payments.js
│   │   │   ├── reminders.js
│   │   │   └── subscriptions.js
│   │   ├── services/
│   │   │   └── reminderService.js
│   │   └── utils/
│   │       ├── calculations.js
│   │       ├── dates.js
│   │       └── validation.js
│   └── tests/
│       ├── calculations.test.js
│       ├── dates.test.js
│       └── reminders.test.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── api/client.js
        ├── components/
        │   ├── Navbar.jsx
        │   ├── PaymentModal.jsx
        │   └── SubscriptionModal.jsx
        ├── context/AuthContext.jsx
        ├── pages/
        │   ├── AnalyticsPage.jsx
        │   ├── DashboardPage.jsx
        │   ├── HistoryPage.jsx
        │   ├── LoginPage.jsx
        │   ├── PaymentsPage.jsx
        │   ├── RegisterPage.jsx
        │   ├── SubscriptionDetailPage.jsx
        │   └── SubscriptionsPage.jsx
        ├── styles/theme.css
        └── utils/format.js
```

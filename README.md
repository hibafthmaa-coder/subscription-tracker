# SubTrack — Personal Subscription Tracker

A full-stack personal subscription management web application built with **React**, **Node.js + Express**, **PostgreSQL + Prisma**, **Recharts**, and **Brevo / Resend** for automated email reminders.

**Live App:** https://subscription-tracker-gamma-dusky.vercel.app

## Features

- **User Authentication & Password Reset**: Register, login, logout, JWT-protected private data, and email-based **Forgot / Reset Password** links (15-minute single-use tokens).
- **Subscription Management**: Create, view, edit, pause, resume, cancel, and expire subscriptions across 5 billing cycles (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `YEARLY`) in INR (`₹`), with search, category filters, and popular plan presets.
- **Cost Calculations & Spending Analytics**: Normalized monthly and yearly equivalent calculations for `ACTIVE` subscriptions only, plus category-wise Recharts donut visualization and spend share bars.
- **Manual Payment Tracking & CSV Export**: Record `PAID` or `PENDING` payments with duplicate-cycle prevention, edit or confirm pending payments, and **Export CSV** from Payment History. Only confirmed `PAID` payments advance the next renewal date (with month-end and leap-year clamping).
- **Subscription History**: Preserves `PAUSED`, `CANCELLED`, and `EXPIRED` subscriptions along with their payment and reminder records.
- **Email Reminders (3 Days Before & Payment Day)**: Daily UTC `node-cron` scheduler, startup catch-up check, and immediate check on subscription create/edit/resume—sending branded HTML + plain-text emails via **Brevo HTTPS API** (or SMTP / Resend fallback) with database-level duplicate prevention.

## Tech Stack

- **Frontend:** React, Vite, React Router, Recharts, Lucide Icons (deployed on **Vercel**)
- **Backend:** Node.js, Express, Prisma ORM, JWT, `bcryptjs`, `helmet`, `express-rate-limit`, `node-cron` (deployed on **Render**)
- **Database:** PostgreSQL (**Supabase**)
- **Email Delivery:** Brevo HTTPS API (`BREVO_API_KEY`), with Nodemailer SMTP and Resend fallbacks

## Prerequisites

1. **Node.js** (v18 or newer, includes `npm`) — https://nodejs.org/
2. **PostgreSQL** (v14 or newer, local or Supabase)
3. **Brevo** (or Resend / SMTP) credentials for email reminders and password resets

## Local Setup Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `backend/.env` and fill in your values:

```powershell
Copy-Item .env.example backend\.env
```

Key variables in `backend/.env`:
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Secret key for signing JWT tokens
- `PORT` — Backend port (default `5000`)
- `CLIENT_URL` — Frontend origin for CORS and password-reset links (default `http://localhost:5173`)
- `BREVO_API_KEY` & `EMAIL_FROM` — Brevo HTTPS API key (`xkeysib-...`) and verified sender address
- `REMINDER_CRON` — Cron schedule in UTC (default `0 9 * * *`)

### 2. Install Dependencies & Run Database Migrations

```powershell
# Backend setup
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init

# Frontend setup
cd ..\frontend
npm install
```

### 3. Run Locally

```powershell
# Terminal 1: Backend API + Reminder Scheduler (http://localhost:5000)
cd backend
npm run dev

# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
cd frontend
npm run dev
```

### 4. Run Backend Unit Tests

```powershell
cd backend
npm test
```

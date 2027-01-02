const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { requireAuth, signAuthToken } = require('../middleware/auth');
const { sendReminderEmail, isEmailConfigured } = require('../services/reminderService');

const router = express.Router();

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getResetSecret(passwordHash) {
  const baseSecret = process.env.JWT_SECRET;
  if (!baseSecret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  return `${baseSecret}:${passwordHash}`;
}

router.post('/register', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!name) {
      return res.status(400).json({ error: 'Name is required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    const token = signAuthToken(user);
    return res.status(201).json({ user, token });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
    const token = signAuthToken(safeUser);
    return res.json({ user: safeUser, token });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', requireAuth, (_req, res) => {
  return res.json({ message: 'Logged out successfully.' });
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (user && isEmailConfigured()) {
      const resetToken = jwt.sign(
        { sub: user.id, purpose: 'password-reset' },
        getResetSecret(user.passwordHash),
        { expiresIn: '15m' }
      );
      const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
      const resetLink = `${clientUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

      const subject = 'Reset your SubTrack password';
      const text = [
        `Hello ${user.name},`,
        '',
        'We received a request to reset your SubTrack password.',
        `Open this link within 15 minutes to set a new password: ${resetLink}`,
        '',
        'If you did not request this, you can safely ignore this email.',
      ].join('\n');

      const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f0fa;font-family:Arial,Helvetica,sans-serif;color:#1d1548;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 12px 30px rgba(29,21,72,0.08);">
      <tr>
        <td style="background:#1d1548;padding:24px 28px;color:#ffffff;">
          <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#d8b4fe;margin-bottom:8px;">SubTrack • Password Reset</div>
          <div style="font-size:20px;font-weight:800;">Reset your password</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <p style="margin:0 0 14px;font-size:15px;color:#4b465c;">Click the button below to choose a new password. This link expires in 15 minutes.</p>
          <p style="margin:22px 0;">
            <a href="${resetLink}" style="display:inline-block;padding:12px 24px;background:#a855f7;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:700;font-size:14px;">Reset Password</a>
          </p>
          <p style="margin:0;font-size:12px;color:#68627d;">If you did not request a password reset, you can safely ignore this email.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

      sendReminderEmail({ to: user.email, subject, text, html }).catch((err) => {
        console.error('[ForgotPassword] Failed to send reset email:', err);
      });
    }

    return res.json({
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!token) {
      return res.status(400).json({ error: 'Reset token is required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const decoded = jwt.decode(token);
    if (!decoded || !decoded.sub || decoded.purpose !== 'password-reset') {
      return res.status(400).json({ error: 'Invalid or expired reset link.' });
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset link.' });
    }

    try {
      const verified = jwt.verify(token, getResetSecret(user.passwordHash));
      if (verified.purpose !== 'password-reset') {
        return res.status(400).json({ error: 'Invalid or expired reset link.' });
      }
    } catch {
      return res.status(400).json({ error: 'Invalid or expired reset link.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowLeft } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-split">
        <div className="auth-showcase">
          <div>
            <div className="brand" style={{ color: '#ffffff', marginBottom: 26 }}>
              <span
                className="brand-badge"
                style={{ background: 'rgba(255,255,255,0.16)', boxShadow: 'none' }}
              >
                <Sparkles size={18} />
              </span>
              <span>SubTrack</span>
            </div>
            <h2 style={{ fontSize: '1.85rem', fontWeight: 800, lineHeight: 1.2, marginBottom: 12 }}>
              Locked out? Reset in seconds.
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.93rem' }}>
              We&apos;ll email you a secure, single-use link valid for 15 minutes.
            </p>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.65)' }}>
            Personal subscription & payment tracking.
          </div>
        </div>

        <div className="auth-form-pane">
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: 6 }}>Forgot password</h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: 22, fontSize: '0.92rem' }}>
            Enter your account email and we&apos;ll send you a reset link.
          </p>

          {error && <div className="alert-error">{error}</div>}
          {message && <div className="alert-success">{message}</div>}

          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="forgot-email">Email address</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading ? 'Sending link...' : 'Send Reset Link'}
            </button>
          </form>

          <p style={{ marginTop: 22, textAlign: 'center', fontSize: '0.9rem' }}>
            <Link
              to="/login"
              style={{
                color: 'var(--ink-secondary)',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ArrowLeft size={15} />
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

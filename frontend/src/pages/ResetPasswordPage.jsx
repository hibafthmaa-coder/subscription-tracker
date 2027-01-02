import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!token) {
      setError('Missing reset token. Please request a new password reset link.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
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
              Choose a fresh password.
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.93rem' }}>
              Once updated, this reset link automatically expires.
            </p>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.65)' }}>
            Personal subscription & payment tracking.
          </div>
        </div>

        <div className="auth-form-pane">
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: 6 }}>Set new password</h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: 22, fontSize: '0.92rem' }}>
            Enter your new password below.
          </p>

          {error && <div className="alert-error">{error}</div>}
          {message && (
            <div className="alert-success">
              {message}{' '}
              <Link to="/login" style={{ textDecoration: 'underline', fontWeight: 800 }}>
                Sign in now
              </Link>
            </div>
          )}

          {!message && (
            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="reset-pass">New Password</label>
                <input
                  id="reset-pass"
                  type="password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reset-confirm">Confirm Password</label>
                <input
                  id="reset-confirm"
                  type="password"
                  placeholder="Repeat new password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

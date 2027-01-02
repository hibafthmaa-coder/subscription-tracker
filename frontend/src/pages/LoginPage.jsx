import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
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
              Every recurring rupee, clearly tracked.
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.93rem' }}>
              Keep your personal subscriptions, payment history, and renewal alerts in one private workspace.
            </p>
          </div>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <CheckCircle2 size={17} color="#c084fc" />
              <span>Monthly & yearly INR equivalent totals</span>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={17} color="#c084fc" />
              <span>Email reminders 3 days before & on payment day</span>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={17} color="#c084fc" />
              <span>Private payment & subscription history</span>
            </div>
          </div>
        </div>

        <div className="auth-form-pane">
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: 6 }}>Welcome back</h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: 24, fontSize: '0.92rem' }}>
            Sign in to view your recurring spending and upcoming renewals.
          </p>

          {error && <div className="alert-error">{error}</div>}

          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label htmlFor="login-password" style={{ marginBottom: 0 }}>Password</label>
                <Link
                  to="/forgot-password"
                  style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-purple-hover)' }}
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p style={{ marginTop: 22, textAlign: 'center', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Don&apos;t have an account?{' '}
            <Link to="/register" style={{ color: 'var(--accent-purple-hover)', fontWeight: 700 }}>
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

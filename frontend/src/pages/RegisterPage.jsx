import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await register(name, email, password);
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
              Never get surprised by a renewal again.
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.93rem' }}>
              Set up your private subscription tracker in under a minute.
            </p>
          </div>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <CheckCircle2 size={17} color="#c084fc" />
              <span>Track Weekly, Monthly, Quarterly & Yearly plans</span>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={17} color="#c084fc" />
              <span>Advance & payment-day email reminders</span>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={17} color="#c084fc" />
              <span>Category spending insights with charts</span>
            </div>
          </div>
        </div>

        <div className="auth-form-pane">
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: 6 }}>Create account</h1>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: 22, fontSize: '0.92rem' }}>
            Start tracking your recurring INR subscriptions and renewal alerts.
          </p>

          {error && <div className="alert-error">{error}</div>}

          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                type="text"
                placeholder="Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email address</label>
              <input
                id="reg-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading ? 'Creating account...' : 'Join Now'}
            </button>
          </form>

          <p style={{ marginTop: 22, textAlign: 'center', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent-purple-hover)', fontWeight: 700 }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

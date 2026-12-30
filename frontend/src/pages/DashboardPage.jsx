import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ArrowRight, Calendar, TrendingUp, CreditCard, BellRing } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  CYCLE_LABELS,
  daysUntil,
  formatCountdown,
  formatDate,
  formatINR,
  getServiceBrand,
} from '../utils/format';
import SubscriptionModal from '../components/SubscriptionModal';

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/analytics/summary');
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const dueSoonCount =
    summary?.upcomingRenewals?.filter((sub) => {
      const d = daysUntil(sub.nextRenewalDate);
      return d !== null && d >= 0 && d <= 3;
    }).length || 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Recurring Overview</h1>
          <p className="page-subtitle">
            Your active INR subscriptions, normalized spending, and upcoming renewal timeline.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={18} />
          Add Subscription
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading your dashboard...</div>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="card-featured">
              <span className="featured-pill">
                <BellRing size={13} />
                Active Recurring
              </span>
              <div className="metric-label">Monthly Equivalent</div>
              <div className="metric-value">{formatINR(summary?.monthlyEquivalent)}</div>
              <p className="muted-text" style={{ fontSize: '0.84rem', marginTop: 10 }}>
                Normalized across {summary?.activeCount || 0} active subscription
                {summary?.activeCount === 1 ? '' : 's'} (estimate, not actual monthly charge).
              </p>
            </div>

            <div className="card card-interactive">
              <div className="metric-label">Yearly Projection</div>
              <div className="metric-value">{formatINR(summary?.yearlyEquivalent)}</div>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.85rem', marginTop: 10 }}>
                Monthly equivalent × 12 • {dueSoonCount} renewing within 3 days.
              </p>
              <Link
                to="/analytics"
                className="btn btn-muted btn-sm"
                style={{ marginTop: 18, width: 'fit-content' }}
              >
                <TrendingUp size={15} />
                View Analytics
              </Link>
            </div>

            <div className="card card-interactive">
              <div className="metric-label">Quick Actions</div>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.88rem', marginBottom: 18 }}>
                Record manual payments or manage your active recurring plans.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Link to="/payments" className="btn btn-ghost btn-sm">
                  <CreditCard size={15} />
                  Payment History
                </Link>
                <Link to="/subscriptions" className="btn btn-dark btn-sm">
                  Manage Subscriptions
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>

          <div className="card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Upcoming Renewals</h2>
                <p style={{ color: 'var(--ink-secondary)', fontSize: '0.85rem' }}>
                  Email alerts trigger 3 days before and on the payment day.
                </p>
              </div>
              <Link to="/subscriptions" className="btn btn-ghost btn-sm">
                See all
              </Link>
            </div>

            {!summary?.upcomingRenewals?.length ? (
              <div className="empty-state">
                <h3>No active subscriptions yet</h3>
                <p style={{ marginBottom: 16 }}>
                  Add your first recurring service to see monthly equivalents and renewal alerts.
                </p>
                <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
                  <Plus size={16} />
                  Add Subscription
                </button>
              </div>
            ) : (
              <div className="list-stack">
                {summary.upcomingRenewals.map((sub) => {
                  const brand = getServiceBrand(sub.name);
                  const countdown = formatCountdown(sub.nextRenewalDate);
                  return (
                    <Link key={sub.id} to={`/subscriptions/${sub.id}`} className="list-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <span className="service-avatar" style={{ background: brand.bg }}>
                          {brand.label}
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '1rem' }}>{sub.name}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                            {sub.category} • {CYCLE_LABELS[sub.billingCycle]}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <span className={`badge badge-countdown-${countdown.tone}`}>
                          {countdown.text}
                        </span>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, fontSize: '1rem' }}>{formatINR(sub.amount)}</div>
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: '0.79rem',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            <Calendar size={12} />
                            {formatDate(sub.nextRenewalDate)}
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {showAdd && (
        <SubscriptionModal
          onClose={() => setShowAdd(false)}
          onSaved={() => {
            setShowAdd(false);
            loadSummary();
          }}
        />
      )}
    </div>
  );
}

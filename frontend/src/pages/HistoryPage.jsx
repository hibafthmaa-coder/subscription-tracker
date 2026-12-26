import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CYCLE_LABELS, formatDate, formatINR } from '../utils/format';

export default function HistoryPage() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/subscriptions?view=history');
      setSubscriptions(data.subscriptions);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleResume(id) {
    try {
      await apiRequest(`/subscriptions/${id}/resume`, { method: 'POST' });
      loadHistory();
    } catch (err) {
      setError(err.message);
    }
  }

  const visible =
    filter === 'ALL' ? subscriptions : subscriptions.filter((sub) => sub.status === filter);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscription History</h1>
          <p className="page-subtitle">
            Review paused, cancelled, and expired subscriptions along with their preserved payment records.
          </p>
        </div>

        <div className="filter-pills">
          {['ALL', 'PAUSED', 'CANCELLED', 'EXPIRED'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`filter-pill ${filter === tab ? 'active' : ''}`}
              onClick={() => setFilter(tab)}
            >
              {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading history...</div>
      ) : visible.length === 0 ? (
        <div className="card empty-state">
          <h3>No historical subscriptions</h3>
          <p>Paused, cancelled, or expired subscriptions will appear here without losing payment records.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {visible.map((sub) => (
            <div key={sub.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge badge-purple">{sub.category}</span>
                <span className={`badge badge-${sub.status.toLowerCase()}`}>{sub.status}</span>
              </div>

              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{sub.name}</h3>
              <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                {formatINR(sub.amount)}{' '}
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  / {CYCLE_LABELS[sub.billingCycle]}
                </span>
              </div>
              <div style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                Last renewal date: {formatDate(sub.nextRenewalDate)}
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                <Link to={`/subscriptions/${sub.id}`} className="btn btn-dark btn-sm">
                  View Details & Payments
                </Link>
                {sub.status === 'PAUSED' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleResume(sub.id)}
                  >
                    <Play size={14} />
                    Resume
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

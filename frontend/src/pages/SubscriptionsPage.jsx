import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pause, Play, XCircle, Pencil } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CYCLE_LABELS, formatDate, formatINR } from '../utils/format';
import SubscriptionModal from '../components/SubscriptionModal';

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalSub, setModalSub] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/subscriptions?status=ACTIVE');
      setSubscriptions(data.subscriptions);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  async function handleAction(id, action) {
    try {
      await apiRequest(`/subscriptions/${id}/${action}`, { method: 'POST' });
      loadSubscriptions();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Subscriptions</h1>
          <p className="page-subtitle">
            Manage your active recurring services. Paused, cancelled, and expired records move to History.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={18} />
          Add Subscription
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading subscriptions...</div>
      ) : subscriptions.length === 0 ? (
        <div className="card empty-state">
          <h3>No active subscriptions</h3>
          <p style={{ marginBottom: 18 }}>
            Start tracking your Netflix, Spotify, cloud storage, or software plans.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} />
            Add Subscription
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {subscriptions.map((sub) => (
            <div key={sub.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <span className="badge badge-purple" style={{ marginBottom: 8 }}>
                    {sub.category}
                  </span>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                    <Link to={`/subscriptions/${sub.id}`}>{sub.name}</Link>
                  </h3>
                </div>
                <span className="badge badge-active">Active</span>
              </div>

              <div>
                <div style={{ fontSize: '1.65rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                  {formatINR(sub.amount)}
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                    {' '}
                    / {CYCLE_LABELS[sub.billingCycle]}
                  </span>
                </div>
                <div style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  Monthly eq: {formatINR(sub.monthlyEquivalent)} • Renews {formatDate(sub.nextRenewalDate)}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                <Link to={`/subscriptions/${sub.id}`} className="btn btn-dark btn-sm">
                  Details
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setModalSub(sub)}
                >
                  <Pencil size={14} />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleAction(sub.id, 'pause')}
                >
                  <Pause size={14} />
                  Pause
                </button>
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  onClick={() => handleAction(sub.id, 'cancel')}
                >
                  <XCircle size={14} />
                  Cancel
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(showCreate || modalSub) && (
        <SubscriptionModal
          initialData={modalSub}
          onClose={() => {
            setShowCreate(false);
            setModalSub(null);
          }}
          onSaved={() => {
            setShowCreate(false);
            setModalSub(null);
            loadSubscriptions();
          }}
        />
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pause, XCircle, Pencil, Search, Clock } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  CYCLE_LABELS,
  formatCountdown,
  formatDate,
  formatINR,
  getServiceBrand,
} from '../utils/format';
import SubscriptionModal from '../components/SubscriptionModal';

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalSub, setModalSub] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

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
    setError('');
    try {
      await apiRequest(`/subscriptions/${id}/${action}`, { method: 'POST' });
      loadSubscriptions();
    } catch (err) {
      setError(err.message);
    }
  }

  const availableCategories = useMemo(() => {
    const unique = Array.from(new Set(subscriptions.map((s) => s.category))).sort();
    return ['ALL', ...unique];
  }, [subscriptions]);

  const filteredSubscriptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      const matchesCat = selectedCategory === 'ALL' || sub.category === selectedCategory;
      const matchesSearch =
        !q || sub.name.toLowerCase().includes(q) || sub.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [subscriptions, searchQuery, selectedCategory]);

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

      {subscriptions.length > 0 && (
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search services or categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-pills">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            ))}
          </div>
        </div>
      )}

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
      ) : filteredSubscriptions.length === 0 ? (
        <div className="card empty-state">
          <h3>No matching subscriptions</h3>
          <p>Try clearing your search or selecting All categories.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {filteredSubscriptions.map((sub) => {
            const brand = getServiceBrand(sub.name);
            const countdown = formatCountdown(sub.nextRenewalDate);
            return (
              <div
                key={sub.id}
                className="card card-interactive"
                style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="service-avatar" style={{ background: brand.bg }}>
                      {brand.label}
                    </span>
                    <div>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                        <Link to={`/subscriptions/${sub.id}`}>{sub.name}</Link>
                      </h3>
                      <span className="badge badge-purple" style={{ marginTop: 4 }}>
                        {sub.category}
                      </span>
                    </div>
                  </div>
                  <span className={`badge badge-countdown-${countdown.tone}`}>{countdown.text}</span>
                </div>

                <div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.03em' }}>
                    {formatINR(sub.amount)}
                    <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                      {' '}
                      / {CYCLE_LABELS[sub.billingCycle]}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    Monthly eq: <strong>{formatINR(sub.monthlyEquivalent)}</strong> • Renews{' '}
                    {formatDate(sub.nextRenewalDate)}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 'auto', paddingTop: 4 }}>
                  <Link to={`/subscriptions/${sub.id}`} className="btn btn-dark btn-sm">
                    Details
                  </Link>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setModalSub(sub)}
                  >
                    <Pencil size={13} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleAction(sub.id, 'pause')}
                  >
                    <Pause size={13} />
                    Pause
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleAction(sub.id, 'expire')}
                  >
                    <Clock size={13} />
                    Expire
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => handleAction(sub.id, 'cancel')}
                  >
                    <XCircle size={13} />
                    Cancel
                  </button>
                </div>
              </div>
            );
          })}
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

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Pause, Play, XCircle, Clock, Pencil } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CYCLE_LABELS, formatDate, formatINR } from '../utils/format';
import SubscriptionModal from '../components/SubscriptionModal';
import PaymentModal from '../components/PaymentModal';

export default function SubscriptionDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/subscriptions/${id}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleStatusAction(action) {
    try {
      await apiRequest(`/subscriptions/${id}/${action}`, { method: 'POST' });
      loadDetail();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <div className="card">Loading subscription details...</div>;
  if (error) return <div className="alert-error">{error}</div>;
  if (!data?.subscription) return null;

  const { subscription: sub, payments, reminders } = data;
  const statusClass = `badge-${sub.status.toLowerCase()}`;

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <Link to="/subscriptions" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          Back to Subscriptions
        </Link>
      </div>

      <div className="card-featured" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <span className="featured-pill">{sub.category}</span>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: 6 }}>{sub.name}</h1>
            <p className="muted-text">
              {formatINR(sub.amount)} • {CYCLE_LABELS[sub.billingCycle]} (Monthly eq:{' '}
              {formatINR(sub.monthlyEquivalent)})
            </p>
            <p className="muted-text" style={{ marginTop: 6 }}>
              Next Renewal Date: <strong>{formatDate(sub.nextRenewalDate)}</strong>
            </p>
            {sub.notes && (
              <p className="muted-text" style={{ marginTop: 8, fontSize: '0.88rem' }}>
                Note: {sub.notes}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12 }}>
            <span className={`badge ${statusClass}`}>{sub.status}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowPayment(true)}>
                <CreditCard size={14} />
                Record Payment
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowEdit(true)}>
                <Pencil size={14} />
                Edit
              </button>
              {sub.status === 'ACTIVE' && (
                <button
                  type="button"
                  className="btn btn-muted btn-sm"
                  onClick={() => handleStatusAction('pause')}
                >
                  <Pause size={14} />
                  Pause
                </button>
              )}
              {sub.status === 'PAUSED' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleStatusAction('resume')}
                >
                  <Play size={14} />
                  Resume
                </button>
              )}
              {sub.status !== 'CANCELLED' && (
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  onClick={() => handleStatusAction('cancel')}
                >
                  <XCircle size={14} />
                  Cancel
                </button>
              )}
              {sub.status !== 'EXPIRED' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleStatusAction('expire')}
                >
                  <Clock size={14} />
                  Mark Expired
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="card">
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 14 }}>Payment History</h2>
          {payments.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)' }}>No payments recorded for this subscription yet.</p>
          ) : (
            <div className="list-stack">
              {payments.map((p) => (
                <div key={p.id} className="list-row">
                  <div>
                    <div style={{ fontWeight: 700 }}>{formatINR(p.amount)}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                      {formatDate(p.paymentDate)} • {p.billingCycleKey}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`badge badge-${p.status.toLowerCase()}`}>{p.status}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingPayment(p)}
                    >
                      <Pencil size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 14 }}>Email Reminder Log</h2>
          {reminders.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)' }}>
              No reminders sent yet. Reminders trigger 3 days before and on the renewal payment day.
            </p>
          ) : (
            <div className="list-stack">
              {reminders.map((r) => (
                <div key={r.id} className="list-row">
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      For renewal {formatDate(r.renewalDate)}{' '}
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                        ({r.daysBefore === 0 ? 'Payment day' : `${r.daysBefore} days before`})
                      </span>
                    </div>
                    {r.errorMessage && (
                      <div style={{ fontSize: '0.8rem', color: '#dc2626' }}>{r.errorMessage}</div>
                    )}
                  </div>
                  <span className={`badge badge-${r.status.toLowerCase()}`}>{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showEdit && (
        <SubscriptionModal
          initialData={sub}
          onClose={() => setShowEdit(false)}
          onSaved={() => {
            setShowEdit(false);
            loadDetail();
          }}
        />
      )}

      {(showPayment || editingPayment) && (
        <PaymentModal
          subscriptions={[sub]}
          defaultSubscriptionId={sub.id}
          initialData={editingPayment}
          onClose={() => {
            setShowPayment(false);
            setEditingPayment(null);
          }}
          onSaved={() => {
            setShowPayment(false);
            setEditingPayment(null);
            loadDetail();
          }}
        />
      )}
    </div>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatDate, todayISO } from '../utils/format';

export default function PaymentModal({
  subscriptions,
  defaultSubscriptionId = '',
  initialData = null,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(initialData?.id);
  const [subscriptionId, setSubscriptionId] = useState(
    initialData?.subscriptionId || defaultSubscriptionId || subscriptions[0]?.id || ''
  );
  const selectedSub = subscriptions.find((s) => s.id === subscriptionId);

  const [amount, setAmount] = useState(
    initialData?.amount ? String(initialData.amount) : selectedSub ? String(selectedSub.amount) : ''
  );
  const [paymentDate, setPaymentDate] = useState(
    initialData?.paymentDate ? initialData.paymentDate.slice(0, 10) : todayISO()
  );
  const [status, setStatus] = useState(initialData?.status || 'PAID');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleSubscriptionChange(newId) {
    setSubscriptionId(newId);
    const sub = subscriptions.find((s) => s.id === newId);
    if (sub) setAmount(String(sub.amount));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!isEditing && !subscriptionId) {
      setError('Please select a subscription.');
      return;
    }
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Payment amount must be greater than 0.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await apiRequest(`/payments/${initialData.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            amount: numAmount,
            paymentDate,
            status,
            notes: notes.trim(),
          }),
        });
      } else {
        await apiRequest('/payments', {
          method: 'POST',
          body: JSON.stringify({
            subscriptionId,
            amount: numAmount,
            paymentDate,
            status,
            notes: notes.trim(),
          }),
        });
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const canChangeStatus = !isEditing || initialData?.status === 'PENDING';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pay-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="pay-modal-title">{isEditing ? 'Edit Payment' : 'Record Payment'}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="pay-sub">Subscription</label>
            <select
              id="pay-sub"
              value={subscriptionId}
              onChange={(e) => handleSubscriptionChange(e.target.value)}
              disabled={isEditing || Boolean(defaultSubscriptionId)}
            >
              {subscriptions.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.status})
                </option>
              ))}
            </select>
          </div>

          {selectedSub && (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              Current renewal date: <strong>{formatDate(selectedSub.nextRenewalDate)}</strong>.{' '}
              {status === 'PAID' && (!isEditing || initialData?.status === 'PENDING')
                ? selectedSub.status === 'CANCELLED' || selectedSub.status === 'EXPIRED'
                  ? 'Cancelled/Expired subscriptions do not advance renewal dates.'
                  : 'Marking as Paid will advance the next renewal date automatically.'
                : status === 'PENDING'
                  ? 'Pending payments keep the renewal date unchanged.'
                  : 'Editing an already Paid record will not advance the renewal date again.'}
            </p>
          )}

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="pay-amount">Amount (₹ INR)</label>
              <input
                id="pay-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="pay-date">Payment Date</label>
              <input
                id="pay-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="pay-status">Payment Status</label>
            <select
              id="pay-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={!canChangeStatus}
            >
              <option value="PAID">Paid (Confirmed)</option>
              <option value="PENDING">Pending (Not yet confirmed)</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="pay-notes">Note (Optional)</label>
            <input
              id="pay-notes"
              type="text"
              placeholder="e.g. Paid via UPI"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

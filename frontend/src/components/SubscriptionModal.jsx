import { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CATEGORIES, CYCLE_LABELS, POPULAR_PRESETS, todayISO } from '../utils/format';

export default function SubscriptionModal({ initialData = null, onClose, onSaved }) {
  const isEditing = Boolean(initialData?.id);
  const [name, setName] = useState(initialData?.name || '');
  const [amount, setAmount] = useState(initialData?.amount ? String(initialData.amount) : '');
  const [billingCycle, setBillingCycle] = useState(initialData?.billingCycle || 'MONTHLY');
  const [nextRenewalDate, setNextRenewalDate] = useState(
    initialData?.nextRenewalDate ? initialData.nextRenewalDate.slice(0, 10) : todayISO()
  );
  const [category, setCategory] = useState(initialData?.category || CATEGORIES[0]);
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function applyPreset(preset) {
    setName(preset.name);
    setAmount(String(preset.amount));
    setBillingCycle(preset.billingCycle);
    setCategory(preset.category);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Service name is required.');
      return;
    }
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!nextRenewalDate) {
      setError('Next renewal date is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        amount: numAmount,
        billingCycle,
        nextRenewalDate,
        category,
        notes: notes.trim(),
      };

      if (isEditing) {
        await apiRequest(`/subscriptions/${initialData.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/subscriptions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sub-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="sub-modal-title">{isEditing ? 'Edit Subscription' : 'Add Subscription'}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {!isEditing && (
          <div style={{ marginBottom: 18 }}>
            <div
              style={{
                fontSize: '0.76rem',
                fontWeight: 700,
                color: 'var(--ink-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: 8,
              }}
            >
              Quick Fill Popular Plans
            </div>
            <div className="preset-chips">
              {POPULAR_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="preset-chip"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.name} • ₹{preset.amount}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <div className="alert-error">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="sub-name">Service Name</label>
            <input
              id="sub-name"
              type="text"
              placeholder="e.g. Netflix, Spotify, iCloud"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="sub-amount">Amount (₹ INR)</label>
              <input
                id="sub-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="199.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="sub-cycle">Billing Cycle</label>
              <select
                id="sub-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value)}
              >
                {Object.entries(CYCLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="sub-renewal">Next Renewal Date</label>
              <input
                id="sub-renewal"
                type="date"
                value={nextRenewalDate}
                onChange={(e) => setNextRenewalDate(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="sub-category">Category</label>
              <select
                id="sub-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="sub-notes">Notes (Optional)</label>
            <textarea
              id="sub-notes"
              rows="2"
              placeholder="Plan details or account email..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Subscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

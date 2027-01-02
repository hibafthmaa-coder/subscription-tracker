import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, CheckCircle, Pencil, Download } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatDate, formatINR, getServiceBrand } from '../utils/format';
import PaymentModal from '../components/PaymentModal';

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payData, subData] = await Promise.all([
        apiRequest('/payments'),
        apiRequest('/subscriptions'),
      ]);
      setPayments(payData.payments);
      setSubscriptions(subData.subscriptions);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleConfirmPaid(paymentId) {
    setError('');
    try {
      await apiRequest(`/payments/${paymentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'PAID' }),
      });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  const stats = useMemo(() => {
    const paidTotal = payments
      .filter((p) => p.status === 'PAID')
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const pendingCount = payments.filter((p) => p.status === 'PENDING').length;
    return { paidTotal, pendingCount, totalCount: payments.length };
  }, [payments]);

  function handleExportCsv() {
    const header = ['Date', 'Subscription', 'Billing Cycle Key', 'Amount (INR)', 'Status', 'Notes'];
    const rows = payments.map((p) => [
      p.paymentDate,
      p.subscriptionName || 'Subscription',
      p.billingCycleKey,
      Number(p.amount || 0).toFixed(2),
      p.status,
      p.notes || '',
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `subtrack-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Payment History</h1>
          <p className="page-subtitle">
            Manual payment records (newest first). Confirmed Paid entries advance the subscription&apos;s next renewal date.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={payments.length === 0}
            onClick={handleExportCsv}
          >
            <Download size={17} />
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={subscriptions.length === 0}
            onClick={() => setShowModal(true)}
          >
            <Plus size={18} />
            Record Payment
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {!loading && payments.length > 0 && (
        <div className="kpi-strip">
          <div className="card">
            <div className="metric-label">Total Recorded Paid</div>
            <div className="metric-value" style={{ fontSize: '1.75rem' }}>
              {formatINR(stats.paidTotal)}
            </div>
          </div>
          <div className="card">
            <div className="metric-label">Pending Payments</div>
            <div className="metric-value" style={{ fontSize: '1.75rem' }}>
              {stats.pendingCount}
            </div>
          </div>
          <div className="card">
            <div className="metric-label">Total Entries</div>
            <div className="metric-value" style={{ fontSize: '1.75rem' }}>
              {stats.totalCount}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card">Loading payment history...</div>
      ) : payments.length === 0 ? (
        <div className="card empty-state">
          <h3>No payments recorded yet</h3>
          <p>
            {subscriptions.length === 0
              ? 'Add a subscription first before recording manual payments.'
              : 'Record your first Paid or Pending subscription payment.'}
          </p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Subscription</th>
                <th>Billing Cycle Key</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const brand = getServiceBrand(p.subscriptionName || '');
                return (
                  <tr key={p.id}>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          className="service-avatar service-avatar-sm"
                          style={{ background: brand.bg }}
                        >
                          {brand.label}
                        </span>
                        <span style={{ fontWeight: 700 }}>
                          {p.subscriptionName || 'Subscription'}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      {p.billingCycleKey}
                    </td>
                    <td style={{ fontWeight: 800 }}>{formatINR(p.amount)}</td>
                    <td>
                      <span className={`badge badge-${p.status.toLowerCase()}`}>{p.status}</span>
                    </td>
                    <td style={{ color: 'var(--ink-secondary)' }}>{p.notes || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {p.status === 'PENDING' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleConfirmPaid(p.id)}
                          >
                            <CheckCircle size={13} />
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditingPayment(p)}
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(showModal || editingPayment) && (
        <PaymentModal
          subscriptions={subscriptions}
          initialData={editingPayment}
          onClose={() => {
            setShowModal(false);
            setEditingPayment(null);
          }}
          onSaved={() => {
            setShowModal(false);
            setEditingPayment(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}

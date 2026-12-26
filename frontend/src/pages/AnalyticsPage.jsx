import { useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { apiRequest } from '../api/client';
import { formatINR } from '../utils/format';

const CHART_COLORS = ['#1d1548', '#b15df7', '#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6'];

export default function AnalyticsPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/analytics/summary')
      .then((data) => setSummary(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = summary?.categoryTotals || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Spending Analytics</h1>
          <p className="page-subtitle">
            Estimated monthly and yearly equivalents across Active subscriptions only.
          </p>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading analytics...</div>
      ) : (
        <>
          <div className="two-col-grid" style={{ marginBottom: 24 }}>
            <div className="card-featured">
              <span className="featured-pill">Estimated Recurring Total</span>
              <div className="metric-label">Monthly Equivalent (Active Only)</div>
              <div className="metric-value">{formatINR(summary?.monthlyEquivalent)}</div>
              <p className="muted-text" style={{ marginTop: 10, fontSize: '0.85rem' }}>
                This is a normalized monthly estimate, not the exact cash charged in a single month.
              </p>
            </div>

            <div className="card">
              <div className="metric-label">Yearly Equivalent (Active Only)</div>
              <div className="metric-value">{formatINR(summary?.yearlyEquivalent)}</div>
              <p style={{ color: 'var(--ink-secondary)', marginTop: 10, fontSize: '0.88rem' }}>
                Based on {summary?.activeCount || 0} active subscription
                {summary?.activeCount === 1 ? '' : 's'}. Paused, cancelled, and expired records are excluded.
              </p>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 18 }}>
              Category-wise Monthly Equivalent
            </h2>

            {categories.length === 0 ? (
              <div className="empty-state">
                <h3>No active spending data</h3>
                <p>Add or resume an active subscription to view your category breakdown.</p>
              </div>
            ) : (
              <div className="two-col-grid" style={{ alignItems: 'center' }}>
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={categories}
                        dataKey="monthlyEquivalent"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={68}
                        outerRadius={108}
                        paddingAngle={4}
                      >
                        {categories.map((entry, idx) => (
                          <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatINR(value)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="list-stack">
                  {categories.map((cat, idx) => (
                    <div key={cat.category} className="list-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 999,
                            background: CHART_COLORS[idx % CHART_COLORS.length],
                            display: 'inline-block',
                          }}
                        />
                        <span style={{ fontWeight: 700 }}>{cat.category}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 800 }}>{formatINR(cat.monthlyEquivalent)} / mo</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                          {formatINR(cat.yearlyEquivalent)} / yr
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

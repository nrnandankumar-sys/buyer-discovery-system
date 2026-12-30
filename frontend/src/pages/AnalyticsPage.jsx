import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Download, CheckCircle2, Ban } from 'lucide-react';
import api, { downloadWithAuth } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

const COLORS = ['#2563eb', '#0d9488', '#3b82f6', '#14b8a6', '#f59e0b', '#6366f1', '#ef4444', '#64748b'];

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [dash, setDash] = useState(null);
  const [dups, setDups] = useState(null);

  const load = async () => {
    try {
      const [aRes, dRes] = await Promise.all([api.get('/analytics/dashboard'), api.get('/duplicates')]);
      setDash(aRes.data.data);
      setDups(dRes.data.data);
    } catch {
      showToast('Failed to load analytics.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resolveDup = async (id, status) => {
    try {
      await api.put(`/duplicates/${id}`, { status });
      showToast(`Duplicate log marked as ${status}.`, 'success');
      await load();
    } catch {
      showToast('Failed to update duplicate status.', 'error');
    }
  };

  const c = dash?.charts || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Comprehensive Export Analytics & Duplicate Audit</h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            All 6 required performance visualizations plus duplicate review log
          </p>
        </div>
        <div className="btn-row">
          <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/buyers/export?format=csv', 'buyers_report.csv')}>
            <Download size={14} /> Export Buyers CSV
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/history/export', 'email_history_report.csv')}>
            <Download size={14} /> Export History CSV
          </button>
        </div>
      </div>

      <div className="charts-grid-2">
        <div className="card">
          <h3 className="card-title">1. Buyers by Country</h3>
          <div style={{ height: 260, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.buyersByCountry || []} margin={{ bottom: 24, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis dataKey="name" angle={-20} textAnchor="end" interval={0} fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">2. Buyers by Business Category</h3>
          <div style={{ height: 260, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.buyersByCategory || []} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis type="number" allowDecimals={false} fontSize={11} />
                <YAxis type="category" dataKey="name" width={110} fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="#0d9488" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">3. Buyer Discovery Source</h3>
          <div style={{ height: 260, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={c.buyersBySource || []} dataKey="value" nameKey="name" cx="50%" cy="46%" outerRadius={86}>
                  {(c.buyersBySource || []).map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">4. Email Validation Status</h3>
          <div style={{ height: 260, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={c.emailValidationStatus || []} dataKey="value" nameKey="name" cx="50%" cy="46%" innerRadius={52} outerRadius={86}>
                  {(c.emailValidationStatus || []).map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.name.includes('Invalid')
                          ? '#ef4444'
                          : entry.name.includes('Valid')
                          ? '#16a34a'
                          : entry.name.includes('Unknown')
                          ? '#f59e0b'
                          : '#94a3b8'
                      }
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">5. AI Classification Distribution</h3>
          <div style={{ height: 260, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.aiClassificationDistribution || []} margin={{ bottom: 20, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis dataKey="name" angle={-18} textAnchor="end" interval={0} fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">6. Campaign Sending Performance</h3>
          <div style={{ height: 260, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.campaignPerformance || []} margin={{ left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis dataKey="name" fontSize={10} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="sent" fill="#2563eb" name="Sent" />
                <Bar dataKey="responses" fill="#0d9488" name="Responses" />
                <Bar dataKey="skipped" fill="#f59e0b" name="Skipped" />
                <Bar dataKey="failed" fill="#ef4444" name="Failed" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Duplicate Prevention Review Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Duplicate Prevention Review Log ({dups?.duplicateLogCount || 0})</h3>
            <p className="card-subtitle">Normalized email checks prevent duplicate imports and repeated campaign sends</p>
          </div>
          <span className="badge badge-amber">{dups?.pendingReviewCount || 0} Pending Review</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Normalized Email</th>
                <th>Company / Buyer</th>
                <th>Source</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(dups?.duplicateLogs || []).map((d) => (
                <tr key={d._id}>
                  <td style={{ fontWeight: 600 }}>{d.normalizedEmail}</td>
                  <td>{d.companyName || '—'} {d.buyerName ? `(${d.buyerName})` : ''}</td>
                  <td>{d.source}</td>
                  <td style={{ fontSize: '0.8rem' }}>{d.reason}</td>
                  <td><StatusBadge value={d.status} /></td>
                  <td>
                    <div className="btn-row">
                      <button className="btn btn-secondary btn-sm" onClick={() => resolveDup(d._id, 'resolved')}>
                        <CheckCircle2 size={13} /> Resolve
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => resolveDup(d._id, 'ignored')}>
                        <Ban size={13} /> Ignore
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {(!dups?.duplicateLogs || dups.duplicateLogs.length === 0) && (
                <tr><td colSpan={6} className="table-empty">No duplicate events logged.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

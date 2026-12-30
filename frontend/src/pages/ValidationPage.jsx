import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, HelpCircle, Mail, Play, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import KpiCard from '../components/KpiCard';
import StatusBadge from '../components/StatusBadge';
import ModeBanner from '../components/ModeBanner';

export default function ValidationPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ summary: {}, items: [] });
  const [singleEmail, setSingleEmail] = useState('');
  const [singleResult, setSingleResult] = useState(null);
  const [filter, setFilter] = useState('All');
  const [running, setRunning] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/validation');
      setData(res.data.data);
    } catch (err) {
      showToast('Failed to load validation results.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runBatch = async () => {
    setRunning(true);
    try {
      const res = await api.post('/validation/batch', {});
      showToast(
        `Validated ${res.data.data.summary.total} emails: ${res.data.data.summary.validFormatMx} valid format/MX, ${res.data.data.summary.invalid} invalid, ${res.data.data.summary.unknown} unknown.`,
        'success'
      );
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Batch validation failed.', 'error');
    } finally {
      setRunning(false);
    }
  };

  const checkSingle = async (e) => {
    e.preventDefault();
    if (!singleEmail.trim()) return;
    try {
      const res = await api.post('/validation/single', { email: singleEmail.trim() });
      setSingleResult(res.data.data);
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Validation failed.', 'error');
    }
  };

  const s = data.summary || {};
  const filtered = (data.items || []).filter((i) => (filter === 'All' ? true : i.status === filter));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModeBanner variant="info" title="Honest Verification Policy:">
        {s.disclaimer ||
          'Syntax and MX checks verify address format and domain mail routing only. They do not prove that a mailbox exists or accepts messages.'}
      </ModeBanner>

      <div className="kpi-grid">
        <KpiCard label="Total Emails Checked" value={s.total} icon={Mail} tone="blue" />
        <KpiCard label="Valid Format & MX" value={s.validFormatMx} subtitle="MX routing detected" icon={ShieldCheck} tone="green" />
        <KpiCard label="Invalid Emails" value={s.invalid} subtitle="Bad syntax, disposable, or no MX" icon={ShieldAlert} tone="red" />
        <KpiCard label="Unknown Status" value={s.unknown} subtitle="Demo / unresolvable MX" icon={HelpCircle} tone="amber" />
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Quick Single Email Check & Batch Validation</h3>
            <p className="card-subtitle">Checks RFC syntax, domain structure, MX records, disposable domains, duplicates & suppression status</p>
          </div>
          <button className="btn btn-primary" onClick={runBatch} disabled={running}>
            <Play size={15} /> {running ? 'Validating All...' : 'Validate All Buyers'}
          </button>
        </div>

        <form onSubmit={checkSingle} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ maxWidth: 380 }}
            placeholder="Enter email address to test (e.g. buyer@company.com)"
            value={singleEmail}
            onChange={(e) => setSingleEmail(e.target.value)}
          />
          <button type="submit" className="btn btn-teal">Check Email</button>
        </form>

        {singleResult && (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 10,
              background: '#f8fbff',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              fontSize: '0.84rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <strong>{singleResult.email}</strong>
              <StatusBadge value={singleResult.status} />
              {singleResult.isDuplicate && <span className="badge badge-blue">Duplicate Exists</span>}
              {singleResult.isSuppressed && <span className="badge badge-red">Suppressed</span>}
              {singleResult.isRoleBased && <span className="badge badge-gray">Role-Based</span>}
            </div>
            <div style={{ color: 'var(--text-secondary)' }}>{singleResult.mailboxVerificationNote}</div>
            {singleResult.mxRecords?.length > 0 && (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                MX Records: {singleResult.mxRecords.slice(0, 3).join(', ')}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="tabs">
            {[
              ['All', 'All'],
              ['valid_format_mx', 'Valid Format & MX'],
              ['unknown', 'Unknown'],
              ['invalid', 'Invalid'],
            ].map(([val, label]) => (
              <button
                key={val}
                className={`tab-btn ${filter === val ? 'active' : ''}`}
                onClick={() => setFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="btn btn-secondary btn-sm" onClick={load}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email Address</th>
                <th>Syntax</th>
                <th>Domain</th>
                <th>MX Check</th>
                <th>Flags</th>
                <th>Status</th>
                <th>Verification Note</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item._id || item.normalizedEmail}>
                  <td style={{ fontWeight: 600 }}>{item.email}</td>
                  <td>{item.syntaxValid ? '✓ Valid' : '✗ Invalid'}</td>
                  <td>{item.domain || '—'}</td>
                  <td>
                    {item.mxFound === true
                      ? `✓ ${item.mxRecords?.length || 1} MX`
                      : item.mxFound === false
                      ? '✗ None'
                      : '— Unchecked'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {item.isDisposable && <span className="badge badge-red">Disposable</span>}
                      {item.isDuplicate && <span className="badge badge-blue">Duplicate</span>}
                      {item.isSuppressed && <span className="badge badge-red">Suppressed</span>}
                      {item.isRoleBased && <span className="badge badge-gray">Role</span>}
                    </div>
                  </td>
                  <td>
                    <StatusBadge value={item.status} />
                  </td>
                  <td style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', maxWidth: 280 }}>
                    {item.mailboxVerificationNote}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">No validation records match this filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

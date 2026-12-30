import React, { useEffect, useState } from 'react';
import { Save, Plus, Trash2, Database, Sparkles, Mail, Globe } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { showToast } = useToast();
  const { refreshHealth } = useAuth();
  const [profile, setProfile] = useState({
    companyName: '',
    companyAddress: '',
    defaultBusinessIntro: '',
    contactEmail: '',
    website: '',
    maxBatchSize: 25,
  });
  const [integrations, setIntegrations] = useState(null);
  const [suppressions, setSuppressions] = useState([]);
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupReason, setNewSupReason] = useState('Manual suppression');

  const load = async () => {
    try {
      const [sRes, dRes] = await Promise.all([api.get('/settings'), api.get('/duplicates')]);
      setProfile(sRes.data.data.profile);
      setIntegrations(sRes.data.data.integrations);
      setSuppressions(dRes.data.data.suppressions || []);
      refreshHealth();
    } catch {
      showToast('Failed to load settings.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/settings', profile);
      showToast('Sender profile settings saved.', 'success');
    } catch {
      showToast('Failed to save settings.', 'error');
    }
  };

  const addSuppression = async (e) => {
    e.preventDefault();
    if (!newSupEmail.trim()) return;
    try {
      await api.post('/suppressions', { email: newSupEmail.trim(), reason: newSupReason });
      setNewSupEmail('');
      showToast('Email added to suppression list.', 'success');
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to add suppression.', 'error');
    }
  };

  const removeSuppression = async (id) => {
    try {
      await api.delete(`/suppressions/${id}`);
      showToast('Removed from suppression list.', 'info');
      await load();
    } catch {
      showToast('Failed to remove entry.', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Live vs Demo Integration Cards */}
      <div className="kpi-grid">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Database size={16} /> Database</strong>
            <span className={`pill ${integrations?.database?.mode === 'mongodb' ? 'pill-live' : 'pill-demo'}`}>
              <span className="pill-dot" />
              {integrations?.database?.mode === 'mongodb' ? 'MongoDB Live' : 'Demo JSON DB'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {integrations?.database?.note || 'Checking status...'}
          </p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Sparkles size={16} /> Gemini AI</strong>
            <span className={`pill ${integrations?.gemini?.configured ? 'pill-live' : 'pill-demo'}`}>
              <span className="pill-dot" />
              {integrations?.gemini?.configured ? 'API Active' : 'Demo Heuristic'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Model: {integrations?.gemini?.model || 'gemini-2.0-flash'}. Configure <code>GEMINI_API_KEY</code> in <code>backend/.env</code>.
          </p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={16} /> Gmail OAuth</strong>
            <span className={`pill ${integrations?.gmail?.connected ? 'pill-live' : 'pill-demo'}`}>
              <span className="pill-dot" />
              {integrations?.gmail?.connected ? 'Connected' : 'Demo Mail'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {integrations?.gmail?.email
              ? `Active account: ${integrations.gmail.email}`
              : 'Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET & GOOGLE_REDIRECT_URI in backend/.env.'}
          </p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Globe size={16} /> Search API</strong>
            <span className={`pill ${integrations?.searchApi?.configured ? 'pill-live' : 'pill-demo'}`}>
              <span className="pill-dot" />
              {integrations?.searchApi?.configured ? 'Google CSE' : 'Demo Catalog'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Optional: add <code>GOOGLE_CSE_API_KEY</code> &amp; <code>GOOGLE_CSE_CX</code> for live authorized discovery.
          </p>
        </div>
      </div>

      {/* Company Sender Profile */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Exporter Company Profile & Sending Limits</h3>
            <p className="card-subtitle">Default values injected into email campaign templates and opt-out footers</p>
          </div>
        </div>
        <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid">
            <div className="form-field">
              <label>Company Name</label>
              <input className="input" value={profile.companyName || ''} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Contact Email</label>
              <input className="input" value={profile.contactEmail || ''} onChange={(e) => setProfile({ ...profile, contactEmail: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Website</label>
              <input className="input" value={profile.website || ''} onChange={(e) => setProfile({ ...profile, website: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Max Batch Send Size</label>
              <input
                className="input"
                type="number"
                min={1}
                max={100}
                value={profile.maxBatchSize || 25}
                onChange={(e) => setProfile({ ...profile, maxBatchSize: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="form-field">
            <label>Company Mailing Address (anti-spam compliance footer)</label>
            <input className="input" value={profile.companyAddress || ''} onChange={(e) => setProfile({ ...profile, companyAddress: e.target.value })} />
          </div>
          <div className="form-field">
            <label>Default Business Introduction</label>
            <textarea
              className="textarea"
              style={{ minHeight: 80 }}
              value={profile.defaultBusinessIntro || ''}
              onChange={(e) => setProfile({ ...profile, defaultBusinessIntro: e.target.value })}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary"><Save size={15} /> Save Profile</button>
          </div>
        </form>
      </div>

      {/* Suppression / Opt-out List */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Suppression & Opt-Out List ({suppressions.length})</h3>
            <p className="card-subtitle">Blocked from both CSV/Excel imports and outgoing email campaigns</p>
          </div>
        </div>
        <form onSubmit={addSuppression} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <input
            className="input"
            style={{ maxWidth: 280 }}
            type="email"
            placeholder="email-to-suppress@domain.com"
            value={newSupEmail}
            onChange={(e) => setNewSupEmail(e.target.value)}
          />
          <input
            className="input"
            style={{ maxWidth: 260 }}
            placeholder="Reason"
            value={newSupReason}
            onChange={(e) => setNewSupReason(e.target.value)}
          />
          <button type="submit" className="btn btn-danger"><Plus size={15} /> Add to Suppression</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Email</th><th>Reason</th><th>Source</th><th>Added</th><th>Action</th></tr>
            </thead>
            <tbody>
              {suppressions.map((s) => (
                <tr key={s._id}>
                  <td style={{ fontWeight: 600 }}>{s.normalizedEmail}</td>
                  <td>{s.reason}</td>
                  <td>{s.source}</td>
                  <td style={{ fontSize: '0.78rem' }}>{new Date(s.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => removeSuppression(s._id)}>
                      <Trash2 size={13} /> Remove
                    </button>
                  </td>
                </tr>
              ))}
              {suppressions.length === 0 && (
                <tr><td colSpan={5} className="table-empty">Suppression list is empty.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

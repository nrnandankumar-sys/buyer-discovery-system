import React, { useEffect, useState } from 'react';
import {
  Mail,
  Send,
  Link2,
  Unlink,
  Eye,
  Trash2,
  PlusCircle,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import ModeBanner from '../components/ModeBanner';

const TOKENS = ['{{buyerName}}', '{{companyName}}', '{{country}}', '{{productName}}', '{{businessIntro}}'];

export default function CampaignsPage() {
  const { showToast } = useToast();
  const [gmail, setGmail] = useState({ connected: false, oauthConfigured: false, note: '' });
  const [campaigns, setCampaigns] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [pdfs, setPdfs] = useState([]);

  const [form, setForm] = useState({
    name: '',
    subject: 'Product Catalogue 2026 — Partnership Opportunity for {{companyName}}',
    productName: 'Organic Spices & Essential Oils',
    businessIntro:
      'We are a certified manufacturer and exporter supplying international importers, wholesalers, and distributors worldwide.',
    bodyTemplate:
      'Hello {{buyerName}},\n\n{{businessIntro}}\n\nWe understand {{companyName}} operates in {{country}} and may be interested in {{productName}}. Please find our latest product presentation PDF attached for your review.\n\nWe would welcome the opportunity to share samples, MOQs, and export pricing.\n\nBest regards,\nTradePulse Global Exports',
    pdfId: '',
  });
  const [selectedBuyers, setSelectedBuyers] = useState(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingCampaign, setPendingCampaign] = useState(null);
  const [sending, setSending] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const loadAll = async () => {
    try {
      const [gRes, cRes, bRes, pRes] = await Promise.all([
        api.get('/gmail/status'),
        api.get('/campaigns'),
        api.get('/buyers?limit=500'),
        api.get('/pdfs'),
      ]);
      setGmail(gRes.data.data);
      setCampaigns(cRes.data.data || []);
      setBuyers(bRes.data.data.items || []);
      const pdfList = pRes.data.data || [];
      setPdfs(pdfList);
      setForm((prev) => {
        if (prev.pdfId) return prev;
        const def = pdfList.find((p) => p.isDefault) || pdfList[0];
        return { ...prev, pdfId: def ? def._id : '' };
      });
    } catch {
      showToast('Failed to load campaign data.', 'error');
    }
  };

  useEffect(() => {
    loadAll();
    const params = new URLSearchParams(window.location.search);
    if (params.get('gmail') === 'connected') {
      showToast(`Connected Gmail account: ${params.get('email')}`, 'success');
    } else if (params.get('gmail') === 'error') {
      showToast(`Gmail OAuth error: ${params.get('reason')}`, 'error');
    }
  }, []);

  const connectGmail = async () => {
    try {
      const res = await api.get('/gmail/connect-url');
      window.location.href = res.data.data.url;
    } catch (err) {
      showToast(err.response?.data?.message || 'OAuth credentials not configured in backend/.env.', 'warning');
    }
  };

  const disconnectGmail = async () => {
    try {
      await api.post('/gmail/disconnect');
      showToast('Gmail account disconnected.', 'info');
      await loadAll();
    } catch {
      showToast('Failed to disconnect.', 'error');
    }
  };

  const insertToken = (token) => {
    setForm((prev) => ({ ...prev, bodyTemplate: `${prev.bodyTemplate} ${token}` }));
  };

  const toggleBuyer = (id) => {
    setSelectedBuyers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectEligible = () => {
    const eligible = buyers.filter((b) => !b.optedOut && b.validationStatus !== 'invalid' && !b.lastEmailedAt);
    setSelectedBuyers(new Set(eligible.slice(0, 25).map((b) => b._id)));
  };

  const createDraftAndConfirm = async (sendNow) => {
    if (!form.name.trim()) {
      showToast('Please enter a campaign name.', 'warning');
      return;
    }
    if (sendNow && selectedBuyers.size === 0) {
      showToast('Select at least one buyer recipient.', 'warning');
      return;
    }
    try {
      const res = await api.post('/campaigns', {
        ...form,
        recipientIds: Array.from(selectedBuyers),
      });
      const created = res.data.data;
      await loadAll();
      if (sendNow) {
        setPendingCampaign(created);
        setConfirmOpen(true);
      } else {
        showToast('Campaign draft saved.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create campaign.', 'error');
    }
  };

  const executeConfirmedSend = async () => {
    if (!pendingCampaign) return;
    setSending(true);
    try {
      const res = await api.post(`/campaigns/${pendingCampaign._id}/send`, {
        confirmed: true,
        recipientIds: pendingCampaign.recipientIds,
      });
      setLastResult(res.data.data);
      const s = res.data.data.summary;
      showToast(
        `${res.data.data.mode === 'gmail_api' ? 'Sent' : 'Simulated'} ${s.sentCount} email(s). Skipped ${s.skippedDuplicateCount} duplicate, ${s.skippedSuppressedCount} suppressed, ${s.failedCount} failed.`,
        'success',
        6000
      );
      setConfirmOpen(false);
      setPendingCampaign(null);
      await loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Send failed.', 'error');
    } finally {
      setSending(false);
    }
  };

  const deleteCampaign = async (id) => {
    try {
      await api.delete(`/campaigns/${id}`);
      showToast('Campaign deleted.', 'info');
      await loadAll();
    } catch {
      showToast('Failed to delete campaign.', 'error');
    }
  };

  const sampleBuyer = buyers.find((b) => selectedBuyers.has(b._id)) || buyers[0] || {
    buyerName: 'Hannah Schmidt',
    companyName: 'NaturKraft Imports GmbH',
    country: 'Germany',
  };

  const renderedPreview = form.bodyTemplate
    .replace(/\{\{buyerName\}\}/g, sampleBuyer.buyerName || 'Partner')
    .replace(/\{\{companyName\}\}/g, sampleBuyer.companyName || 'Company')
    .replace(/\{\{country\}\}/g, sampleBuyer.country || 'Country')
    .replace(/\{\{productName\}\}/g, form.productName)
    .replace(/\{\{businessIntro\}\}/g, form.businessIntro);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Gmail OAuth Status Card */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h3 className="card-title">Gmail API Connection (Google OAuth 2.0)</h3>
            <p className="card-subtitle">Credentials & tokens remain strictly on the backend server — never exposed to the browser</p>
          </div>
          <div className="btn-row">
            {gmail.connected ? (
              <>
                <span className="pill pill-live">
                  <span className="pill-dot" /> Connected: {gmail.email}
                </span>
                <button className="btn btn-danger btn-sm" onClick={disconnectGmail}>
                  <Unlink size={14} /> Disconnect
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={connectGmail}>
                <Link2 size={14} /> Connect Gmail Account
              </button>
            )}
          </div>
        </div>
        <ModeBanner variant={gmail.connected ? 'teal' : 'warning'} title={gmail.connected ? 'Live Gmail Mode:' : 'Demo Simulation Mode:'}>
          {gmail.note}
        </ModeBanner>
      </div>

      {lastResult && (
        <ModeBanner variant={lastResult.mode === 'gmail_api' ? 'teal' : 'info'} title="Last Campaign Result:">
          {lastResult.honestNotice} (Processed: {lastResult.summary.sentCount} sent/simulated, {lastResult.summary.skippedDuplicateCount} duplicate blocked, {lastResult.summary.skippedSuppressedCount} suppressed, {lastResult.summary.failedCount} failed/invalid.)
        </ModeBanner>
      )}

      {/* Campaign Composer */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <h3 className="card-title">Create Personalized Campaign</h3>
            <p className="card-subtitle">Compose message with merge fields, attach product presentation PDF & confirm before send</p>
          </div>

          <div className="form-field">
            <label>Campaign Name *</label>
            <input
              className="input"
              placeholder="e.g. EU Wellness Distributors Q1 Outreach"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label>Subject Line *</label>
            <input
              className="input"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Product Name Token</label>
              <input
                className="input"
                value={form.productName}
                onChange={(e) => setForm({ ...form, productName: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Attach Product Presentation PDF</label>
              <select
                className="select"
                value={form.pdfId}
                onChange={(e) => setForm({ ...form, pdfId: e.target.value })}
              >
                <option value="">No attachment</option>
                {pdfs.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} ({p.originalFilename})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label>Business Introduction Token</label>
            <input
              className="input"
              value={form.businessIntro}
              onChange={(e) => setForm({ ...form, businessIntro: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label>Email Body Template *</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
              {TOKENS.map((t) => (
                <button key={t} type="button" className="token-chip" onClick={() => insertToken(t)}>
                  + {t}
                </button>
              ))}
            </div>
            <textarea
              className="textarea"
              rows={7}
              value={form.bodyTemplate}
              onChange={(e) => setForm({ ...form, bodyTemplate: e.target.value })}
            />
          </div>

          <div className="btn-row" style={{ justifyContent: 'space-between' }}>
            <button className="btn btn-secondary" type="button" onClick={() => setPreviewOpen(true)}>
              <Eye size={15} /> Preview Email
            </button>
            <div className="btn-row">
              <button className="btn btn-secondary" type="button" onClick={() => createDraftAndConfirm(false)}>
                <PlusCircle size={15} /> Save Draft
              </button>
              <button className="btn btn-teal" type="button" onClick={() => createDraftAndConfirm(true)}>
                <Send size={15} /> Review & Send ({selectedBuyers.size})
              </button>
            </div>
          </div>
        </div>

        {/* Recipient Selector */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h3 className="card-title">Select Target Buyers ({selectedBuyers.size}/25 max batch)</h3>
              <p className="card-subtitle">Suppressed, invalid, and previously contacted buyers are flagged</p>
            </div>
            <div className="btn-row">
              <button className="btn btn-secondary btn-sm" onClick={selectEligible}>Select Eligible</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedBuyers(new Set())}>Clear</button>
            </div>
          </div>

          <div className="table-wrap" style={{ maxHeight: 460, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th style={{ width: 34 }} />
                  <th>Buyer</th>
                  <th>Status / Flags</th>
                </tr>
              </thead>
              <tbody>
                {buyers.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedBuyers.has(b._id)}
                        onChange={() => toggleBuyer(b._id)}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{b.companyName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {b.buyerName} · {b.email}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <StatusBadge value={b.validationStatus} />
                        {b.optedOut && <span className="badge badge-red">Opted Out</span>}
                        {b.lastEmailedAt && <span className="badge badge-blue">Previously Sent</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Existing Campaigns */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Campaigns ({campaigns.length})</h3>
            <p className="card-subtitle">History of draft and completed outreach campaigns</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Attachment</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Sent / Skipped / Failed</th>
                <th>Responses</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{c.subject}</div>
                  </td>
                  <td>
                    {c.pdfName ? (
                      <span className="badge badge-blue">
                        <FileText size={11} /> {c.pdfName}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <span className={`badge ${c.sendMode === 'gmail_api' ? 'badge-green' : 'badge-amber'}`}>
                      {c.sendMode === 'gmail_api' ? 'Gmail API' : 'Demo Simulated'}
                    </span>
                  </td>
                  <td><StatusBadge value={c.status} /></td>
                  <td style={{ fontSize: '0.8rem' }}>
                    {c.sentCount || 0} / {(c.skippedDuplicateCount || 0) + (c.skippedSuppressedCount || 0)} / {c.failedCount || 0}
                  </td>
                  <td>{c.responseCount || 0}</td>
                  <td>
                    <div className="btn-row">
                      {c.status === 'draft' && (
                        <button
                          className="btn btn-teal btn-sm"
                          onClick={() => {
                            setPendingCampaign(c);
                            setConfirmOpen(true);
                          }}
                        >
                          <Send size={13} /> Send
                        </button>
                      )}
                      <button className="btn btn-danger btn-sm" onClick={() => deleteCampaign(c._id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {campaigns.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">No campaigns created yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview Modal */}
      <Modal
        open={previewOpen}
        title="Personalized Email Preview"
        onClose={() => setPreviewOpen(false)}
        footer={<button className="btn btn-primary" onClick={() => setPreviewOpen(false)}>Close Preview</button>}
      >
        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Sample recipient: <strong>{sampleBuyer.buyerName}</strong> ({sampleBuyer.companyName})
        </div>
        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
          Subject: {form.subject.replace(/\{\{companyName\}\}/g, sampleBuyer.companyName || 'Company')}
        </div>
        <div className="email-preview">{renderedPreview}</div>
        {form.pdfId && (
          <div className="badge badge-teal">
            <FileText size={13} /> Attachment: {pdfs.find((p) => p._id === form.pdfId)?.originalFilename || 'PDF'}
          </div>
        )}
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          An opt-out / unsubscribe footer is automatically appended to every outgoing message.
        </div>
      </Modal>

      {/* Mandatory User Confirmation Modal */}
      <Modal
        open={confirmOpen}
        title="Confirm Campaign Send"
        onClose={() => !sending && setConfirmOpen(false)}
        footer={
          <>
            <button className="btn btn-secondary" disabled={sending} onClick={() => setConfirmOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-teal" disabled={sending} onClick={executeConfirmedSend}>
              <Mail size={15} /> {sending ? 'Sending Batch...' : 'I Confirm — Proceed'}
            </button>
          </>
        }
      >
        {pendingCampaign && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="mode-banner">
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <div>
                <strong>{gmail.connected ? 'Live Gmail API Send:' : 'Demo Simulation Mode:'}</strong>{' '}
                {gmail.connected
                  ? `Real emails will be sent from ${gmail.email}.`
                  : 'Gmail OAuth is not connected. No real emails will leave the server; sends will be recorded honestly as demo_simulated.'}
              </div>
            </div>
            <div style={{ fontSize: '0.88rem', lineHeight: 1.6 }}>
              <div><strong>Campaign:</strong> {pendingCampaign.name}</div>
              <div><strong>Recipients Selected:</strong> {pendingCampaign.recipientIds?.length || 0}</div>
              <div><strong>Attachment:</strong> {pendingCampaign.pdfName || 'None'}</div>
              <div><strong>Safety Checks:</strong> Suppression list, invalid email block, duplicate history check, and opt-out footer are enforced automatically.</div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

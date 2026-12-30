import React, { useEffect, useState } from 'react';
import { Search, Download, MessageSquareReply, Eye, RefreshCw } from 'lucide-react';
import api, { downloadWithAuth } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

export default function EmailHistoryPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [selected, setSelected] = useState(null);

  const load = async () => {
    try {
      const params = new URLSearchParams({ search, status });
      const res = await api.get(`/history?${params.toString()}`);
      setItems(res.data.data || []);
    } catch {
      showToast('Failed to load email history.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, [status]);

  const markReplied = async (id) => {
    try {
      await api.put(`/history/${id}/replied`);
      showToast('Marked as buyer replied.', 'success');
      await load();
    } catch {
      showToast('Failed to update status.', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search buyer, email, campaign, subject..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
          </div>

          <div className="btn-row">
            <select className="select" style={{ width: 170 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="sent">Sent (Gmail API)</option>
              <option value="demo_simulated">Demo Simulated</option>
              <option value="replied">Replied</option>
              <option value="skipped_duplicate">Skipped Duplicate</option>
              <option value="skipped_suppressed">Skipped Suppressed</option>
              <option value="failed">Failed</option>
            </select>
            <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={14} /> Refresh</button>
            <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/history/export', 'email_history.csv')}>
              <Download size={14} /> Export CSV
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Buyer</th>
                <th>Email Address</th>
                <th>Campaign Name</th>
                <th>Date</th>
                <th>Sending Status</th>
                <th>Email Subject</th>
                <th>Attachment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((h) => (
                <tr key={h._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{h.buyerName}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{h.companyName}</div>
                  </td>
                  <td>{h.email}</td>
                  <td>{h.campaignName}</td>
                  <td style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{new Date(h.sentAt).toLocaleString()}</td>
                  <td><StatusBadge value={h.status} /></td>
                  <td style={{ maxWidth: 220 }}>{h.subject}</td>
                  <td style={{ fontSize: '0.78rem' }}>{h.attachmentName || '—'}</td>
                  <td>
                    <div className="btn-row">
                      <button className="btn btn-secondary btn-sm" onClick={() => setSelected(h)} title="View email">
                        <Eye size={13} />
                      </button>
                      {(h.status === 'sent' || h.status === 'demo_simulated') && (
                        <button className="btn btn-teal btn-sm" onClick={() => markReplied(h._id)} title="Log buyer reply">
                          <MessageSquareReply size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr><td colSpan={8} className="table-empty">No email history records match this filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={Boolean(selected)} title={selected ? selected.subject : ''} onClose={() => setSelected(null)}>
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <strong>To:</strong> {selected.buyerName} &lt;{selected.email}&gt;<br />
              <strong>Campaign:</strong> {selected.campaignName}<br />
              <strong>Attachment:</strong> {selected.attachmentName || 'None'}<br />
              <strong>Status:</strong> <StatusBadge value={selected.status} />
            </div>
            {selected.errorMessage && (
              <div className="mode-banner">{selected.errorMessage}</div>
            )}
            <div className="email-preview">{selected.renderedBody || '(No body stored)'}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}

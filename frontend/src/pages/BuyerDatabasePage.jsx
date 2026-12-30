import React, { useEffect, useState } from 'react';
import { Search, Plus, Download, Eye, Trash2, Edit3, Save } from 'lucide-react';
import api, { downloadWithAuth } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

export default function BuyerDatabasePage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [query, setQuery] = useState({ search: '', validationStatus: 'All', aiCategory: 'All', page: 1 });
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');

  const [detail, setDetail] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [isNew, setIsNew] = useState(false);

  const load = async () => {
    try {
      const params = new URLSearchParams({
        search: query.search,
        validationStatus: query.validationStatus,
        aiCategory: query.aiCategory,
        page: String(query.page),
        limit: '15',
        sortBy,
        sortDir,
      });
      const res = await api.get(`/buyers?${params.toString()}`);
      setData(res.data.data);
    } catch {
      showToast('Failed to load buyers.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, [query.page, query.validationStatus, query.aiCategory, sortBy, sortDir]);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/buyers/${id}`);
      setDetail(res.data.data);
    } catch {
      showToast('Failed to load buyer details.', 'error');
    }
  };

  const openNew = () => {
    setIsNew(true);
    setEditModal({
      buyerName: '',
      companyName: '',
      email: '',
      phone: '',
      website: '',
      country: '',
      city: '',
      businessCategory: 'Importers',
      productInterest: '',
      companyDescription: '',
      dataSource: 'Manual Entry',
    });
  };

  const saveModal = async (e) => {
    e.preventDefault();
    try {
      if (isNew) {
        await api.post('/buyers', editModal);
        showToast('Buyer added to database.', 'success');
      } else {
        await api.put(`/buyers/${editModal._id}`, editModal);
        showToast('Buyer record updated.', 'success');
      }
      setEditModal(null);
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Save failed.', 'error');
    }
  };

  const deleteBuyer = async (id) => {
    if (!window.confirm('Delete this buyer record?')) return;
    try {
      await api.delete(`/buyers/${id}`);
      showToast('Buyer deleted.', 'info');
      await load();
    } catch {
      showToast('Delete failed.', 'error');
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
              placeholder="Search buyer, company, email, country..."
              value={query.search}
              onChange={(e) => setQuery({ ...query, search: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
          </div>

          <div className="btn-row">
            <select
              className="select"
              style={{ width: 150 }}
              value={query.validationStatus}
              onChange={(e) => setQuery({ ...query, validationStatus: e.target.value, page: 1 })}
            >
              <option value="All">All Validation</option>
              <option value="valid_format_mx">Valid Format & MX</option>
              <option value="unknown">Unknown</option>
              <option value="invalid">Invalid</option>
              <option value="pending">Pending</option>
            </select>
            <select
              className="select"
              style={{ width: 150 }}
              value={query.aiCategory}
              onChange={(e) => setQuery({ ...query, aiCategory: e.target.value, page: 1 })}
            >
              <option value="All">All AI Categories</option>
              {['Importers', 'Wholesalers', 'Distributors', 'Retailers', 'Business buyers', 'Individual buyers', 'Other', 'Unclassified'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button className="btn btn-secondary btn-sm" onClick={load}>Filter</button>
            <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/buyers/export?format=csv', 'buyers.csv')}>
              <Download size={14} /> CSV
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/buyers/export?format=xlsx', 'buyers.xlsx')}>
              <Download size={14} /> Excel
            </button>
            <button className="btn btn-primary btn-sm" onClick={openNew}>
              <Plus size={14} /> Add Buyer
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={() => toggleSort('companyName')}>Company / Buyer</th>
                <th className="sortable" onClick={() => toggleSort('email')}>Email</th>
                <th className="sortable" onClick={() => toggleSort('country')}>Country</th>
                <th>Category</th>
                <th>Validation</th>
                <th>AI Class</th>
                <th>Source</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data.items || []).map((b) => (
                <tr key={b._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{b.companyName}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{b.buyerName}</div>
                  </td>
                  <td>
                    <div>{b.email}</div>
                    {b.optedOut && <span className="badge badge-red">Opted Out</span>}
                  </td>
                  <td>{b.country || '—'}</td>
                  <td>{b.businessCategory}</td>
                  <td><StatusBadge value={b.validationStatus} /></td>
                  <td><StatusBadge value={b.aiCategory} /></td>
                  <td style={{ fontSize: '0.76rem' }}>{b.dataSource}</td>
                  <td>
                    <div className="btn-row">
                      <button className="btn btn-secondary btn-sm" onClick={() => openDetail(b._id)}><Eye size={13} /></button>
                      <button className="btn btn-secondary btn-sm" onClick={() => { setIsNew(false); setEditModal({ ...b }); }}><Edit3 size={13} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteBuyer(b._id)}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {data.items?.length === 0 && (
                <tr><td colSpan={8} className="table-empty">No matching buyer records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>Showing {data.items?.length || 0} of {data.total || 0} buyers</span>
          <div className="btn-row">
            <button
              className="btn btn-secondary btn-sm"
              disabled={query.page <= 1}
              onClick={() => setQuery({ ...query, page: query.page - 1 })}
            >
              Prev
            </button>
            <span>Page {data.page || 1} / {data.totalPages || 1}</span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={query.page >= (data.totalPages || 1)}
              onClick={() => setQuery({ ...query, page: query.page + 1 })}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={Boolean(editModal)}
        title={isNew ? 'Add International Buyer' : 'Edit Buyer Record'}
        onClose={() => setEditModal(null)}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setEditModal(null)}>Cancel</button>
            <button className="btn btn-primary" form="buyer-edit-form" type="submit"><Save size={15} /> Save</button>
          </>
        }
      >
        {editModal && (
          <form id="buyer-edit-form" onSubmit={saveModal} className="form-grid">
            {[
              ['buyerName', 'Buyer Name *', true],
              ['companyName', 'Company Name *', true],
              ['email', 'Email Address *', true],
              ['phone', 'Phone Number', false],
              ['website', 'Website', false],
              ['country', 'Country', false],
              ['city', 'City', false],
              ['businessCategory', 'Business Category', false],
              ['productInterest', 'Product Interest', false],
              ['dataSource', 'Data Source', false],
            ].map(([k, label, req]) => (
              <div className="form-field" key={k}>
                <label>{label}</label>
                <input
                  className="input"
                  required={req}
                  value={editModal[k] || ''}
                  onChange={(e) => setEditModal({ ...editModal, [k]: e.target.value })}
                />
              </div>
            ))}
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <label>Company Description</label>
              <textarea
                className="textarea"
                style={{ minHeight: 72 }}
                value={editModal.companyDescription || ''}
                onChange={(e) => setEditModal({ ...editModal, companyDescription: e.target.value })}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Buyer Profile Detail Modal */}
      <Modal open={Boolean(detail)} title={detail ? detail.buyer.companyName : ''} wide onClose={() => setDetail(null)}>
        {detail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: '0.86rem' }}>
            <div className="grid-2">
              <div>
                <strong>Contact:</strong> {detail.buyer.buyerName}<br />
                <strong>Email:</strong> {detail.buyer.email}<br />
                <strong>Phone:</strong> {detail.buyer.phone || '—'}<br />
                <strong>Website:</strong> {detail.buyer.website || '—'}
              </div>
              <div>
                <strong>Location:</strong> {detail.buyer.city} {detail.buyer.country}<br />
                <strong>Category:</strong> {detail.buyer.businessCategory}<br />
                <strong>Product Interest:</strong> {detail.buyer.productInterest || '—'}<br />
                <strong>Data Source:</strong> {detail.buyer.dataSource}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <StatusBadge value={detail.buyer.validationStatus} />
              <StatusBadge value={detail.buyer.aiCategory} />
              {detail.suppressed && <span className="badge badge-red">Suppressed</span>}
            </div>
            {detail.classification && (
              <div style={{ padding: 12, background: '#f8fbff', borderRadius: 8, border: '1px solid var(--border)' }}>
                <strong>AI Analysis ({detail.classification.confidenceScore}% confidence):</strong>{' '}
                {detail.classification.reasoning}
              </div>
            )}
            <div>
              <strong>Email History ({detail.history.length})</strong>
              <div className="table-wrap" style={{ marginTop: 6 }}>
                <table>
                  <thead>
                    <tr><th>Campaign</th><th>Date</th><th>Subject</th><th>Attachment</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {detail.history.map((h) => (
                      <tr key={h._id}>
                        <td>{h.campaignName}</td>
                        <td>{new Date(h.sentAt).toLocaleString()}</td>
                        <td>{h.subject}</td>
                        <td>{h.attachmentName || '—'}</td>
                        <td><StatusBadge value={h.status} /></td>
                      </tr>
                    ))}
                    {detail.history.length === 0 && (
                      <tr><td colSpan={5} className="table-empty">No emails sent to this buyer yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

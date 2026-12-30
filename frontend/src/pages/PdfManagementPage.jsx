import React, { useEffect, useRef, useState } from 'react';
import { FileText, Upload, Eye, Download, Star, Trash2, RefreshCw } from 'lucide-react';
import api, { getPdfStreamUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PdfManagementPage() {
  const { showToast } = useToast();
  const [pdfs, setPdfs] = useState([]);
  const [previewPdf, setPreviewPdf] = useState(null);
  const [replaceTarget, setReplaceTarget] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    companyInfo: '',
    productHighlights: '',
    isDefault: true,
    file: null,
  });
  const replaceFileRef = useRef(null);

  const load = async () => {
    try {
      const res = await api.get('/pdfs');
      setPdfs(res.data.data || []);
    } catch {
      showToast('Failed to load PDFs.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.file) {
      showToast('Please select a PDF file.', 'warning');
      return;
    }
    const fd = new FormData();
    fd.append('file', form.file);
    fd.append('title', form.title || form.file.name.replace(/\.pdf$/i, ''));
    fd.append('description', form.description);
    fd.append('companyInfo', form.companyInfo);
    fd.append('productHighlights', form.productHighlights);
    fd.append('isDefault', String(form.isDefault));
    setUploading(true);
    try {
      await api.post('/pdfs', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast('Product presentation PDF uploaded securely.', 'success');
      setForm({ title: '', description: '', companyInfo: '', productHighlights: '', isDefault: false, file: null });
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'PDF upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const setDefault = async (id) => {
    try {
      await api.put(`/pdfs/${id}/default`);
      showToast('Default campaign PDF updated.', 'success');
      await load();
    } catch {
      showToast('Failed to update default PDF.', 'error');
    }
  };

  const handleReplace = async (file) => {
    if (!replaceTarget || !file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      await api.put(`/pdfs/${replaceTarget._id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast('PDF file replaced successfully.', 'success');
      setReplaceTarget(null);
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Replacement failed.', 'error');
    }
  };

  const deletePdf = async (id) => {
    if (!window.confirm('Delete this product presentation PDF?')) return;
    try {
      await api.delete(`/pdfs/${id}`);
      showToast('PDF deleted.', 'info');
      await load();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Upload Product Presentation PDF</h3>
            <p className="card-subtitle">Securely store your company brochure, catalogue, and product benefits for campaign attachment</p>
          </div>
        </div>

        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid">
            <div className="form-field">
              <label>Presentation Title *</label>
              <input
                className="input"
                required
                placeholder="e.g. Organic Export Catalogue 2026"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Product Highlights</label>
              <input
                className="input"
                placeholder="e.g. Organic Spices, Essential Oils, MOQs"
                value={form.productHighlights}
                onChange={(e) => setForm({ ...form, productHighlights: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>PDF File (max 15 MB) *</label>
              <input
                className="input"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Description</label>
              <input
                className="input"
                placeholder="Overview of catalogue contents..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Company Information</label>
              <input
                className="input"
                placeholder="Certifications, export hubs, contact details..."
                value={form.companyInfo}
                onChange={(e) => setForm({ ...form, companyInfo: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              />
              Set as default PDF attachment for new campaigns
            </label>
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              <Upload size={15} /> {uploading ? 'Uploading...' : 'Upload Product PDF'}
            </button>
          </div>
        </form>
      </div>

      <input
        ref={replaceFileRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: 'none' }}
        onChange={(e) => handleReplace(e.target.files?.[0])}
      />

      <div className="pdf-grid">
        {pdfs.map((p) => (
          <div key={p._id} className={`pdf-card ${p.isDefault ? 'default' : ''}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div className="kpi-icon" style={{ background: 'var(--bg-blue-soft)', color: 'var(--primary)' }}>
                  <FileText size={20} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{p.title}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{p.originalFilename}</div>
                </div>
              </div>
              {p.isDefault && <span className="badge badge-teal"><Star size={11} /> Default</span>}
            </div>

            {p.description && (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {p.description}
              </div>
            )}
            {p.productHighlights && (
              <div style={{ fontSize: '0.76rem', color: 'var(--primary)' }}>
                <strong>Highlights:</strong> {p.productHighlights}
              </div>
            )}

            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', gap: 12, marginTop: 'auto' }}>
              <span>{formatBytes(p.sizeBytes)}</span>
              <span>{p.pageCount || 1} page(s)</span>
              <span>{new Date(p.createdAt).toLocaleDateString()}</span>
            </div>

            <div className="btn-row" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setPreviewPdf(p)}>
                <Eye size={13} /> Preview
              </button>
              <a className="btn btn-secondary btn-sm" href={getPdfStreamUrl(p._id, true)}>
                <Download size={13} /> Download
              </a>
              {!p.isDefault && (
                <button className="btn btn-secondary btn-sm" onClick={() => setDefault(p._id)}>
                  <Star size={13} /> Default
                </button>
              )}
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setReplaceTarget(p);
                  replaceFileRef.current?.click();
                }}
              >
                <RefreshCw size={13} /> Replace
              </button>
              <button className="btn btn-danger btn-sm" onClick={() => deletePdf(p._id)}>
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(previewPdf)}
        title={previewPdf ? `PDF Preview — ${previewPdf.title}` : ''}
        wide
        onClose={() => setPreviewPdf(null)}
        footer={
          previewPdf && (
            <>
              <a className="btn btn-secondary" href={getPdfStreamUrl(previewPdf._id, true)}>
                <Download size={15} /> Download PDF
              </a>
              <button className="btn btn-primary" onClick={() => setPreviewPdf(null)}>Close</button>
            </>
          )
        }
      >
        {previewPdf && (
          <iframe
            title={previewPdf.title}
            src={getPdfStreamUrl(previewPdf._id)}
            style={{ width: '100%', height: '65vh', border: '1px solid var(--border)', borderRadius: 8 }}
          />
        )}
      </Modal>
    </div>
  );
}

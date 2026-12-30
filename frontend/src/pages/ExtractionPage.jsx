import React, { useRef, useState } from 'react';
import { UploadCloud, Download, Trash2, Edit3, Save, Database, Check } from 'lucide-react';
import api, { downloadWithAuth } from '../services/api';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';

export default function ExtractionPage() {
  const { showToast } = useToast();
  const fileRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [filename, setFilename] = useState('');
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [editIdx, setEditIdx] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const [committing, setCommitting] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    form.append('autoImport', 'false');
    setUploading(true);
    setSummary(null);
    try {
      const res = await api.post('/extraction/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFilename(res.data.data.filename);
      setRecords(res.data.data.records || []);
      showToast(`Parsed ${res.data.data.parsedCount} structured records from ${file.name}.`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to parse file.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const commitToDatabase = async () => {
    if (!records.length) return;
    setCommitting(true);
    try {
      const res = await api.post('/extraction/commit', { records, skipDuplicates: true });
      setSummary(res.data.data);
      showToast(
        `Imported ${res.data.data.insertedCount} buyers. ${res.data.data.duplicateCount} duplicate(s) & ${res.data.data.suppressedCount} suppressed skipped.`,
        'success'
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Import failed.', 'error');
    } finally {
      setCommitting(false);
    }
  };

  const openEdit = (idx) => {
    setEditIdx(idx);
    setEditRow({ ...records[idx] });
  };

  const saveEdit = () => {
    const updated = [...records];
    updated[editIdx] = { ...editRow };
    setRecords(updated);
    setEditIdx(null);
    setEditRow(null);
  };

  const deleteRow = (idx) => {
    setRecords((prev) => prev.filter((_, i) => i !== idx));
  };

  const downloadExtractedCsv = () => {
    if (!records.length) return;
    const cols = [
      'buyerName',
      'companyName',
      'email',
      'phone',
      'website',
      'country',
      'city',
      'businessCategory',
      'productInterest',
      'dataSource',
    ];
    const header = cols.join(',');
    const lines = records.map((r) =>
      cols.map((c) => `"${String(r[c] || '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([[header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `extracted_${filename || 'buyers'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Upload CSV or Excel Buyer Lead File</h3>
            <p className="card-subtitle">Automatically maps buyer name, company, email, phone, website, country, city, category & product interest</p>
          </div>
          <div className="btn-row">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => downloadWithAuth('/extraction/template?format=csv', 'buyer_import_template.csv')}
            >
              <Download size={14} /> Sample CSV
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => downloadWithAuth('/extraction/template?format=xlsx', 'buyer_import_template.xlsx')}
            >
              <Download size={14} /> Sample Excel
            </button>
          </div>
        </div>

        <div
          className={`dropzone ${dragging ? 'active' : ''}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <UploadCloud size={34} color="var(--teal)" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
            {uploading ? 'Extracting structured data...' : 'Drop CSV or Excel file here, or click to browse'}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Supports .csv, .xlsx, .xls up to 10 MB · Duplicate & opt-out emails are checked on import
          </div>
        </div>
      </div>

      {summary && (
        <div className="card" style={{ borderColor: '#99f6e4', background: '#f0fdfa' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, color: '#115e59', marginBottom: 8 }}>
            <Check size={18} /> Import Complete
          </div>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: '0.86rem' }}>
            <span><strong>{summary.insertedCount}</strong> inserted into Buyer Database</span>
            <span><strong>{summary.duplicateCount}</strong> duplicate(s) skipped & logged</span>
            <span><strong>{summary.suppressedCount}</strong> suppressed/opted-out skipped</span>
            <span><strong>{summary.missingEmailCount}</strong> missing email skipped</span>
          </div>
        </div>
      )}

      {records.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Extracted Records ({records.length})</h3>
              <p className="card-subtitle">Source file: {filename} — edit or remove rows before saving</p>
            </div>
            <div className="btn-row">
              <button className="btn btn-secondary btn-sm" onClick={downloadExtractedCsv}>
                <Download size={14} /> Download CSV
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => downloadWithAuth('/buyers/export?format=xlsx', 'buyers_database.xlsx')}
              >
                <Download size={14} /> Export DB Excel
              </button>
              <button className="btn btn-teal" disabled={committing} onClick={commitToDatabase}>
                <Database size={16} /> {committing ? 'Importing...' : 'Save to Buyer Database'}
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Buyer Name</th>
                  <th>Company</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Country / City</th>
                  <th>Category</th>
                  <th>Product Interest</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>{r.buyerName}</td>
                    <td>{r.companyName}</td>
                    <td>{r.email || <span className="badge badge-red">Missing</span>}</td>
                    <td>{r.phone || '—'}</td>
                    <td>
                      {r.city ? `${r.city}, ` : ''}
                      {r.country || '—'}
                    </td>
                    <td>{r.businessCategory}</td>
                    <td>{r.productInterest || '—'}</td>
                    <td>
                      <div className="btn-row">
                        <button className="btn btn-secondary btn-sm" onClick={() => openEdit(i)}>
                          <Edit3 size={13} />
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => deleteRow(i)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={editRow !== null}
        title="Edit Extracted Record"
        onClose={() => setEditRow(null)}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setEditRow(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={saveEdit}><Save size={15} /> Save Changes</button>
          </>
        }
      >
        {editRow && (
          <div className="form-grid">
            {[
              ['buyerName', 'Buyer Name'],
              ['companyName', 'Company Name'],
              ['email', 'Email Address'],
              ['phone', 'Phone Number'],
              ['website', 'Website'],
              ['country', 'Country'],
              ['city', 'City'],
              ['businessCategory', 'Business Category'],
              ['productInterest', 'Product Interest'],
              ['dataSource', 'Data Source'],
            ].map(([key, label]) => (
              <div key={key} className="form-field">
                <label>{label}</label>
                <input
                  className="input"
                  value={editRow[key] || ''}
                  onChange={(e) => setEditRow({ ...editRow, [key]: e.target.value })}
                />
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

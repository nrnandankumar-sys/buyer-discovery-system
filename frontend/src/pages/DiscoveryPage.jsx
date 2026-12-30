import React, { useEffect, useState } from 'react';
import { Search, PlusCircle, Globe, CheckCircle2, ExternalLink } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import ModeBanner from '../components/ModeBanner';

const CATEGORIES = [
  'All',
  'Importers',
  'Exporters',
  'Wholesalers',
  'Retailers',
  'Distributors',
  'Wellness stores',
  'Showrooms',
  'Business organizations',
];

const SOURCES = [
  'Google Search',
  'Facebook',
  'LinkedIn',
  'Business directories',
  'Company websites',
  'Authorized business-data APIs',
];

export default function DiscoveryPage() {
  const { showToast } = useToast();
  const [filters, setFilters] = useState({
    category: 'All',
    country: '',
    city: '',
    product: '',
    companyName: '',
    source: '',
  });
  const [results, setResults] = useState([]);
  const [meta, setMeta] = useState({ mode: 'demo', note: '' });
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const runSearch = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/discovery/search', filters);
      setResults(res.data.data.results || []);
      setMeta({ mode: res.data.data.mode, note: res.data.data.note });
      setSelected(new Set());
    } catch (err) {
      showToast(err.response?.data?.message || 'Discovery search failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch();
  }, []);

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    const selectable = results.filter((r) => !r.alreadyInDatabase && r.email);
    if (selected.size === selectable.length) setSelected(new Set());
    else setSelected(new Set(selectable.map((r) => r.tempId)));
  };

  const saveSelected = async () => {
    const chosen = results.filter((r) => selected.has(r.tempId));
    if (!chosen.length) {
      showToast('Select at least one buyer with an email address.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/discovery/save', { buyers: chosen });
      const { savedCount, duplicateCount, skippedCount } = res.data.data;
      showToast(
        `Saved ${savedCount} buyer(s). ${duplicateCount} duplicate(s) blocked, ${skippedCount} skipped.`,
        savedCount > 0 ? 'success' : 'warning'
      );
      await runSearch();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save buyers.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModeBanner
        variant={meta.mode === 'live_api' ? 'teal' : 'warning'}
        title={meta.mode === 'live_api' ? 'Authorized API Connected:' : 'Demo Discovery Mode:'}
      >
        {meta.note || 'Uses official APIs, permitted directories, and user-provided lead files only. No unauthorized scraping is performed.'}
      </ModeBanner>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Search International Buyers</h3>
            <p className="card-subtitle">Filter by buyer category, market location, product interest, or company name</p>
          </div>
        </div>

        <form onSubmit={runSearch} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid">
            <div className="form-field">
              <label>Business Category</label>
              <select
                className="select"
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Country</label>
              <input
                className="input"
                placeholder="e.g. Germany, UAE, Japan"
                value={filters.country}
                onChange={(e) => setFilters({ ...filters, country: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>City</label>
              <input
                className="input"
                placeholder="e.g. Munich, Dubai"
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Product Keyword</label>
              <input
                className="input"
                placeholder="e.g. Essential Oils, Spices"
                value={filters.product}
                onChange={(e) => setFilters({ ...filters, product: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Company Name</label>
              <input
                className="input"
                placeholder="e.g. Alpine Wellness"
                value={filters.companyName}
                onChange={(e) => setFilters({ ...filters, companyName: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Research Sources:</span>
              {SOURCES.map((s) => (
                <span key={s} className="badge badge-blue">
                  <Globe size={11} /> {s}
                </span>
              ))}
            </div>

            <div className="btn-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setFilters({ category: 'All', country: '', city: '', product: '', companyName: '', source: '' })}
              >
                Reset
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <Search size={16} /> {loading ? 'Searching...' : 'Discover Buyers'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Discovery Results ({results.length})</h3>
            <p className="card-subtitle">Select prospects to import into your Buyer Database (duplicates are blocked automatically)</p>
          </div>
          <button
            className="btn btn-teal"
            disabled={saving || selected.size === 0}
            onClick={saveSelected}
          >
            <PlusCircle size={16} /> {saving ? 'Saving...' : `Save Selected (${selected.size})`}
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 38 }}>
                  <input type="checkbox" onChange={toggleAll} />
                </th>
                <th>Buyer / Company</th>
                <th>Email & Phone</th>
                <th>Location</th>
                <th>Category</th>
                <th>Product Interest</th>
                <th>Source</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.tempId}>
                  <td>
                    <input
                      type="checkbox"
                      disabled={r.alreadyInDatabase || !r.email}
                      checked={selected.has(r.tempId)}
                      onChange={() => toggleSelect(r.tempId)}
                    />
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.companyName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{r.buyerName}</div>
                    {r.website && (
                      <a
                        href={r.website}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: '0.73rem', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                      >
                        {r.website.replace(/^https?:\/\//, '')} <ExternalLink size={11} />
                      </a>
                    )}
                  </td>
                  <td>
                    <div>{r.email || <em style={{ color: 'var(--text-muted)' }}>No email listed</em>}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.phone}</div>
                  </td>
                  <td>
                    {r.city ? `${r.city}, ` : ''}
                    {r.country}
                  </td>
                  <td>
                    <span className="badge badge-blue">{r.businessCategory}</span>
                  </td>
                  <td style={{ maxWidth: 210, fontSize: '0.8rem' }}>{r.productInterest || '—'}</td>
                  <td style={{ fontSize: '0.78rem' }}>{r.dataSource}</td>
                  <td>
                    {r.alreadyInDatabase ? (
                      <span className="badge badge-green">
                        <CheckCircle2 size={12} /> In Database
                      </span>
                    ) : !r.email ? (
                      <span className="badge badge-amber">Manual Email Needed</span>
                    ) : (
                      <span className="badge badge-teal">Ready to Save</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && results.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No buyers matched your filter criteria. Try broadening your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

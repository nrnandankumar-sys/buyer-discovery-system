import React, { useEffect, useState } from 'react';
import { Sparkles, Play, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import ModeBanner from '../components/ModeBanner';

export default function ClassificationPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({
    geminiConfigured: false,
    mode: 'demo',
    allowedCategories: [
      'Business buyers',
      'Individual buyers',
      'Importers',
      'Wholesalers',
      'Retailers',
      'Distributors',
      'Other',
    ],
    items: [],
    distribution: {},
  });
  const [filterCat, setFilterCat] = useState('All');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/classification');
      setData(res.data.data);
    } catch {
      showToast('Failed to load AI classifications.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runBatch = async () => {
    setBusy(true);
    try {
      const res = await api.post('/classification/batch', {});
      showToast(
        `Classified ${res.data.data.total} buyers (${res.data.data.liveCount} via Gemini API, ${res.data.data.demoCount} via Demo AI).`,
        'success'
      );
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Classification failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const runOne = async (buyerId) => {
    try {
      const res = await api.post('/classification/single', { buyerId });
      showToast(`Classified as ${res.data.data.record.category}.`, 'success');
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to classify buyer.', 'error');
    }
  };

  const handleOverride = async (buyerId, category) => {
    try {
      await api.put('/classification/override', {
        buyerId,
        category,
        reasoning: 'Manually corrected in AI Classification dashboard.',
      });
      showToast(`Category manually updated to ${category}.`, 'success');
      await load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Override failed.', 'error');
    }
  };

  const filtered = (data.items || []).filter((i) =>
    filterCat === 'All' ? true : i.category === filterCat
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ModeBanner
        variant={data.geminiConfigured ? 'teal' : 'warning'}
        title={data.geminiConfigured ? 'Google Gemini API Active (Backend-Only):' : 'Demo AI Classification Mode:'}
      >
        {data.geminiConfigured
          ? 'Buyer profiles are analyzed on the backend using Google Gemini API. API keys are never exposed to the frontend.'
          : 'GEMINI_API_KEY is not configured in backend/.env. Using transparent heuristic fallback scoring until a real Gemini key is added.'}
      </ModeBanner>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              AI Classified Contacts ({data.totalClassified || 0} / {data.totalBuyers || 0})
            </h3>
            <p className="card-subtitle">Analyze company descriptions, product relevance, confidence score & apply manual overrides</p>
          </div>
          <div className="btn-row">
            <button className="btn btn-secondary btn-sm" onClick={load}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="btn btn-teal" onClick={runBatch} disabled={busy}>
              <Play size={15} /> {busy ? 'Classifying...' : 'Run AI Classification (All)'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <button
            className={`btn btn-sm ${filterCat === 'All' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilterCat('All')}
          >
            All ({data.items?.length || 0})
          </button>
          {Object.entries(data.distribution || {}).map(([cat, count]) => (
            <button
              key={cat}
              className={`btn btn-sm ${filterCat === cat ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilterCat(cat)}
            >
              {cat} ({count})
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Buyer / Company</th>
                <th>AI Category</th>
                <th>Product Relevance</th>
                <th>Confidence</th>
                <th>Reasoning / Model</th>
                <th>Manual Override</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.buyerId}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{item.companyName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {item.buyerName} · {item.country}
                    </div>
                  </td>
                  <td>
                    <StatusBadge value={item.category} />
                    {item.isManualOverride && (
                      <div style={{ fontSize: '0.68rem', color: 'var(--primary)', marginTop: 3 }}>
                        Manual Override
                      </div>
                    )}
                  </td>
                  <td>
                    <StatusBadge value={item.productRelevance} fallback={item.productRelevance} />
                  </td>
                  <td>
                    <div className="confidence-wrap">
                      <div className="confidence-bar">
                        <div className="confidence-fill" style={{ width: `${item.confidenceScore || 0}%` }} />
                      </div>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{item.confidenceScore || 0}%</span>
                    </div>
                  </td>
                  <td style={{ maxWidth: 280, fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    <div>{item.reasoning}</div>
                    {item.modelUsed && (
                      <div style={{ color: 'var(--text-muted)', marginTop: 3 }}>Model: {item.modelUsed}</div>
                    )}
                  </td>
                  <td>
                    <select
                      className="select"
                      style={{ minWidth: 145, padding: '6px 8px', fontSize: '0.8rem' }}
                      value={item.category === 'Unclassified' ? '' : item.category}
                      onChange={(e) => e.target.value && handleOverride(item.buyerId, e.target.value)}
                    >
                      <option value="">Select override...</option>
                      {data.allowedCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => runOne(item.buyerId)}>
                      <Sparkles size={13} /> Classify
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">No buyers found for this category.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

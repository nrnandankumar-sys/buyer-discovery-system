import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Globe,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Send,
  MessageSquareReply,
  CopyCheck,
  FileSpreadsheet,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';
import StatusBadge from '../components/StatusBadge';
import ModeBanner from '../components/ModeBanner';

const COLORS = ['#2563eb', '#0d9488', '#3b82f6', '#14b8a6', '#f59e0b', '#6366f1', '#ef4444', '#64748b'];

const PIPELINE = [
  { key: 'DISCOVER', sub: 'Find buyers', icon: Globe, to: '/discovery' },
  { key: 'EXTRACT', sub: 'CSV / Excel', icon: FileSpreadsheet, to: '/extraction', teal: true },
  { key: 'VALIDATE', sub: 'Syntax & MX', icon: ShieldCheck, to: '/validation' },
  { key: 'CLASSIFY', sub: 'Gemini AI', icon: Sparkles, to: '/classification', teal: true },
  { key: 'SEND', sub: 'Gmail + PDF', icon: Send, to: '/campaigns' },
  { key: 'TRACK', sub: 'History & KPIs', icon: MessageSquareReply, to: '/history', teal: true },
];

export default function OverviewPage() {
  const { health } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/analytics/dashboard');
      setData(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const k = data?.kpis || {};
  const c = data?.charts || {};

  const showDemoBanner =
    health &&
    (health.database?.mode !== 'mongodb' ||
      !health.integrations?.geminiConfigured ||
      !health.integrations?.gmailOAuthConfigured);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {showDemoBanner && (
        <ModeBanner variant="warning" title="Demo Mode Active for Unconfigured Services:">
          {health.database?.mode !== 'mongodb' && 'Persistent JSON Demo Storage (MongoDB unavailable) · '}
          {!health.integrations?.geminiConfigured && 'Heuristic Demo AI (set GEMINI_API_KEY) · '}
          {!health.integrations?.gmailOAuthConfigured && 'Simulated Gmail Sends (set Google OAuth keys) · '}
          Configure live credentials in <code>backend/.env</code> and view status in{' '}
          <Link to="/settings" style={{ textDecoration: 'underline', fontWeight: 600 }}>
            Settings
          </Link>
          .
        </ModeBanner>
      )}

      {/* Workflow Pipeline Bar */}
      <div className="pipeline-bar">
        {PIPELINE.map((step, idx) => {
          const Icon = step.icon;
          return (
            <React.Fragment key={step.key}>
              <Link to={step.to} className={`pipeline-step ${step.teal ? 'teal' : ''}`}>
                <div className="pipeline-icon">
                  <Icon size={17} />
                </div>
                <div>
                  <div className="pipeline-step-label">{step.key}</div>
                  <div className="pipeline-step-sub">{step.sub}</div>
                </div>
              </Link>
              {idx < PIPELINE.length - 1 && <ArrowRight size={16} className="pipeline-arrow" />}
            </React.Fragment>
          );
        })}
      </div>

      {/* 8 KPI Cards */}
      <div className="kpi-grid">
        <KpiCard label="Total Buyers" value={k.totalBuyers} subtitle={`${k.pdfCount || 0} product PDFs stored`} icon={Users} tone="blue" />
        <KpiCard label="Total Countries" value={k.totalCountries} subtitle="Active export markets" icon={Globe} tone="teal" />
        <KpiCard
          label="Validated Emails"
          value={k.validatedEmails}
          subtitle={`${k.unknownEmails || 0} unknown / demo`}
          icon={ShieldCheck}
          tone="green"
        />
        <KpiCard label="Invalid Emails" value={k.invalidEmails} subtitle="Blocked from sending" icon={ShieldAlert} tone="red" />
        <KpiCard label="AI Classified Buyers" value={k.aiClassifiedBuyers} subtitle="Gemini / Demo AI labeled" icon={Sparkles} tone="teal" />
        <KpiCard
          label="Emails Sent"
          value={k.emailsSent}
          subtitle={`${k.emailsSentLive || 0} live · ${k.emailsSentDemo || 0} simulated`}
          icon={Send}
          tone="blue"
        />
        <KpiCard label="Email Responses" value={k.emailResponses} subtitle="Logged buyer replies" icon={MessageSquareReply} tone="green" />
        <KpiCard
          label="Duplicate Records"
          value={k.duplicateRecords}
          subtitle={`${k.suppressionCount || 0} suppressed emails`}
          icon={CopyCheck}
          tone="amber"
        />
      </div>

      {/* Charts */}
      <div className="charts-grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Buyers by Country</h3>
              <p className="card-subtitle">Geographic reach of international buyer database</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.buyersByCountry || []} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis dataKey="name" angle={-22} textAnchor="end" interval={0} fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} name="Buyers" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">AI Classification Distribution</h3>
              <p className="card-subtitle">Segments predicted by Gemini AI / Demo classifier</p>
            </div>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={c.aiClassificationDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="48%"
                  innerRadius={56}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {(c.aiClassificationDistribution || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="charts-grid-3">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Email Validation Status</h3>
              <p className="card-subtitle">Syntax & MX checks only</p>
            </div>
          </div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={c.emailValidationStatus || []} dataKey="value" nameKey="name" cx="50%" cy="46%" outerRadius={72}>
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
          <div className="card-header">
            <div>
              <h3 className="card-title">Buyers by Business Category</h3>
              <p className="card-subtitle">Primary buyer types</p>
            </div>
          </div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.buyersByCategory || []} layout="vertical" margin={{ left: 16, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis type="number" allowDecimals={false} fontSize={11} />
                <YAxis type="category" dataKey="name" width={92} fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="#0d9488" radius={[0, 6, 6, 0]} name="Buyers" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Campaign Performance</h3>
              <p className="card-subtitle">Sent vs responses vs skipped</p>
            </div>
          </div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.campaignPerformance || []} margin={{ left: -12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis dataKey="name" fontSize={10} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="sent" fill="#2563eb" name="Sent" radius={[4, 4, 0, 0]} />
                <Bar dataKey="responses" fill="#0d9488" name="Responses" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" fill="#f59e0b" name="Skipped" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Buyers Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Buyer Leads</h3>
            <p className="card-subtitle">Latest records added to your export pipeline</p>
          </div>
          <Link to="/buyers" className="btn btn-secondary btn-sm">
            View Full Database <ArrowRight size={14} />
          </Link>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Buyer</th>
                <th>Company</th>
                <th>Email</th>
                <th>Country</th>
                <th>Category</th>
                <th>Validation</th>
                <th>AI Segment</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentBuyers || []).map((b) => (
                <tr key={b._id}>
                  <td style={{ fontWeight: 600 }}>{b.buyerName}</td>
                  <td>{b.companyName}</td>
                  <td>{b.email}</td>
                  <td>{b.country || '—'}</td>
                  <td>{b.businessCategory}</td>
                  <td>
                    <StatusBadge value={b.validationStatus} />
                  </td>
                  <td>
                    <StatusBadge value={b.aiCategory} />
                  </td>
                </tr>
              ))}
              {!loading && (!data?.recentBuyers || data.recentBuyers.length === 0) && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No buyers yet. Start with Buyer Discovery or Data Extraction.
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

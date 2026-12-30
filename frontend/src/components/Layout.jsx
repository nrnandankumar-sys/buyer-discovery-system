import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Globe,
  FileSpreadsheet,
  ShieldCheck,
  Sparkles,
  Mail,
  FileText,
  Database,
  History,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Ship,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'Dashboard',
    items: [{ to: '/', label: 'Overview', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Automation Pipeline',
    items: [
      { to: '/discovery', label: 'Buyer Discovery', icon: Globe },
      { to: '/extraction', label: 'Data Extraction', icon: FileSpreadsheet },
      { to: '/validation', label: 'Email Validation', icon: ShieldCheck },
      { to: '/classification', label: 'AI Classification', icon: Sparkles },
      { to: '/campaigns', label: 'Gmail Campaigns', icon: Mail },
      { to: '/pdfs', label: 'Product PDF Management', icon: FileText },
    ],
  },
  {
    label: 'Records & Insights',
    items: [
      { to: '/buyers', label: 'Buyer Database', icon: Database },
      { to: '/history', label: 'Email History', icon: History },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const PAGE_TITLES = {
  '/': { title: 'Executive Overview', sub: 'DISCOVER → EXTRACT → VALIDATE → CLASSIFY → SEND → TRACK' },
  '/discovery': { title: 'Buyer Discovery', sub: 'Find international buyers via authorized sources & demo directory' },
  '/extraction': { title: 'Data Extraction', sub: 'Upload CSV or Excel lead files, edit, deduplicate & export' },
  '/validation': { title: 'Email Validation', sub: 'Syntax, domain, MX record & duplicate verification checks' },
  '/classification': { title: 'AI Classification', sub: 'Classify international contacts using Google Gemini AI' },
  '/campaigns': { title: 'Gmail Campaigns', sub: 'Personalized outreach with PDF attachments & user confirmation' },
  '/pdfs': { title: 'Product PDF Management', sub: 'Upload, preview, replace & attach product presentations' },
  '/buyers': { title: 'Buyer Database', sub: 'Searchable international buyer CRM with full audit profile' },
  '/history': { title: 'Email History', sub: 'Complete sending log with status, subject & attachment tracking' },
  '/analytics': { title: 'Analytics & Reports', sub: 'Interactive visual charts, duplicate review & CSV exports' },
  '/settings': { title: 'Settings & Integrations', sub: 'MongoDB, Gemini AI, Gmail OAuth & suppression list controls' },
};

export default function Layout({ children }) {
  const { user, logout, health } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = PAGE_TITLES[location.pathname] || PAGE_TITLES['/'];

  const dbLive = health?.database?.mode === 'mongodb';
  const geminiLive = Boolean(health?.integrations?.geminiConfigured);
  const gmailLive = Boolean(health?.integrations?.gmailOAuthConfigured);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Ship size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="brand-title">TradePulse AI</div>
            <div className="brand-sub">Export Buyer Automation</div>
          </div>
          <button
            className="mobile-menu-btn"
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontWeight: 700, color: '#dbe8f8' }}>Workflow Engine</div>
          <div className="pipeline-mini">
            <span>DISCOVER</span>
            <span>EXTRACT</span>
            <span>VALIDATE</span>
            <span>CLASSIFY</span>
            <span>SEND</span>
            <span>TRACK</span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(11,28,53,0.45)',
            zIndex: 35,
          }}
        />
      )}

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <div className="page-title-block">
              <h1>{meta.title}</h1>
              <p>{meta.sub}</p>
            </div>
          </div>

          <div className="topbar-right">
            <div className="status-pills">
              <span className={`pill ${dbLive ? 'pill-live' : 'pill-demo'}`} title="Database connection mode">
                <span className="pill-dot" />
                {dbLive ? 'MongoDB' : 'Demo DB'}
              </span>
              <span className={`pill ${geminiLive ? 'pill-live' : 'pill-demo'}`} title="Gemini AI API mode">
                <span className="pill-dot" />
                {geminiLive ? 'Gemini Live' : 'Demo AI'}
              </span>
              <span className={`pill ${gmailLive ? 'pill-live' : 'pill-demo'}`} title="Gmail OAuth mode">
                <span className="pill-dot" />
                {gmailLive ? 'Gmail OAuth' : 'Demo Mail'}
              </span>
            </div>

            <div className="user-menu">
              <div className="avatar">{(user?.name || 'E').charAt(0).toUpperCase()}</div>
              <div className="user-meta">
                <span className="user-name">{user?.name || 'Exporter'}</span>
                <span className="user-role">{user?.companyName || 'Global Exports'}</span>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={logout} title="Sign out">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ship, ArrowRight, ShieldCheck, Sparkles, Mail, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiErrorMessage } from '../services/api';

export default function LoginPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('exporter@tradepulse.demo');
  const [password, setPassword] = useState('DemoUser@123');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        showToast('Signed in successfully.', 'success');
      } else {
        await register({ name, companyName, email, password });
        showToast('Account created and signed in.', 'success');
      }
      navigate('/');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Authentication failed.'), 'error', 6500);
    } finally {
      setBusy(false);
    }
  };

  const quickDemoLogin = async () => {
    setBusy(true);
    try {
      await login('exporter@tradepulse.demo', 'DemoUser@123');
      showToast('Signed in with demo exporter account.', 'success');
      navigate('/');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Demo login failed.'), 'error', 6500);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-mark" style={{ width: 44, height: 44 }}>
              <Ship size={24} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.25rem' }}>TradePulse AI</div>
              <div style={{ fontSize: '0.78rem', color: '#9ec2ea' }}>
                International Buyer Discovery & Email Automation
              </div>
            </div>
          </div>

          <h1>Discover, Qualify & Reach Global Buyers with AI Precision</h1>
          <p>
            End-to-end exporter workflow built on authorized data sources, DNS/MX email validation,
            Google Gemini AI buyer classification, and OAuth-secured Gmail campaigns with PDF catalogues.
          </p>

          <div className="login-features">
            <div className="login-feature-card">
              <Globe size={18} color="#5eead4" style={{ marginBottom: 6 }} />
              <strong>Authorized Discovery</strong>
              <span>Find importers, wholesalers, retailers & wellness distributors safely.</span>
            </div>
            <div className="login-feature-card">
              <ShieldCheck size={18} color="#5eead4" style={{ marginBottom: 6 }} />
              <strong>Honest Validation</strong>
              <span>Syntax, domain, MX & duplicate checks with transparent status reporting.</span>
            </div>
            <div className="login-feature-card">
              <Sparkles size={18} color="#5eead4" style={{ marginBottom: 6 }} />
              <strong>Gemini AI Classification</strong>
              <span>Categorize buyers, score relevance, and override manually anytime.</span>
            </div>
            <div className="login-feature-card">
              <Mail size={18} color="#5eead4" style={{ marginBottom: 6 }} />
              <strong>Gmail & PDF Campaigns</strong>
              <span>Personalized outreach with opt-out lists, confirmation gates & history logs.</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.78rem', color: '#9ec2ea' }}>
          DISCOVER → EXTRACT → VALIDATE → CLASSIFY → SEND → TRACK
        </div>
      </div>

      <div className="login-form-side">
        <div className="login-card">
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--text-primary)' }}>
              {mode === 'login' ? 'Sign in to Dashboard' : 'Create Exporter Account'}
            </h2>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              {mode === 'login'
                ? 'Access your buyer pipeline, AI insights, and email campaigns.'
                : 'Start organizing international buyer outreach in seconds.'}
            </p>
          </div>

          <div className="tabs" style={{ marginBottom: 18, width: '100%' }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => setMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => setMode('register')}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <>
                <div className="form-field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Arjun Mehta"
                  />
                </div>
                <div className="form-field">
                  <label>Company Name</label>
                  <input
                    className="input"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Global Wellness Exports"
                  />
                </div>
              </>
            )}

            <div className="form-field">
              <label>Email Address</label>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
            </div>

            <div className="form-field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={busy} style={{ marginTop: 4 }}>
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight size={16} />
            </button>
          </form>

          {mode === 'login' && (
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={quickDemoLogin}
                disabled={busy}
              >
                Use Demo Exporter Credentials
              </button>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>
                Demo: <code>exporter@tradepulse.demo</code> / <code>DemoUser@123</code>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

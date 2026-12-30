import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';

import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import DiscoveryPage from './pages/DiscoveryPage';
import ExtractionPage from './pages/ExtractionPage';
import ValidationPage from './pages/ValidationPage';
import ClassificationPage from './pages/ClassificationPage';
import CampaignsPage from './pages/CampaignsPage';
import PdfManagementPage from './pages/PdfManagementPage';
import BuyerDatabasePage from './pages/BuyerDatabasePage';
import EmailHistoryPage from './pages/EmailHistoryPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedApp() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-secondary)' }}>
        Loading TradePulse AI...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/discovery" element={<DiscoveryPage />} />
        <Route path="/extraction" element={<ExtractionPage />} />
        <Route path="/validation" element={<ValidationPage />} />
        <Route path="/classification" element={<ClassificationPage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/pdfs" element={<PdfManagementPage />} />
        <Route path="/buyers" element={<BuyerDatabasePage />} />
        <Route path="/history" element={<EmailHistoryPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/*" element={<ProtectedApp />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

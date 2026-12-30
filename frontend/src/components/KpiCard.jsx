import React from 'react';

export default function KpiCard({ label, value, subtitle, icon: Icon, tone = 'blue' }) {
  return (
    <div className={`kpi-card ${tone}`}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className="kpi-icon">
            <Icon size={18} />
          </div>
        )}
      </div>
      <div className="kpi-value">{value ?? 0}</div>
      {subtitle && <div className="kpi-foot">{subtitle}</div>}
    </div>
  );
}

import React from 'react';
import { AlertTriangle, Info, ShieldCheck } from 'lucide-react';

export default function ModeBanner({ variant = 'warning', title, children }) {
  const Icon = variant === 'info' ? Info : variant === 'teal' ? ShieldCheck : AlertTriangle;
  return (
    <div className={`mode-banner ${variant === 'warning' ? '' : variant}`}>
      <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <div>
        {title && <strong style={{ marginRight: 6 }}>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

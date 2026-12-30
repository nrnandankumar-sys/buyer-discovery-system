import React from 'react';

const MAP = {
  valid_format_mx: { label: 'Valid Format & MX', cls: 'badge-green' },
  invalid: { label: 'Invalid', cls: 'badge-red' },
  unknown: { label: 'Unknown / Unverified', cls: 'badge-amber' },
  pending: { label: 'Pending Check', cls: 'badge-gray' },
  sent: { label: 'Sent (Gmail API)', cls: 'badge-green' },
  demo_simulated: { label: 'Demo Simulated', cls: 'badge-amber' },
  replied: { label: 'Replied', cls: 'badge-teal' },
  interested: { label: 'Interested', cls: 'badge-green' },
  failed: { label: 'Failed', cls: 'badge-red' },
  skipped_duplicate: { label: 'Skipped (Duplicate)', cls: 'badge-blue' },
  skipped_suppressed: { label: 'Skipped (Suppressed)', cls: 'badge-gray' },
  draft: { label: 'Draft', cls: 'badge-gray' },
  sending: { label: 'Sending', cls: 'badge-blue' },
  completed: { label: 'Completed', cls: 'badge-green' },
  partial: { label: 'Partial', cls: 'badge-amber' },
  pending_review: { label: 'Pending Review', cls: 'badge-amber' },
  resolved: { label: 'Resolved', cls: 'badge-green' },
  ignored: { label: 'Ignored', cls: 'badge-gray' },
  High: { label: 'High Relevance', cls: 'badge-green' },
  Medium: { label: 'Medium Relevance', cls: 'badge-blue' },
  Low: { label: 'Low Relevance', cls: 'badge-gray' },
  Unclassified: { label: 'Unclassified', cls: 'badge-gray' },
};

export default function StatusBadge({ value, fallback }) {
  const entry = MAP[value];
  if (entry) {
    return <span className={`badge ${entry.cls}`}>{entry.label}</span>;
  }
  return <span className="badge badge-blue">{fallback || value || '—'}</span>;
}

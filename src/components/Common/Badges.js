import React from 'react';

export function SeverityBadge({ severity }) {
  const key = String(severity || 'Low').toLowerCase();
  const classMap = {
    low: 'badge-low',
    medium: 'badge-medium',
    high: 'badge-high',
    critical: 'badge-critical',
    info: 'badge-offline',
  };
  return <span className={`badge ${classMap[key] || 'badge-low'}`}>{severity}</span>;
}

export function StatusBadge({ status }) {
  const key = String(status || 'offline').toLowerCase();
  const classMap = {
    online: 'badge-online',
    resolved: 'badge-resolved',
    secure: 'badge-secure',
    offline: 'badge-offline',
    investigating: 'badge-medium',
    open: 'badge-high',
    compromised: 'badge-critical',
    guarded: 'badge-medium',
    elevated: 'badge-high',
    critical: 'badge-critical',
  };
  return <span className={`badge ${classMap[key] || 'badge-offline'}`}>{status}</span>;
}

export function SourceBadge({ sourceMode }) {
  const isSim = sourceMode === 'simulation';
  return (
    <span className={`badge ${isSim ? 'badge-simulation' : 'badge-sensor'}`}>
      {isSim ? 'Simulated Demo' : 'Authorized Sensor'}
    </span>
  );
}

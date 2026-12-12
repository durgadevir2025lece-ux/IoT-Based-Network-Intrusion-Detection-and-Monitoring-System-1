import React from 'react';

export default function StatCard({ label, value, meta, icon: Icon, iconBg = 'rgba(59,130,246,0.16)', iconColor = '#60a5fa' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {meta && <div className="stat-meta">{meta}</div>}
      </div>
      {Icon && (
        <div className="stat-icon" style={{ background: iconBg, color: iconColor }}>
          <Icon size={22} />
        </div>
      )}
    </div>
  );
}

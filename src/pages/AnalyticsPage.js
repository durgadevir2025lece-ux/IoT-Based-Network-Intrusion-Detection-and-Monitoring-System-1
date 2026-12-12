import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../services/api';
import { exportAlertsToCSV, exportReportToPDF } from '../utils/exportUtils';

const SEVERITY_COLORS = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#3b82f6',
};

export default function AnalyticsPage() {
  const [range, setRange] = useState('7d');
  const [analytics, setAnalytics] = useState(null);
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async () => {
    const res = await api.get(`/analytics?range=${range}`);
    setAnalytics(res.data.analytics);
  }, [range]);

  useEffect(() => {
    loadAnalytics().catch(() => {});
  }, [loadAnalytics]);

  const handleExport = async (type) => {
    setExporting(true);
    try {
      const res = await api.get(`/analytics/report?range=${range}`);
      if (type === 'csv') {
        exportAlertsToCSV(res.data);
      } else {
        exportReportToPDF(res.data);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics &amp; Security Reports</h1>
          <p className="page-subtitle">
            Daily and weekly IoT traffic trends, attack breakdowns, and downloadable PDF/CSV audit reports.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleExport('csv')}
            disabled={exporting}
          >
            <FileSpreadsheet size={16} />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleExport('pdf')}
            disabled={exporting}
          >
            <Download size={16} />
            <span>Download PDF Report</span>
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <BarChart3 size={18} color="#22d3ee" />
              Traffic Volume Over Time (MB)
            </h2>
          </div>
          {(analytics?.trafficTimeline || []).length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', padding: 30, textAlign: 'center' }}>
              No traffic data available for this range yet.
            </p>
          ) : (
            <div style={{ width: '100%', height: 290 }}>
              <ResponsiveContainer>
                <BarChart data={analytics.trafficTimeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e335c" />
                  <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0b162c', border: '1px solid #2b4a82', borderRadius: 8 }} />
                  <Legend />
                  <Bar dataKey="incomingMB" name="Incoming (MB)" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outgoingMB" name="Outgoing (MB)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Intrusion Alerts by Severity</h2>
          </div>
          {(analytics?.alertsBySeverity || []).length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', padding: 30, textAlign: 'center' }}>
              No alerts recorded in this period.
            </p>
          ) : (
            <div style={{ width: '100%', height: 290 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={analytics.alertsBySeverity}
                    dataKey="count"
                    nameKey="severity"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label
                  >
                    {analytics.alertsBySeverity.map((entry) => (
                      <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || '#60a5fa'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#0b162c', border: '1px solid #2b4a82', borderRadius: 8 }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Detected Attack Categories</h2>
          </div>
          {(analytics?.attacksByType || []).length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', padding: 24, textAlign: 'center' }}>
              No attack detections in this period.
            </p>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={analytics.attacksByType} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e335c" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                  <YAxis type="category" dataKey="attackType" stroke="#94a3b8" width={160} fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0b162c', border: '1px solid #2b4a82', borderRadius: 8 }} />
                  <Bar dataKey="count" name="Detections" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Most Targeted IoT Devices</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Device Name</th>
                  <th>Total Alerts</th>
                  <th>Critical Alerts</th>
                </tr>
              </thead>
              <tbody>
                {(analytics?.topTargetedDevices || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>
                      No targeted devices logged yet.
                    </td>
                  </tr>
                ) : (
                  analytics.topTargetedDevices.map((item) => (
                    <tr key={item.deviceName}>
                      <td style={{ fontWeight: 600 }}>{item.deviceName}</td>
                      <td>{item.alertCount}</td>
                      <td style={{ color: item.criticalCount > 0 ? '#f87171' : 'inherit', fontWeight: 600 }}>
                        {item.criticalCount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

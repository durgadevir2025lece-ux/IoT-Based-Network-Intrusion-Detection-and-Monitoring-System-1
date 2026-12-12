import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  Wifi,
  WifiOff,
  AlertTriangle,
  ShieldAlert,
  Activity,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatCard from '../components/Common/StatCard';
import { SeverityBadge, SourceBadge, StatusBadge } from '../components/Common/Badges';
import { formatBytes, formatDateTime, formatShortTime } from '../utils/formatters';

export default function DashboardPage() {
  const { socket } = useSocket();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/analytics/dashboard');
      setDashboard(res.data.dashboard);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleRefresh = () => fetchDashboard();
    socket.on('dashboard:refresh', handleRefresh);
    socket.on('alert:new', handleRefresh);
    socket.on('traffic:new', handleRefresh);
    socket.on('device:updated', handleRefresh);
    return () => {
      socket.off('dashboard:refresh', handleRefresh);
      socket.off('alert:new', handleRefresh);
      socket.off('traffic:new', handleRefresh);
      socket.off('device:updated', handleRefresh);
    };
  }, [socket, fetchDashboard]);

  const chartData = (dashboard?.recentTraffic || []).map((t) => ({
    time: formatShortTime(t.recordedAt),
    bandwidthMbps: Number(t.bandwidthMbps || 0),
    incomingKB: Number(((t.incomingBytes || 0) / 1024).toFixed(1)),
    outgoingKB: Number(((t.outgoingBytes || 0) / 1024).toFixed(1)),
  }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Network Security Dashboard</h1>
          <p className="page-subtitle">Monitor your IoT network security from one place.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {dashboard && <StatusBadge status={dashboard.securityStatus} />}
          <button type="button" className="btn btn-secondary" onClick={fetchDashboard}>
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div className="stats-grid">
        <StatCard
          label="Total IoT Devices"
          value={loading ? '...' : dashboard?.devices?.total ?? 0}
          meta={`${dashboard?.devices?.compromised ?? 0} flagged compromised`}
          icon={Cpu}
          iconBg="rgba(59, 130, 246, 0.16)"
          iconColor="#60a5fa"
        />
        <StatCard
          label="Online Devices"
          value={loading ? '...' : dashboard?.devices?.online ?? 0}
          meta="Active monitored endpoints"
          icon={Wifi}
          iconBg="rgba(16, 185, 129, 0.16)"
          iconColor="#34d399"
        />
        <StatCard
          label="Offline Devices"
          value={loading ? '...' : dashboard?.devices?.offline ?? 0}
          meta="Disconnected or idle"
          icon={WifiOff}
          iconBg="rgba(100, 116, 139, 0.2)"
          iconColor="#94a3b8"
        />
        <StatCard
          label="Intrusion Alerts"
          value={loading ? '...' : dashboard?.alerts?.total ?? 0}
          meta={`${dashboard?.alerts?.open ?? 0} open (${dashboard?.alerts?.critical ?? 0} critical)`}
          icon={AlertTriangle}
          iconBg="rgba(249, 115, 22, 0.16)"
          iconColor="#fb923c"
        />
        <StatCard
          label="Threats Detected"
          value={loading ? '...' : dashboard?.threatsDetected ?? 0}
          meta="Rule-engine detections"
          icon={ShieldAlert}
          iconBg="rgba(239, 68, 68, 0.16)"
          iconColor="#f87171"
        />
        <StatCard
          label="Network Traffic"
          value={
            loading
              ? '...'
              : formatBytes(
                  (dashboard?.traffic?.totalIncomingBytes || 0) +
                    (dashboard?.traffic?.totalOutgoingBytes || 0)
                )
          }
          meta={`Avg ${dashboard?.traffic?.avgBandwidthMbps ?? 0} Mbps | Peak ${
            dashboard?.traffic?.peakBandwidthMbps ?? 0
          } Mbps`}
          icon={Activity}
          iconBg="rgba(6, 182, 212, 0.16)"
          iconColor="#22d3ee"
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Activity size={18} color="#22d3ee" />
              Real-Time Bandwidth &amp; Traffic Trend
            </h2>
            <Link to="/monitoring" style={{ fontSize: '0.82rem', color: 'var(--accent-cyan)' }}>
              Open Live Monitor →
            </Link>
          </div>
          {chartData.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', padding: '32px 0', textAlign: 'center' }}>
              No traffic samples recorded yet. Use Network Monitoring or Attack Detection to ingest or simulate traffic.
            </p>
          ) : (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="bwGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e335c" />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      background: '#0b162c',
                      border: '1px solid #2b4a82',
                      borderRadius: 8,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="bandwidthMbps"
                    name="Bandwidth (Mbps)"
                    stroke="#3b82f6"
                    fill="url(#bwGrad)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={18} color="#34d399" />
              Security Status &amp; Traffic Breakdown
            </h2>
            <Link to="/detection" style={{ fontSize: '0.82rem', color: 'var(--accent-cyan)' }}>
              Detection Engine →
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="banner-info" style={{ marginBottom: 0 }}>
              <strong>Overall Security Status: {dashboard?.securityStatus || 'Secure'}</strong> — Pure
              Node.js rule &amp; sliding-window detection continuously evaluates incoming telemetry for
              port scans, brute-force logins, DoS floods, bandwidth spikes, and suspicious ports.
            </div>

            <div className="grid-2" style={{ gap: 12, marginBottom: 0 }}>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Incoming Traffic</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4, color: '#34d399' }}>
                  {formatBytes(dashboard?.traffic?.totalIncomingBytes || 0)}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Outgoing Traffic</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4, color: '#60a5fa' }}>
                  {formatBytes(dashboard?.traffic?.totalOutgoingBytes || 0)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/devices" className="btn btn-secondary btn-sm">
                Manage IoT Devices
              </Link>
              <Link to="/alerts" className="btn btn-secondary btn-sm">
                Investigate Alerts
              </Link>
              <Link to="/analytics" className="btn btn-primary btn-sm">
                Export Reports
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <AlertTriangle size={18} color="#fb923c" />
            Recent Intrusion Alerts
          </h2>
          <Link to="/alerts" style={{ fontSize: '0.82rem', color: 'var(--accent-cyan)' }}>
            View All Alerts →
          </Link>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Attack Type</th>
                <th>Severity</th>
                <th>Source IP</th>
                <th>Device</th>
                <th>Origin</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(dashboard?.recentAlerts || []).length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>
                    No intrusion alerts recorded yet.
                  </td>
                </tr>
              ) : (
                dashboard.recentAlerts.map((alert) => (
                  <tr key={alert._id}>
                    <td>{formatDateTime(alert.createdAt)}</td>
                    <td style={{ fontWeight: 600 }}>{alert.attackType}</td>
                    <td>
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td className="mono">{alert.sourceIp}</td>
                    <td>{alert.deviceName}</td>
                    <td>
                      <SourceBadge sourceMode={alert.sourceMode} />
                    </td>
                    <td>
                      <StatusBadge status={alert.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

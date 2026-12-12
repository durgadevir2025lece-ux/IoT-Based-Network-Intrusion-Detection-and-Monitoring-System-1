import React, { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowDownCircle, ArrowUpCircle, Send, Zap } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatCard from '../components/Common/StatCard';
import { SourceBadge } from '../components/Common/Badges';
import { formatBytes, formatDateTime, formatShortTime } from '../utils/formatters';

export default function NetworkMonitoringPage() {
  const { socket } = useSocket();
  const [traffic, setTraffic] = useState([]);
  const [stats, setStats] = useState({});
  const [anomalousOnly, setAnomalousOnly] = useState(false);
  const [form, setForm] = useState({
    deviceIp: '192.168.10.24',
    sourceIp: '192.168.10.24',
    destinationIp: '192.168.10.1',
    destinationPort: 443,
    protocol: 'MQTT',
    incomingBytes: 24000,
    outgoingBytes: 18500,
    packetsCount: 120,
    packetsPerSecond: 18,
    bandwidthMbps: 4.2,
    failedLoginCount: 0,
  });
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadMonitoring = useCallback(async () => {
    const [listRes, statsRes] = await Promise.all([
      api.get(`/traffic?limit=40&anomalousOnly=${anomalousOnly}`),
      api.get('/traffic/stats'),
    ]);
    setTraffic(listRes.data.traffic || []);
    setStats(statsRes.data.stats || {});
  }, [anomalousOnly]);

  useEffect(() => {
    loadMonitoring().catch(() => {});
  }, [loadMonitoring]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNewTraffic = () => {
      loadMonitoring().catch(() => {});
    };
    socket.on('traffic:new', onNewTraffic);
    return () => socket.off('traffic:new', onNewTraffic);
  }, [socket, loadMonitoring]);

  const handleIngest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    try {
      const res = await api.post('/traffic/ingest', form);
      setMessage(res.data.message);
      await loadMonitoring();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to ingest traffic telemetry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateNormal = async () => {
    setSubmitting(true);
    try {
      const res = await api.post('/detection/simulate', { scenarioType: 'normal_traffic' });
      setMessage(res.data.message);
      await loadMonitoring();
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = [...traffic]
    .slice(0, 20)
    .reverse()
    .map((item) => ({
      time: formatShortTime(item.recordedAt),
      incomingKB: Number(((item.incomingBytes || 0) / 1024).toFixed(2)),
      outgoingKB: Number(((item.outgoingBytes || 0) / 1024).toFixed(2)),
      bandwidthMbps: Number(item.bandwidthMbps || 0),
    }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Network Traffic Monitoring</h1>
          <p className="page-subtitle">
            Real-time incoming/outgoing bandwidth, packet flow, and anomaly detection via Socket.IO.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleSimulateNormal} disabled={submitting}>
          <Zap size={16} />
          <span>Send Demo Baseline Packet</span>
        </button>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total Incoming Traffic"
          value={formatBytes(stats.totalIncomingBytes || 0)}
          meta="Inbound packets stored in MongoDB"
          icon={ArrowDownCircle}
          iconBg="rgba(16, 185, 129, 0.16)"
          iconColor="#34d399"
        />
        <StatCard
          label="Total Outgoing Traffic"
          value={formatBytes(stats.totalOutgoingBytes || 0)}
          meta="Outbound device telemetry"
          icon={ArrowUpCircle}
          iconBg="rgba(59, 130, 246, 0.16)"
          iconColor="#60a5fa"
        />
        <StatCard
          label="Avg / Peak Bandwidth"
          value={`${Number(stats.avgBandwidthMbps || 0).toFixed(1)} Mbps`}
          meta={`Peak: ${Number(stats.peakBandwidthMbps || 0).toFixed(1)} Mbps`}
          icon={Activity}
          iconBg="rgba(6, 182, 212, 0.16)"
          iconColor="#22d3ee"
        />
        <StatCard
          label="Anomalous Flows"
          value={stats.anomalousCount || 0}
          meta={`Out of ${stats.totalEvents || 0} recorded events`}
          icon={Zap}
          iconBg="rgba(245, 158, 11, 0.16)"
          iconColor="#fbbf24"
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Incoming vs Outgoing Traffic (KB)</h2>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e335c" />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ background: '#0b162c', border: '1px solid #2b4a82', borderRadius: 8 }} />
                <Legend />
                <Line type="monotone" dataKey="incomingKB" name="Incoming (KB)" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="outgoingKB" name="Outgoing (KB)" stroke="#3b82f6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Submit Telemetry Metadata (Test / Collector)</h2>
          </div>
          {message && <div className="banner-info">{message}</div>}
          <form onSubmit={handleIngest}>
            <div className="grid-2" style={{ gap: 10, marginBottom: 0 }}>
              <div className="form-group">
                <label className="form-label">Source IP</label>
                <input
                  className="form-input mono"
                  value={form.sourceIp}
                  onChange={(e) => setForm({ ...form, sourceIp: e.target.value, deviceIp: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Destination IP</label>
                <input
                  className="form-input mono"
                  value={form.destinationIp}
                  onChange={(e) => setForm({ ...form, destinationIp: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid-3" style={{ gap: 10, marginBottom: 0 }}>
              <div className="form-group">
                <label className="form-label">Port</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.destinationPort}
                  onChange={(e) => setForm({ ...form, destinationPort: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Protocol</label>
                <select
                  className="form-select"
                  value={form.protocol}
                  onChange={(e) => setForm({ ...form, protocol: e.target.value })}
                >
                  <option value="MQTT">MQTT</option>
                  <option value="HTTPS">HTTPS</option>
                  <option value="TCP">TCP</option>
                  <option value="UDP">UDP</option>
                  <option value="SSH">SSH</option>
                  <option value="TELNET">TELNET</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Bandwidth (Mbps)</label>
                <input
                  type="number"
                  step="0.1"
                  className="form-input"
                  value={form.bandwidthMbps}
                  onChange={(e) => setForm({ ...form, bandwidthMbps: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid-3" style={{ gap: 10, marginBottom: 0 }}>
              <div className="form-group">
                <label className="form-label">Packets/sec</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.packetsPerSecond}
                  onChange={(e) => setForm({ ...form, packetsPerSecond: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Incoming Bytes</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.incomingBytes}
                  onChange={(e) => setForm({ ...form, incomingBytes: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Outgoing Bytes</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.outgoingBytes}
                  onChange={(e) => setForm({ ...form, outgoingBytes: Number(e.target.value) })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Send size={15} />
              <span>Analyze &amp; Store Traffic Event</span>
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Live Network Activity Log</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={anomalousOnly}
              onChange={(e) => setAnomalousOnly(e.target.checked)}
            />
            Show anomalous traffic only
          </label>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Source → Destination</th>
                <th>Protocol / Port</th>
                <th>In / Out</th>
                <th>Bandwidth</th>
                <th>PPS</th>
                <th>Origin</th>
                <th>Pattern Status</th>
              </tr>
            </thead>
            <tbody>
              {traffic.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>
                    No traffic records found.
                  </td>
                </tr>
              ) : (
                traffic.map((row) => (
                  <tr key={row._id}>
                    <td>{formatDateTime(row.recordedAt)}</td>
                    <td className="mono">
                      {row.sourceIp} → {row.destinationIp}
                    </td>
                    <td>
                      {row.protocol} :{row.destinationPort}
                    </td>
                    <td>
                      {formatBytes(row.incomingBytes)} / {formatBytes(row.outgoingBytes)}
                    </td>
                    <td>{Number(row.bandwidthMbps || 0).toFixed(1)} Mbps</td>
                    <td>{row.packetsPerSecond} pps</td>
                    <td>
                      <SourceBadge sourceMode={row.sourceMode} />
                    </td>
                    <td>
                      {row.isAnomalous ? (
                        <span className="badge badge-critical">{row.anomalyReason || 'Anomaly'}</span>
                      ) : (
                        <span className="badge badge-online">Normal</span>
                      )}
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

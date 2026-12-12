import React, { useCallback, useEffect, useState } from 'react';
import { Radar, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { SeverityBadge, SourceBadge } from '../components/Common/Badges';
import { formatDateTime } from '../utils/formatters';

const SCENARIOS = [
  {
    id: 'port_scan',
    title: 'Port Scanning Probe',
    description: 'Simulates rapid connection attempts across 11 TCP ports to trigger RULE_PORT_SCAN_SLIDING_WINDOW.',
  },
  {
    id: 'brute_force',
    title: 'Repeated Failed Logins',
    description: 'Simulates 9 failed SSH login attempts to trigger RULE_REPEATED_FAILED_LOGINS.',
  },
  {
    id: 'dos_flood',
    title: 'Potential DoS Activity',
    description: 'Simulates 1,650 packets/sec UDP flood to trigger RULE_PACKET_FLOOD_DOS.',
  },
  {
    id: 'high_traffic',
    title: 'High Traffic Volume Spike',
    description: 'Simulates 142.5 Mbps outbound burst to trigger RULE_HIGH_BANDWIDTH_SPIKE.',
  },
  {
    id: 'suspicious_connection',
    title: 'Suspicious Port / Telnet C2',
    description: 'Simulates TELNET traffic on port 4444 to trigger RULE_SUSPICIOUS_PORT_OR_PROTOCOL.',
  },
  {
    id: 'normal_traffic',
    title: 'Normal Baseline Traffic',
    description: 'Simulates healthy encrypted MQTT traffic (2.4 Mbps) — verifies zero false positives.',
  },
];

export default function AttackDetectionPage() {
  const { socket } = useSocket();
  const [logs, setLogs] = useState([]);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [engineConfig, setEngineConfig] = useState(null);
  const [banner, setBanner] = useState('');
  const [runningId, setRunningId] = useState('');

  const loadDetectionData = useCallback(async () => {
    const [logsRes, devRes] = await Promise.all([
      api.get('/detection/logs?limit=40'),
      api.get('/devices'),
    ]);
    setLogs(logsRes.data.logs || []);
    setEngineConfig(logsRes.data.engineConfig || null);
    setDevices(devRes.data.devices || []);
  }, []);

  useEffect(() => {
    loadDetectionData().catch(() => {});
  }, [loadDetectionData]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => loadDetectionData().catch(() => {});
    socket.on('detection:log', sync);
    return () => socket.off('detection:log', sync);
  }, [socket, loadDetectionData]);

  const runScenario = async (scenarioType) => {
    setRunningId(scenarioType);
    setBanner('');
    try {
      const res = await api.post('/detection/simulate', {
        scenarioType,
        deviceId: selectedDeviceId || null,
      });
      setBanner(res.data.message);
      await loadDetectionData();
    } catch (err) {
      setBanner(err.response?.data?.message || 'Simulation request failed.');
    } finally {
      setRunningId('');
    }
  };

  const resetWindow = async () => {
    const res = await api.post('/detection/reset');
    setBanner(res.data.message);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Attack Detection Engine (Node.js)</h1>
          <p className="page-subtitle">
            Pure JavaScript intrusion rules analyzing port scans, brute-force logins, DoS floods, bandwidth spikes, and suspicious ports.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={resetWindow}>
          <RotateCcw size={15} />
          <span>Reset Sliding Window</span>
        </button>
      </div>

      <div className="banner-info">
        <strong>Telemetry Provenance Guarantee:</strong> Live events sent from authorized IoT gateways/sensors
        via <span className="mono">x-sensor-api-key</span> are tagged <span className="badge badge-sensor">Authorized Sensor</span>.
        Demonstration tests triggered below are processed through the exact same Node.js detection rules but are
        explicitly tagged <span className="badge badge-simulation">Simulated Demo</span>.
      </div>

      {banner && <div className="banner-success">{banner}</div>}

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h2 className="card-title">
            <Radar size={18} color="#22d3ee" />
            Simulated Attack Verification Suite
          </h2>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 230 }}
            value={selectedDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
          >
            <option value="">Target: First Registered / Default Device</option>
            {devices.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name} ({d.ipAddress})
              </option>
            ))}
          </select>
        </div>

        <div className="grid-3" style={{ marginBottom: 0 }}>
          {SCENARIOS.map((sc) => (
            <div
              key={sc.id}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: 12,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: 6 }}>{sc.title}</div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{sc.description}</p>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${sc.id === 'normal_traffic' ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => runScenario(sc.id)}
                disabled={Boolean(runningId)}
              >
                <Play size={14} />
                <span>{runningId === sc.id ? 'Analyzing...' : 'Run Demo Test'}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {engineConfig && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <h2 className="card-title">
              <ShieldAlert size={18} color="#fbbf24" />
              Active Node.js Rule Thresholds
            </h2>
          </div>
          <div className="stats-grid" style={{ marginBottom: 0 }}>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 10 }}>
              <div className="stat-label">Port Scan Window</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {engineConfig.thresholds.portScanDistinctPorts} ports / 60s
              </div>
            </div>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 10 }}>
              <div className="stat-label">Failed Login Limit</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {engineConfig.thresholds.failedLoginLimit} attempts / 120s
              </div>
            </div>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 10 }}>
              <div className="stat-label">DoS Packet Rate</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {engineConfig.thresholds.dosPacketsPerSec} pps
              </div>
            </div>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 10 }}>
              <div className="stat-label">High Bandwidth Cap</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {engineConfig.thresholds.highTrafficMbps} Mbps
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Detection Engine Audit Logs</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Event Type</th>
                <th>Severity</th>
                <th>Rule Triggered</th>
                <th>Confidence</th>
                <th>Source IP</th>
                <th>Origin</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>
                    No detection logs yet. Run a simulated test or ingest sensor telemetry.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id}>
                    <td>{formatDateTime(log.createdAt)}</td>
                    <td style={{ fontWeight: 600 }}>{log.eventType}</td>
                    <td>
                      <SeverityBadge severity={log.severity} />
                    </td>
                    <td className="mono">{log.ruleTriggered}</td>
                    <td>{log.confidenceScore}%</td>
                    <td className="mono">{log.sourceIp}</td>
                    <td>
                      <SourceBadge sourceMode={log.sourceMode} />
                    </td>
                    <td style={{ maxWidth: 340 }}>{log.summary}</td>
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

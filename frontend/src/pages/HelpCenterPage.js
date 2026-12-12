import React from 'react';
import { HelpCircle, ShieldCheck, Radio, Terminal } from 'lucide-react';

export default function HelpCenterPage() {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">NetGuard AI Help Center</h1>
          <p className="page-subtitle">
            Architecture guide, intrusion detection rules, and authorized IoT telemetry integration instructions.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={18} color="#34d399" />
              Implemented Node.js Detection Rules
            </h2>
          </div>
          <ul style={{ paddingLeft: 18, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
            <li>
              <strong style={{ color: 'var(--text-primary)' }}>Port Scanning:</strong> Tracks distinct destination ports per source IP inside a 60-second sliding window.
            </li>
            <li>
              <strong style={{ color: 'var(--text-primary)' }}>Repeated Failed Logins:</strong> Aggregates failed authentication counts per source IP inside a 120-second window.
            </li>
            <li>
              <strong style={{ color: 'var(--text-primary)' }}>Potential DoS Activity:</strong> Flags packet-per-second floods exceeding the configured PPS threshold.
            </li>
            <li>
              <strong style={{ color: 'var(--text-primary)' }}>Unusually High Traffic:</strong> Flags bandwidth spikes exceeding the global or per-device Mbps cap.
            </li>
            <li>
              <strong style={{ color: 'var(--text-primary)' }}>Suspicious Connections:</strong> Flags unencrypted Telnet, exposed ADB, SMB, IRC C2, and port 4444/31337 traffic.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Radio size={18} color="#22d3ee" />
              Simulated vs. Authorized Sensor Data
            </h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 12 }}>
            NetGuard AI never generates fake alerts in the background. Every record carries an explicit{' '}
            <span className="mono">sourceMode</span> field:
          </p>
          <ul style={{ paddingLeft: 18, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
            <li>
              <strong style={{ color: '#22d3ee' }}>Authorized Sensor:</strong> Submitted by an authorized IoT gateway or network collector using the <span className="mono">x-sensor-api-key</span> header.
            </li>
            <li>
              <strong style={{ color: '#c4b5fd' }}>Simulated Demo:</strong> Submitted manually via the Attack Detection verification suite or dashboard test forms for training and testing.
            </li>
          </ul>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Terminal size={18} color="#60a5fa" />
            Connecting an Authorized IoT Gateway / Collector
          </h2>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 12 }}>
          Point your Node.js/gateway traffic collector at <span className="mono">POST /api/traffic/ingest</span> with your backend <span className="mono">SENSOR_API_KEY</span>:
        </p>
        <pre
          className="mono"
          style={{
            background: 'var(--bg-input)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            padding: 14,
            overflowX: 'auto',
            color: '#93c5fd',
          }}
        >{`POST https://iot-based-network-intrusion-detection.onrender.com/api/traffic/ingest
Headers:
  Content-Type: application/json
  x-sensor-api-key: <YOUR_SENSOR_API_KEY>

Body:
{
  "deviceIp": "192.168.10.24",
  "sourceIp": "192.168.10.24",
  "destinationIp": "192.168.10.1",
  "destinationPort": 8883,
  "protocol": "MQTT",
  "incomingBytes": 18400,
  "outgoingBytes": 22100,
  "packetsCount": 95,
  "packetsPerSecond": 14,
  "bandwidthMbps": 3.2,
  "failedLoginCount": 0
}`}</pre>
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.84rem' }}>
          <HelpCircle size={15} />
          <span>Note: Deep packet capture on physical switches requires a SPAN/mirror port or authorized host collector.</span>
        </div>
      </div>
    </div>
  );
}

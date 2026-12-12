import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { SeverityBadge, SourceBadge, StatusBadge } from '../components/Common/Badges';
import Modal from '../components/Common/Modal';
import { formatDateTime } from '../utils/formatters';

export default function AlertsPage() {
  const { socket } = useSocket();
  const [alerts, setAlerts] = useState([]);
  const [severity, setSeverity] = useState('all');
  const [status, setStatus] = useState('all');
  const [sourceMode, setSourceMode] = useState('all');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [feedback, setFeedback] = useState('');

  const fetchAlerts = useCallback(async () => {
    const params = new URLSearchParams({ severity, status, sourceMode });
    const res = await api.get(`/alerts?${params.toString()}`);
    setAlerts(res.data.alerts || []);
  }, [severity, status, sourceMode]);

  useEffect(() => {
    fetchAlerts().catch(() => {});
  }, [fetchAlerts]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => fetchAlerts().catch(() => {});
    socket.on('alert:new', sync);
    socket.on('alert:updated', sync);
    socket.on('alert:deleted', sync);
    return () => {
      socket.off('alert:new', sync);
      socket.off('alert:updated', sync);
      socket.off('alert:deleted', sync);
    };
  }, [socket, fetchAlerts]);

  const handleResolve = async (alertId, targetStatus = 'resolved') => {
    const res = await api.patch(`/alerts/${alertId}/resolve`, {
      status: targetStatus,
      resolutionNotes,
    });
    setFeedback(res.data.message);
    setSelectedAlert(null);
    setResolutionNotes('');
    await fetchAlerts();
  };

  const handleDelete = async (alertId) => {
    if (!window.confirm('Delete this alert from history?')) return;
    await api.delete(`/alerts/${alertId}`);
    setFeedback('Alert deleted from history.');
    await fetchAlerts();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Intrusion Alerts &amp; Incident History</h1>
          <p className="page-subtitle">
            Review Low, Medium, High, and Critical alerts, inspect forensic evidence, and resolve incidents.
          </p>
        </div>
      </div>

      {feedback && <div className="banner-success">{feedback}</div>}

      <div className="card">
        <div className="filter-bar">
          <select className="form-select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="all">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>

          <select className="form-select" value={sourceMode} onChange={(e) => setSourceMode(e.target.value)}>
            <option value="all">All Origins</option>
            <option value="sensor">Authorized Sensor</option>
            <option value="simulation">Simulated Demo</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Detected At</th>
                <th>Title &amp; Attack Type</th>
                <th>Severity</th>
                <th>Source → Target</th>
                <th>Origin</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 28 }}>
                    <AlertTriangle size={22} style={{ marginBottom: 6, opacity: 0.6 }} />
                    <div>No intrusion alerts match the selected filters.</div>
                  </td>
                </tr>
              ) : (
                alerts.map((alert) => (
                  <tr key={alert._id}>
                    <td>{formatDateTime(alert.createdAt)}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{alert.title}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {alert.attackType} • {alert.detectionRule}
                      </div>
                    </td>
                    <td>
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td className="mono">
                      {alert.sourceIp} → {alert.destinationIp || alert.deviceName}
                      {alert.targetPort ? `:${alert.targetPort}` : ''}
                    </td>
                    <td>
                      <SourceBadge sourceMode={alert.sourceMode} />
                    </td>
                    <td>
                      <StatusBadge status={alert.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setSelectedAlert(alert);
                            setResolutionNotes(alert.resolutionNotes || '');
                          }}
                          title="Inspect alert details"
                        >
                          <Eye size={14} />
                        </button>
                        {alert.status !== 'resolved' && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => handleResolve(alert._id, 'resolved')}
                            title="Mark resolved"
                          >
                            <CheckCircle2 size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(alert._id)}
                          title="Delete alert"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedAlert && (
        <Modal title="Intrusion Alert Details" onClose={() => setSelectedAlert(null)}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            <SeverityBadge severity={selectedAlert.severity} />
            <StatusBadge status={selectedAlert.status} />
            <SourceBadge sourceMode={selectedAlert.sourceMode} />
          </div>

          <h4 style={{ fontSize: '1.05rem', marginBottom: 6 }}>{selectedAlert.title}</h4>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 14 }}>
            {selectedAlert.description}
          </p>

          <div
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
              fontSize: '0.84rem',
            }}
          >
            <div><strong>Attack Type:</strong> {selectedAlert.attackType}</div>
            <div><strong>Detection Rule:</strong> <span className="mono">{selectedAlert.detectionRule}</span></div>
            <div><strong>Source IP:</strong> <span className="mono">{selectedAlert.sourceIp}</span></div>
            <div><strong>Device / Target:</strong> {selectedAlert.deviceName} ({selectedAlert.destinationIp || 'N/A'})</div>
            <div><strong>Protocol / Port:</strong> {selectedAlert.protocol} {selectedAlert.targetPort ? `:${selectedAlert.targetPort}` : ''}</div>
            <div><strong>Evidence:</strong></div>
            <pre className="mono" style={{ marginTop: 6, whiteSpace: 'pre-wrap', color: 'var(--accent-cyan)' }}>
              {JSON.stringify(selectedAlert.evidence || {}, null, 2)}
            </pre>
          </div>

          <div className="form-group">
            <label className="form-label">Resolution Notes</label>
            <textarea
              rows={2}
              className="form-textarea"
              placeholder="Document containment or firewall actions taken..."
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleResolve(selectedAlert._id, 'investigating')}
            >
              Mark Investigating
            </button>
            <button
              type="button"
              className="btn btn-success"
              onClick={() => handleResolve(selectedAlert._id, 'resolved')}
            >
              Mark Resolved
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { Cpu, Plus, Pencil, Trash2, Search } from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/Common/Badges';
import DeviceFormModal from '../components/Devices/DeviceFormModal';
import { formatDateTime } from '../utils/formatters';

export default function DevicesPage() {
  const { socket } = useSocket();
  const [devices, setDevices] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const fetchDevices = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.append('status', statusFilter);
    if (search.trim()) params.append('search', search.trim());
    const res = await api.get(`/devices?${params.toString()}`);
    setDevices(res.data.devices || []);
  }, [statusFilter, search]);

  useEffect(() => {
    fetchDevices().catch(() => {});
  }, [fetchDevices]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => fetchDevices().catch(() => {});
    socket.on('device:created', sync);
    socket.on('device:updated', sync);
    socket.on('device:deleted', sync);
    return () => {
      socket.off('device:created', sync);
      socket.off('device:updated', sync);
      socket.off('device:deleted', sync);
    };
  }, [socket, fetchDevices]);

  const handleSave = async (formData) => {
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      if (editingDevice) {
        await api.put(`/devices/${editingDevice._id}`, formData);
        setFeedback({ type: 'success', text: `Updated device "${formData.name}".` });
      } else {
        await api.post('/devices', formData);
        setFeedback({ type: 'success', text: `Added IoT device "${formData.name}".` });
      }
      setModalOpen(false);
      setEditingDevice(null);
      await fetchDevices();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to save device.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (device) => {
    if (!window.confirm(`Remove IoT device "${device.name}" (${device.ipAddress})?`)) return;
    try {
      await api.delete(`/devices/${device._id}`);
      setFeedback({ type: 'success', text: `Deleted device "${device.name}".` });
      await fetchDevices();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to delete device.' });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">IoT Device Management</h1>
          <p className="page-subtitle">
            Register, monitor, update, and audit IoT endpoints connected to your protected network.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingDevice(null);
            setModalOpen(true);
          }}
        >
          <Plus size={16} />
          <span>Add IoT Device</span>
        </button>
      </div>

      {feedback.text && (
        <div className={feedback.type === 'error' ? 'banner-error' : 'banner-success'}>
          {feedback.text}
        </div>
      )}

      <div className="card">
        <div className="filter-bar">
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }}
            />
            <input
              className="form-input"
              style={{ paddingLeft: 36, width: '100%' }}
              placeholder="Search by name, IP, or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="compromised">Compromised</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Device Name</th>
                <th>IP Address</th>
                <th>Device Type</th>
                <th>Location</th>
                <th>Status</th>
                <th>Risk Score</th>
                <th>Last Seen</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {devices.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 28 }}>
                    <Cpu size={24} style={{ marginBottom: 8, opacity: 0.6 }} />
                    <div>No IoT devices registered yet. Click &ldquo;Add IoT Device&rdquo; to register your first device.</div>
                  </td>
                </tr>
              ) : (
                devices.map((device) => (
                  <tr key={device._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{device.name}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        FW {device.firmwareVersion} {device.macAddress ? `• ${device.macAddress}` : ''}
                      </div>
                    </td>
                    <td className="mono">{device.ipAddress}</td>
                    <td>{device.deviceType}</td>
                    <td>{device.location}</td>
                    <td>
                      <StatusBadge status={device.status} />
                    </td>
                    <td>
                      <span
                        style={{
                          fontWeight: 700,
                          color:
                            device.riskScore >= 65
                              ? '#f87171'
                              : device.riskScore >= 30
                                ? '#fbbf24'
                                : '#34d399',
                        }}
                      >
                        {device.riskScore}/100
                      </span>
                    </td>
                    <td>{formatDateTime(device.lastSeen)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingDevice(device);
                            setModalOpen(true);
                          }}
                          title="Edit device"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(device)}
                          title="Delete device"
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

      {modalOpen && (
        <DeviceFormModal
          device={editingDevice}
          submitting={submitting}
          onClose={() => {
            setModalOpen(false);
            setEditingDevice(null);
          }}
          onSubmit={handleSave}
        />
      )}
    </div>
  );
}

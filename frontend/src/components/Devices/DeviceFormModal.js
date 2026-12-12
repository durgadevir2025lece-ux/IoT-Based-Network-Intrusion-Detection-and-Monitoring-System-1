import React, { useEffect, useState } from 'react';
import Modal from '../Common/Modal';

const DEVICE_TYPES = [
  'Smart Camera',
  'Smart Thermostat',
  'IoT Gateway',
  'Industrial Sensor',
  'Smart Lock',
  'Router / Switch',
  'Medical IoT',
  'Other',
];

const INITIAL_FORM = {
  name: '',
  ipAddress: '',
  macAddress: '',
  deviceType: 'Smart Camera',
  location: 'Zone A',
  firmwareVersion: 'v1.0.0',
  status: 'online',
  bandwidthLimitMbps: 100,
  notes: '',
};

export default function DeviceFormModal({ device, onClose, onSubmit, submitting }) {
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (device) {
      setForm({
        name: device.name || '',
        ipAddress: device.ipAddress || '',
        macAddress: device.macAddress || '',
        deviceType: device.deviceType || 'Smart Camera',
        location: device.location || 'Zone A',
        firmwareVersion: device.firmwareVersion || 'v1.0.0',
        status: device.status || 'online',
        bandwidthLimitMbps: device.bandwidthLimitMbps || 100,
        notes: device.notes || '',
      });
    } else {
      setForm(INITIAL_FORM);
    }
  }, [device]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'bandwidthLimitMbps' ? Number(value) : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Modal title={device ? 'Update IoT Device' : 'Register New IoT Device'} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="grid-2" style={{ gap: 12, marginBottom: 0 }}>
          <div className="form-group">
            <label className="form-label">Device Name *</label>
            <input
              name="name"
              className="form-input"
              placeholder="e.g. Gate IP Camera 01"
              value={form.name}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">IP Address *</label>
            <input
              name="ipAddress"
              className="form-input mono"
              placeholder="e.g. 192.168.10.24"
              value={form.ipAddress}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: 12, marginBottom: 0 }}>
          <div className="form-group">
            <label className="form-label">Device Type *</label>
            <select name="deviceType" className="form-select" value={form.deviceType} onChange={handleChange}>
              {DEVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select name="status" className="form-select" value={form.status} onChange={handleChange}>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="compromised">Compromised</option>
            </select>
          </div>
        </div>

        <div className="grid-2" style={{ gap: 12, marginBottom: 0 }}>
          <div className="form-group">
            <label className="form-label">MAC Address</label>
            <input
              name="macAddress"
              className="form-input mono"
              placeholder="AA:BB:CC:DD:EE:01"
              value={form.macAddress}
              onChange={handleChange}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Bandwidth Cap (Mbps)</label>
            <input
              name="bandwidthLimitMbps"
              type="number"
              min="1"
              className="form-input"
              value={form.bandwidthLimitMbps}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: 12, marginBottom: 0 }}>
          <div className="form-group">
            <label className="form-label">Zone / Location</label>
            <input name="location" className="form-input" value={form.location} onChange={handleChange} />
          </div>
          <div className="form-group">
            <label className="form-label">Firmware Version</label>
            <input
              name="firmwareVersion"
              className="form-input"
              value={form.firmwareVersion}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Notes</label>
          <textarea
            name="notes"
            rows={2}
            className="form-textarea"
            placeholder="Optional deployment or security notes"
            value={form.notes}
            onChange={handleChange}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : device ? 'Save Changes' : 'Add Device'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

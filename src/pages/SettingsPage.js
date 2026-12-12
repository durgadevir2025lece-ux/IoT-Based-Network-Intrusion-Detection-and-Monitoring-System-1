import React, { useEffect, useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    organization: '',
    notificationPreferences: { emailAlerts: true, criticalOnly: false, soundEnabled: true },
    detectionThresholds: {
      portScanDistinctPorts: 8,
      failedLoginLimit: 5,
      dosPacketsPerSec: 500,
      highTrafficMbps: 80,
    },
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        if (res.data?.settings) setProfile(res.data.settings);
      })
      .catch((err) => {
        setMessage({
          type: 'error',
          text: err.response?.data?.message || 'Unable to load current settings.',
        });
      });
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      const res = await api.put('/settings', {
        name: profile.name,
        organization: profile.organization,
        notificationPreferences: profile.notificationPreferences,
        detectionThresholds: profile.detectionThresholds,
      });
      refreshUser(res.data.settings);
      setMessage({ type: 'success', text: 'Profile and detection thresholds saved.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to save settings.' });
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      const res = await api.put('/settings/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      setMessage({ type: 'success', text: res.data.message });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Password update failed.' });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">System &amp; Detection Settings</h1>
          <p className="page-subtitle">
            Configure analyst profile, alert preferences, and Node.js intrusion detection rule thresholds.
          </p>
        </div>
      </div>

      {message.text && (
        <div className={message.type === 'error' ? 'banner-error' : 'banner-success'}>{message.text}</div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Analyst Profile &amp; Thresholds</h2>
          </div>
          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-input"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email (Read-Only)</label>
              <input className="form-input" value={profile.email} disabled />
            </div>

            <div className="form-group">
              <label className="form-label">Organization</label>
              <input
                className="form-input"
                value={profile.organization}
                onChange={(e) => setProfile({ ...profile, organization: e.target.value })}
              />
            </div>

            <h3 style={{ fontSize: '0.94rem', margin: '18px 0 10px', color: 'var(--accent-cyan)' }}>
              Node.js Intrusion Detection Thresholds
            </h3>
            <div className="grid-2" style={{ gap: 10, marginBottom: 0 }}>
              <div className="form-group">
                <label className="form-label">Port Scan Distinct Ports</label>
                <input
                  type="number"
                  min={3}
                  className="form-input"
                  value={profile.detectionThresholds.portScanDistinctPorts}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      detectionThresholds: {
                        ...profile.detectionThresholds,
                        portScanDistinctPorts: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">Failed Login Limit</label>
                <input
                  type="number"
                  min={2}
                  className="form-input"
                  value={profile.detectionThresholds.failedLoginLimit}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      detectionThresholds: {
                        ...profile.detectionThresholds,
                        failedLoginLimit: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">DoS Threshold (PPS)</label>
                <input
                  type="number"
                  min={50}
                  className="form-input"
                  value={profile.detectionThresholds.dosPacketsPerSec}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      detectionThresholds: {
                        ...profile.detectionThresholds,
                        dosPacketsPerSec: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">High Traffic Cap (Mbps)</label>
                <input
                  type="number"
                  min={5}
                  className="form-input"
                  value={profile.detectionThresholds.highTrafficMbps}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      detectionThresholds: {
                        ...profile.detectionThresholds,
                        highTrafficMbps: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>
            </div>

            <h3 style={{ fontSize: '0.94rem', margin: '18px 0 10px', color: 'var(--accent-cyan)' }}>
              Notification Preferences
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(profile.notificationPreferences?.emailAlerts)}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      notificationPreferences: {
                        ...profile.notificationPreferences,
                        emailAlerts: e.target.checked,
                      },
                    })
                  }
                />
                <span>Enable email alert summaries</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(profile.notificationPreferences?.criticalOnly)}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      notificationPreferences: {
                        ...profile.notificationPreferences,
                        criticalOnly: e.target.checked,
                      },
                    })
                  }
                />
                <span>Notify on Critical severity alerts only</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(profile.notificationPreferences?.soundEnabled)}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      notificationPreferences: {
                        ...profile.notificationPreferences,
                        soundEnabled: e.target.checked,
                      },
                    })
                  }
                />
                <span>Enable real-time dashboard sound indicator</span>
              </label>
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: 8 }}>
              <Save size={15} />
              <span>Save Settings</span>
            </button>
          </form>
        </div>

        <div className="card" style={{ alignSelf: 'start' }}>
          <div className="card-header">
            <h2 className="card-title">
              <KeyRound size={18} color="#22d3ee" />
              Change Account Password
            </h2>
          </div>
          <form onSubmit={handlePasswordChange}>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input
                type="password"
                className="form-input"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input
                type="password"
                minLength={6}
                className="form-input"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn btn-secondary">
              Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

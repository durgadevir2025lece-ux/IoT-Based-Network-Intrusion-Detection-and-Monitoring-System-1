import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  ShieldAlert,
  LayoutDashboard,
  Activity,
  Cpu,
  AlertTriangle,
  Radar,
  BarChart3,
  Settings,
  HelpCircle,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Operations' },
  { to: '/monitoring', label: 'Network Monitoring', icon: Activity, section: 'Operations' },
  { to: '/devices', label: 'IoT Devices', icon: Cpu, section: 'Operations' },
  { to: '/alerts', label: 'Intrusion Alerts', icon: AlertTriangle, section: 'Security' },
  { to: '/detection', label: 'Attack Detection', icon: Radar, section: 'Security' },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3, section: 'Security' },
  { to: '/settings', label: 'Settings', icon: Settings, section: 'System' },
  { to: '/help', label: 'Help Center', icon: HelpCircle, section: 'System' },
];

export default function Sidebar({ mobileOpen, onClose }) {
  const { logout } = useAuth();

  const sections = ['Operations', 'Security', 'System'];

  return (
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="sidebar-brand" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-icon">
            <ShieldAlert size={22} />
          </div>
          <div>
            <div className="brand-title">NetGuard AI</div>
            <div className="brand-subtitle">IoT Security SOC</div>
          </div>
        </div>
        {mobileOpen && (
          <button
            type="button"
            onClick={onClose}
            className="mobile-menu-btn"
            style={{ display: 'inline-flex' }}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {sections.map((section) => (
          <div key={section}>
            <div className="nav-section-label">{section}</div>
            {navItems
              .filter((item) => item.section === section)
              .map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button type="button" className="btn btn-secondary" onClick={logout} style={{ width: '100%' }}>
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

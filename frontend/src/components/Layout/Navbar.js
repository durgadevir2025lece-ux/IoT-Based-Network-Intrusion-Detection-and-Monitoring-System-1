import React from 'react';
import { Menu, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

export default function Navbar({ onOpenMobileMenu }) {
  const { user } = useAuth();
  const { connected } = useSocket();

  const initials = (user?.name || 'NG')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className={`live-indicator ${connected ? '' : 'disconnected'}`}>
          <span className="pulse-dot" />
          <span>{connected ? 'Socket.IO Real-Time Active' : 'Connecting Stream...'}</span>
        </div>
      </div>

      <div className="topbar-right">
        <div className="user-pill">
          <div className="user-avatar">{initials}</div>
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{user?.name || 'Analyst'}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={12} />
              <span>{(user?.role || 'analyst').toUpperCase()}</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

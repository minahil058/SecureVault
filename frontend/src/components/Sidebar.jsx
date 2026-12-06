import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  FlaskConical,
  FolderLock,
  LayoutDashboard,
  LogOut,
  ScrollText,
  ShieldCheck,
  UploadCloud,
  UserCircle,
} from 'lucide-react';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';
import Button from './Button';

const WORKSPACE_LINKS = [
  { label: 'Dashboard', to: ROUTES.DASHBOARD, icon: LayoutDashboard },
  { label: 'My Files', to: ROUTES.FILES, icon: FolderLock },
  { label: 'Upload Files', to: ROUTES.UPLOAD, icon: UploadCloud },
  { label: 'Encryption Lab', to: ROUTES.ENCRYPTION_LAB, icon: FlaskConical },
  { label: 'Security Logs', to: ROUTES.SECURITY_LOGS, icon: ScrollText },
  { label: 'Profile', to: ROUTES.PROFILE, icon: UserCircle },
];

const DIAGNOSTIC_LINKS = [
  { label: 'System Health', to: ROUTES.SYSTEM_HEALTH, icon: Activity },
];

function Sidebar({ isOpen = false, onClose }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      onClose?.();
      navigate(ROUTES.LOGIN, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <div
        className={`sv-sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sv-sidebar ${isOpen ? 'open' : ''}`} aria-label="Workspace sidebar">
        <div>
          <div style={{ marginBottom: '1.35rem' }}>
            <div className="sv-sidebar-section-label">Vault Workspace</div>
            <nav className="sv-sidebar-nav">
              {WORKSPACE_LINKS.map(({ label, to, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={onClose}
                  className={({ isActive }) => `sv-sidebar-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div>
            <div className="sv-sidebar-section-label">Diagnostics</div>
            <nav className="sv-sidebar-nav">
              {DIAGNOSTIC_LINKS.map(({ label, to, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={onClose}
                  className={({ isActive }) => `sv-sidebar-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        <div className="sv-sidebar-footer-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div className="sv-sidebar-footer-title" style={{ marginBottom: 0 }}>
            <ShieldCheck size={15} color="#34d399" aria-hidden="true" />
            <span>{isAuthenticated ? 'Authenticated Session' : 'Guest Diagnostics'}</span>
          </div>
          {isAuthenticated ? (
            <>
              <div style={{ fontSize: '0.78rem', color: '#cbd5e1', wordBreak: 'break-word' }}>
                <strong style={{ color: '#ffffff' }}>{user?.name}</strong>
                <div style={{ color: '#94a3b8', fontSize: '0.74rem' }}>{user?.email}</div>
              </div>
              <Button
                variant="outline"
                size="sm"
                fullWidth
                icon={LogOut}
                disabled={loggingOut}
                onClick={handleLogout}
              >
                {loggingOut ? 'Signing Out...' : 'Sign Out'}
              </Button>
            </>
          ) : (
            <p>Sign in to access your AES-256-GCM encrypted vault.</p>
          )}
        </div>
      </aside>
    </>
  );
}

export default Sidebar;

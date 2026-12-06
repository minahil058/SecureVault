import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  FolderLock,
  HardDrive,
  Info,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';
import { fetchFiles } from '../services/fileService';
import { formatBytes, formatTimestamp } from '../utils/formatters';

function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [files, setFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(true);

  const [preferences, setPreferences] = useState({
    sessionTimeout: true,
    loginAlerts: true,
    strictIntegrityCheck: true,
  });

  useEffect(() => {
    let active = true;

    fetchFiles()
      .then((list) => {
        if (active) setFiles(list);
      })
      .catch(() => {
        // 401 is handled globally via apiClient
      })
      .finally(() => {
        if (active) setLoadingFiles(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalBytes = useMemo(
    () => files.reduce((sum, file) => sum + (Number(file.size) || 0), 0),
    [files]
  );

  const togglePreference = (key) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate(ROUTES.LOGIN, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">User Profile</h1>
            <p className="sv-page-subtitle">
              Authenticated MongoDB account details and encrypted storage summary.
            </p>
          </div>
          <Button
            variant="danger"
            size="md"
            icon={LogOut}
            disabled={loggingOut}
            onClick={handleLogout}
          >
            {loggingOut ? 'Signing Out...' : 'Sign Out'}
          </Button>
        </div>

        <div className="sv-notice sv-notice-info">
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>
            Account identity and stored file totals below are fetched directly from your
            authenticated MongoDB records via <code className="sv-mono">/api/auth/me</code> and{' '}
            <code className="sv-mono">/api/files</code>. Preference switches remain local UI previews.
          </span>
        </div>

        <div className="sv-profile-grid">
          {/* Left: Account Summary */}
          <section className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.95rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.95rem' }}>
                <span
                  className="sv-icon-box"
                  style={{ width: '54px', height: '54px' }}
                  aria-hidden="true"
                >
                  <UserCircle size={28} />
                </span>
                <div>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#ffffff' }}>
                    {user?.name || 'Authenticated User'}
                  </h2>
                  <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>SecureVault Member</p>
                </div>
              </div>
              <StatusBadge label="Verified" tone="emerald" />
            </div>

            <div className="sv-panel-list">
              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <Mail size={16} color="#38bdf8" aria-hidden="true" />
                  <span style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>{user?.email}</span>
                </div>
                <StatusBadge label="Active" tone="emerald" />
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <KeyRound size={16} color="#38bdf8" aria-hidden="true" />
                  <span
                    className="sv-mono"
                    style={{ fontSize: '0.8rem', color: '#cbd5e1', wordBreak: 'break-all' }}
                  >
                    ID: {user?.id}
                  </span>
                </div>
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <Calendar size={16} color="#38bdf8" aria-hidden="true" />
                  <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                    Joined: {formatTimestamp(user?.createdAt)}
                  </span>
                </div>
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <FolderLock size={16} color="#38bdf8" aria-hidden="true" />
                  <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                    Encrypted Files: {loadingFiles ? '...' : files.length}
                  </span>
                </div>
                <span
                  className="sv-mono"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', color: '#38bdf8' }}
                >
                  <HardDrive size={14} aria-hidden="true" />
                  {loadingFiles ? '...' : formatBytes(totalBytes)}
                </span>
              </div>
            </div>
          </section>

          {/* Right: Security Preferences */}
          <section className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                Security Preferences (UI Preview)
              </h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                Workspace policy controls
              </p>
            </div>

            {[
              {
                key: 'sessionTimeout',
                title: 'Auto-Lock Idle Session',
                desc: 'Expire inactive vault sessions after 15 minutes (planned backend policy).',
              },
              {
                key: 'loginAlerts',
                title: 'Sign-In Activity Alerts',
                desc: 'Record authentication events inside Security Logs for account review.',
              },
              {
                key: 'strictIntegrityCheck',
                title: 'AES-256-GCM Tag Verification',
                desc: 'Active on every file download to reject tampered ciphertext.',
              },
            ].map((item) => {
              const enabled = preferences[item.key];
              return (
                <div key={item.key} className="sv-toggle-row">
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                      {item.desc}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={item.title}
                    onClick={() => togglePreference(item.key)}
                    className={`sv-switch ${enabled ? 'active' : ''}`}
                  >
                    <span className="sv-switch-knob" />
                  </button>
                </div>
              );
            })}

            <div
              style={{
                marginTop: 'auto',
                paddingTop: '0.85rem',
                borderTop: '1px solid rgba(59, 130, 246, 0.16)',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontSize: '0.8rem',
                  color: '#94a3b8',
                }}
              >
                <ShieldCheck size={15} color="#38bdf8" aria-hidden="true" />
                HTTP-only JWT &amp; AES-256-GCM active
              </span>
              <Button to={ROUTES.SYSTEM_HEALTH} variant="outline" size="sm">
                View System Health
              </Button>
            </div>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default ProfilePage;

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  FileText,
  FlaskConical,
  FolderLock,
  HardDrive,
  Lock,
  ScrollText,
  ShieldCheck,
  UploadCloud,
  UserCircle,
} from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';
import { extractApiErrorMessage } from '../services/apiClient';
import { fetchFiles } from '../services/fileService';
import { fetchHealthStatus } from '../services/healthService';
import { formatBytes, formatTimestamp } from '../utils/formatters';

function DashboardPage() {
  const { user } = useAuth();
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesError, setFilesError] = useState('');
  const [apiState, setApiState] = useState({ checked: false, online: false, dbStatus: 'unknown' });

  useEffect(() => {
    let active = true;

    Promise.allSettled([fetchFiles(), fetchHealthStatus()]).then(
      async ([filesResult, healthResult]) => {
        if (!active) return;

        if (filesResult.status === 'fulfilled') {
          setFiles(filesResult.value);
          setFilesError('');
        } else {
          const message = await extractApiErrorMessage(
            filesResult.reason,
            'Unable to fetch file statistics.'
          );
          if (active) setFilesError(message);
        }
        if (active) setFilesLoading(false);

        if (healthResult.status === 'fulfilled') {
          const res = healthResult.value;
          setApiState({
            checked: true,
            online: res?.data?.status === 'ok',
            dbStatus: res?.data?.database?.status || 'unknown',
          });
        } else {
          setApiState({ checked: true, online: false, dbStatus: 'unreachable' });
        }
      }
    );

    return () => {
      active = false;
    };
  }, []);

  const totalStoredBytes = useMemo(
    () => files.reduce((sum, file) => sum + (Number(file.size) || 0), 0),
    [files]
  );

  const apiBadgeLabel = !apiState.checked
    ? 'Checking...'
    : apiState.online
      ? 'API Online'
      : 'API Offline';
  const apiBadgeTone = !apiState.checked ? 'slate' : apiState.online ? 'emerald' : 'amber';

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">Vault Dashboard</h1>
            <p className="sv-page-subtitle">
              Welcome back, {user?.name || 'User'} — live overview of your encrypted vault.
            </p>
          </div>
          <Button to={ROUTES.UPLOAD} variant="primary" size="md" icon={UploadCloud}>
            Upload Files
          </Button>
        </div>

        <div className="sv-notice sv-notice-info">
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>
            <strong>Authenticated Session Active:</strong> Signed in as{' '}
            <code className="sv-mono">{user?.email}</code>. Files uploaded to your vault are
            encrypted with AES-256-GCM and isolated per owner in private server storage.
          </span>
        </div>

        {filesError && (
          <div className="sv-notice sv-notice-danger" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>{filesError}</span>
          </div>
        )}

        {/* Statistics Cards */}
        <section className="sv-stats-grid" aria-label="Vault statistics">
          <StatCard
            label="Encrypted Files"
            value={filesLoading ? '...' : files.length}
            meta={filesError ? 'Failed to load count' : 'Owned files in your vault'}
            icon={FolderLock}
            badgeLabel={filesLoading ? 'Loading' : filesError ? 'Error' : 'Live'}
            badgeTone={filesLoading ? 'slate' : filesError ? 'rose' : 'emerald'}
          />
          <StatCard
            label="Total Stored Size"
            value={filesLoading ? '...' : formatBytes(totalStoredBytes)}
            meta="Plaintext byte total across files"
            icon={HardDrive}
            badgeLabel={filesLoading ? 'Loading' : `${files.length} items`}
            badgeTone="blue"
          />
          <StatCard
            label="File Encryption"
            value="AES-256-GCM"
            meta="12-byte IV + 16-byte auth tag"
            icon={Lock}
            badgeLabel="Active"
            badgeTone="emerald"
          />
          <StatCard
            label="Backend API Status"
            value={apiState.online ? 'Healthy' : apiState.checked ? 'Offline' : '...'}
            meta={`MongoDB: ${apiState.dbStatus}`}
            icon={Activity}
            badgeLabel={apiBadgeLabel}
            badgeTone={apiBadgeTone}
          />
        </section>

        {/* Recent Encrypted Files + Quick Actions */}
        <section className="sv-dashboard-grid">
          <div className="sv-card">
            <div className="sv-page-header" style={{ marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                  Recent Encrypted Files
                </h2>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  Latest files returned by <code className="sv-mono">GET /api/files</code>
                </p>
              </div>
              <Button to={ROUTES.FILES} variant="ghost" size="sm">
                Manage All Files
              </Button>
            </div>

            {filesLoading ? (
              <div style={{ padding: '1.25rem', fontSize: '0.86rem', color: '#94a3b8' }}>
                Loading your vault files...
              </div>
            ) : files.length === 0 ? (
              <div className="sv-empty-state" style={{ padding: '2rem 1rem' }}>
                <span className="sv-icon-box" aria-hidden="true">
                  <FolderLock size={20} />
                </span>
                <p style={{ fontSize: '0.88rem', color: '#94a3b8' }}>
                  You have not uploaded any encrypted files yet.
                </p>
                <Button to={ROUTES.UPLOAD} variant="primary" size="sm" icon={UploadCloud}>
                  Upload First File
                </Button>
              </div>
            ) : (
              <div className="sv-activity-list">
                {files.slice(0, 4).map((file) => (
                  <div key={file.id} className="sv-activity-item">
                    <div className="sv-activity-left">
                      <span className="sv-icon-box" aria-hidden="true">
                        <FileText size={16} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          className="sv-activity-title"
                          style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                          {file.originalFilename}
                        </div>
                        <div className="sv-activity-sub">
                          {formatBytes(file.size)} • {file.mimeType} • {formatTimestamp(file.createdAt)}
                        </div>
                      </div>
                    </div>
                    <StatusBadge label="AES-256-GCM" tone="emerald" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                Quick Actions
              </h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                Navigate directly to core SecureVault modules
              </p>
            </div>

            <div className="sv-quick-actions">
              <Button to={ROUTES.UPLOAD} variant="primary" size="md" icon={UploadCloud} fullWidth>
                Upload Files
              </Button>
              <Button to={ROUTES.FILES} variant="secondary" size="md" icon={FolderLock} fullWidth>
                My Files
              </Button>
              <Button to={ROUTES.ENCRYPTION_LAB} variant="outline" size="md" icon={FlaskConical} fullWidth>
                Encryption Lab
              </Button>
              <Button to={ROUTES.SECURITY_LOGS} variant="outline" size="md" icon={ScrollText} fullWidth>
                Security Logs
              </Button>
              <Button to={ROUTES.PROFILE} variant="outline" size="md" icon={UserCircle} fullWidth>
                Profile
              </Button>
            </div>

            <div
              style={{
                marginTop: 'auto',
                paddingTop: '0.85rem',
                borderTop: '1px solid rgba(59, 130, 246, 0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                Live Express Health Diagnostics
              </span>
              <Button to={ROUTES.SYSTEM_HEALTH} variant="ghost" size="sm" icon={Activity}>
                Inspect
              </Button>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}

export default DashboardPage;

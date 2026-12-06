import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  FolderLock,
  Lock,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';
import { extractApiErrorMessage } from '../services/apiClient';
import { fetchFiles, uploadFile } from '../services/fileService';
import { formatBytes, formatTimestamp } from '../utils/formatters';

function UploadFilesPage() {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [queuedItems, setQueuedItems] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [vaultFiles, setVaultFiles] = useState([]);
  const [loadingVault, setLoadingVault] = useState(true);

  const refreshVaultList = useCallback(async () => {
    try {
      const files = await fetchFiles();
      setVaultFiles(files);
    } catch {
      // Errors on initial summary load are non-blocking here
    } finally {
      setLoadingVault(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchFiles()
      .then((files) => {
        if (active) setVaultFiles(files);
      })
      .catch(() => {
        // Non-blocking; 401 is handled globally via apiClient interceptor
      })
      .finally(() => {
        if (active) setLoadingVault(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const addFilesToQueue = (fileList) => {
    const incoming = Array.from(fileList || []).map((file, index) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${index}`,
      file,
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      status: file.size === 0 ? 'error' : 'ready',
      progress: 0,
      error: file.size === 0 ? 'Empty (0 B) files cannot be uploaded.' : '',
    }));

    if (incoming.length === 0) return;

    setQueuedItems((prev) => [...prev, ...incoming]);
    setFeedback({ type: '', text: '' });
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (!uploading) {
      addFilesToQueue(event.dataTransfer?.files);
    }
  };

  const handleRemoveItem = (id) => {
    if (uploading) return;
    setQueuedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearQueue = () => {
    if (uploading) return;
    setQueuedItems([]);
    setOverallProgress(0);
    setFeedback({ type: '', text: '' });
  };

  const handleUploadAll = async () => {
    const pendingItems = queuedItems.filter((item) => item.status === 'ready');
    if (pendingItems.length === 0 || uploading) return;

    setUploading(true);
    setOverallProgress(0);
    setFeedback({ type: '', text: '' });

    let successCount = 0;
    let failureCount = 0;
    let lastErrorMessage = '';

    for (let index = 0; index < pendingItems.length; index += 1) {
      const target = pendingItems[index];

      setQueuedItems((prev) =>
        prev.map((item) =>
          item.id === target.id ? { ...item, status: 'uploading', progress: 0, error: '' } : item
        )
      );

      try {
        await uploadFile(target.file, (percent) => {
          setQueuedItems((prev) =>
            prev.map((item) => (item.id === target.id ? { ...item, progress: percent } : item))
          );
          const combined = Math.round(((index + percent / 100) / pendingItems.length) * 100);
          setOverallProgress(combined);
        });

        successCount += 1;
        setQueuedItems((prev) =>
          prev.map((item) =>
            item.id === target.id ? { ...item, status: 'uploaded', progress: 100 } : item
          )
        );
      } catch (error) {
        failureCount += 1;
        const message = await extractApiErrorMessage(error, 'File upload failed.');
        lastErrorMessage = message;
        setQueuedItems((prev) =>
          prev.map((item) =>
            item.id === target.id ? { ...item, status: 'error', progress: 0, error: message } : item
          )
        );
      }
    }

    setOverallProgress(100);
    setUploading(false);

    if (successCount > 0) {
      await refreshVaultList();
    }

    if (failureCount === 0) {
      setFeedback({
        type: 'success',
        text: `${successCount} ${successCount === 1 ? 'file was' : 'files were'} encrypted with AES-256-GCM and stored securely.`,
      });
    } else if (successCount > 0) {
      setFeedback({
        type: 'warning',
        text: `${successCount} file(s) uploaded, ${failureCount} failed: ${lastErrorMessage}`,
      });
    } else {
      setFeedback({
        type: 'danger',
        text: lastErrorMessage || 'Upload failed. Please try again.',
      });
    }
  };

  const readyCount = queuedItems.filter((item) => item.status === 'ready').length;

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">Upload Files</h1>
            <p className="sv-page-subtitle">
              Upload files over HTTPS/Express for AES-256-GCM encryption and isolated vault storage.
            </p>
          </div>
          <Button to={ROUTES.FILES} variant="outline" size="md" icon={FolderLock}>
            View My Files
          </Button>
        </div>

        {feedback.text && (
          <div
            className={`sv-notice ${
              feedback.type === 'success'
                ? 'sv-notice-success'
                : feedback.type === 'warning'
                  ? 'sv-notice-warning'
                  : 'sv-notice-danger'
            }`}
            role={feedback.type === 'danger' ? 'alert' : 'status'}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            ) : (
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="sv-upload-grid">
          {/* Left: Dropzone & Queue */}
          <div className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div
              role="button"
              tabIndex={0}
              className={`sv-dropzone ${isDragging ? 'dragging' : ''}`}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (!uploading && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploading) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                disabled={uploading}
                style={{ display: 'none' }}
                onChange={(e) => {
                  addFilesToQueue(e.target.files);
                  e.target.value = '';
                }}
              />
              <span
                className="sv-icon-box"
                style={{ width: '54px', height: '54px', margin: '0 auto 0.9rem' }}
                aria-hidden="true"
              >
                <UploadCloud size={26} />
              </span>
              <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: '#ffffff' }}>
                Drag &amp; drop files here, or click to browse
              </h2>
              <p style={{ marginTop: '0.4rem', fontSize: '0.84rem', color: '#94a3b8' }}>
                Files are encrypted in server memory with AES-256-GCM before being written to disk
              </p>
            </div>

            {/* Queued Files */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#ffffff' }}>
                  Upload Queue ({queuedItems.length})
                </h3>
                {queuedItems.length > 0 && !uploading && (
                  <Button variant="ghost" size="sm" onClick={handleClearQueue}>
                    Clear All
                  </Button>
                )}
              </div>

              {queuedItems.length === 0 ? (
                <div
                  style={{
                    padding: '1.1rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(59, 130, 246, 0.14)',
                    background: 'rgba(5, 11, 24, 0.5)',
                    fontSize: '0.84rem',
                    color: '#94a3b8',
                    textAlign: 'center',
                  }}
                >
                  No files queued yet. Drop files above or click to select from your device.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {queuedItems.map((item) => (
                    <div key={item.id} className="sv-activity-item" style={{ flexWrap: 'wrap' }}>
                      <div className="sv-activity-left" style={{ flex: '1 1 220px' }}>
                        <span className="sv-icon-box" aria-hidden="true">
                          <FileUp size={16} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            className="sv-activity-title"
                            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {item.name}
                          </div>
                          <div className="sv-activity-sub">
                            {formatBytes(item.size)} • {item.type}
                          </div>
                          {item.error && (
                            <div style={{ fontSize: '0.76rem', color: '#fb7185', marginTop: '0.2rem' }}>
                              {item.error}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        {item.status === 'ready' && <StatusBadge label="Ready" tone="blue" />}
                        {item.status === 'uploading' && (
                          <StatusBadge label={`Uploading ${item.progress}%`} tone="amber" />
                        )}
                        {item.status === 'uploaded' && (
                          <StatusBadge label="Encrypted" tone="emerald" />
                        )}
                        {item.status === 'error' && <StatusBadge label="Failed" tone="rose" />}

                        {!uploading && (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Trash2}
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Overall Progress Bar */}
            <div
              style={{
                padding: '1rem',
                borderRadius: '12px',
                background: 'rgba(5, 11, 24, 0.6)',
                border: '1px solid rgba(59, 130, 246, 0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.7rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#ffffff' }}>
                  Upload Progress
                </span>
                <span className="sv-mono" style={{ fontSize: '0.82rem', color: '#38bdf8' }}>
                  {overallProgress}%
                </span>
              </div>

              <div
                className="sv-progress-track"
                role="progressbar"
                aria-valuenow={overallProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="sv-progress-fill" style={{ width: `${overallProgress}%` }} />
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                }}
              >
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  {uploading
                    ? 'Uploading and encrypting queued files...'
                    : readyCount > 0
                      ? `${readyCount} file(s) ready to encrypt and upload.`
                      : 'Add one or more files to start uploading.'}
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  icon={UploadCloud}
                  disabled={readyCount === 0 || uploading}
                  onClick={handleUploadAll}
                >
                  {uploading ? 'Uploading...' : 'Encrypt & Upload'}
                </Button>
              </div>
            </div>
          </div>

          {/* Right: Active Encryption Pipeline & Vault Summary */}
          <aside className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                Encryption Pipeline
              </h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                Active protections applied to every uploaded file
              </p>
            </div>

            <div className="sv-panel-list">
              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <ShieldCheck size={17} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>
                      1. JWT Cookie Auth
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                      Owner bound to authenticated user
                    </div>
                  </div>
                </div>
                <StatusBadge label="Active" tone="emerald" />
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <Lock size={17} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>
                      2. AES-256-GCM
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                      Unique 12-byte IV &amp; 16-byte auth tag
                    </div>
                  </div>
                </div>
                <StatusBadge label="Active" tone="emerald" />
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <FolderLock size={17} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>
                      3. Isolated Storage
                    </div>
                    <div className="sv-mono" style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      Ciphertext only • random UUID
                    </div>
                  </div>
                </div>
                <StatusBadge label="Active" tone="blue" />
              </div>
            </div>

            <div
              style={{
                marginTop: '0.35rem',
                paddingTop: '1rem',
                borderTop: '1px solid rgba(59, 130, 246, 0.16)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#ffffff' }}>
                  Recent Vault Files
                </span>
                <StatusBadge
                  label={loadingVault ? 'Loading...' : `${vaultFiles.length} Stored`}
                  tone="blue"
                />
              </div>

              {!loadingVault && vaultFiles.length === 0 && (
                <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Your vault has no encrypted files yet.
                </p>
              )}

              {!loadingVault && vaultFiles.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {vaultFiles.slice(0, 3).map((file) => (
                    <div
                      key={file.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        fontSize: '0.78rem',
                        padding: '0.55rem 0.7rem',
                        borderRadius: '8px',
                        background: 'rgba(5, 11, 24, 0.5)',
                        border: '1px solid rgba(59, 130, 246, 0.12)',
                      }}
                    >
                      <span
                        style={{
                          color: '#e2e8f0',
                          fontWeight: 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {file.originalFilename}
                      </span>
                      <span className="sv-mono" style={{ color: '#94a3b8', flexShrink: 0 }}>
                        {formatBytes(file.size)} • {formatTimestamp(file.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default UploadFilesPage;

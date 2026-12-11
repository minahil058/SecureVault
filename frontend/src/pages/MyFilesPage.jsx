import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FolderLock,
  Image,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';
import { extractApiErrorMessage } from '../services/apiClient';
import { deleteFile, downloadEncryptedFile, downloadFile, fetchFiles } from '../services/fileService';
import { formatBytes, formatTimestamp } from '../utils/formatters';

const pickFileIcon = (mimeType = '') => {
  if (mimeType.startsWith('image/')) return Image;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType.includes('csv')) {
    return FileSpreadsheet;
  }
  if (mimeType.includes('json') || mimeType.includes('javascript') || mimeType.includes('xml')) {
    return FileCode2;
  }
  return FileText;
};

function MyFilesPage() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [downloadingId, setDownloadingId] = useState('');
  const [downloadingEncryptedId, setDownloadingEncryptedId] = useState('');
  const [pendingDeleteFile, setPendingDeleteFile] = useState(null);
  const [deletingId, setDeletingId] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await fetchFiles();
      setFiles(list);
    } catch (error) {
      const message = await extractApiErrorMessage(error, 'Failed to load your encrypted files.');
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchFiles()
      .then((list) => {
        if (!active) return;
        setFiles(list);
        setLoadError('');
      })
      .catch(async (error) => {
        if (!active) return;
        const message = await extractApiErrorMessage(error, 'Failed to load your encrypted files.');
        if (active) setLoadError(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredFiles = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return files;
    return files.filter(
      (file) =>
        file.originalFilename?.toLowerCase().includes(normalized) ||
        file.mimeType?.toLowerCase().includes(normalized)
    );
  }, [files, searchQuery]);

  const handleDownload = async (file) => {
    if (downloadingId) return;

    setDownloadingId(file.id);
    setFeedback({ type: '', text: '' });

    let objectUrl = '';
    try {
      const blob = await downloadFile(file.id);
      objectUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.originalFilename || 'decrypted-file';
      document.body.appendChild(link);
      link.click();
      link.remove();

      setFeedback({
        type: 'success',
        text: `Decrypted and downloaded "${file.originalFilename}" successfully.`,
      });
    } catch (error) {
      const message = await extractApiErrorMessage(
        error,
        `Failed to decrypt and download "${file.originalFilename}".`
      );
      setFeedback({ type: 'danger', text: message });
    } finally {
      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
      setDownloadingId('');
    }
  };

  const handleDownloadEncrypted = async (file) => {
    if (downloadingEncryptedId) return;

    setDownloadingEncryptedId(file.id);
    setFeedback({ type: '', text: '' });

    let objectUrl = '';
    try {
      const blob = await downloadEncryptedFile(file.id);
      objectUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${file.originalFilename}.enc`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      setFeedback({
        type: 'success',
        text: `Encrypted file "${file.originalFilename}.enc" downloaded successfully.` +
          ` Store the IV and auth tag headers from the response for decryption.`,
      });
    } catch (error) {
      const message = await extractApiErrorMessage(
        error,
        `Failed to download encrypted file "${file.originalFilename}".`
      );
      setFeedback({ type: 'danger', text: message });
    } finally {
      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
      setDownloadingEncryptedId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteFile || deletingId) return;

    const target = pendingDeleteFile;
    setDeletingId(target.id);
    setFeedback({ type: '', text: '' });

    try {
      await deleteFile(target.id);
      setPendingDeleteFile(null);
      await loadFiles();
      setFeedback({
        type: 'success',
        text: `Permanently deleted "${target.originalFilename}" from encrypted storage.`,
      });
    } catch (error) {
      const message = await extractApiErrorMessage(
        error,
        `Failed to delete "${target.originalFilename}".`
      );
      setFeedback({ type: 'danger', text: message });
    } finally {
      setDeletingId('');
    }
  };

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">My Files</h1>
            <p className="sv-page-subtitle">
              Your AES-256-GCM encrypted files stored in private vault storage.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            <Button
              variant="outline"
              size="md"
              icon={RefreshCw}
              disabled={loading}
              onClick={loadFiles}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </Button>
            <Button to={ROUTES.UPLOAD} variant="primary" size="md" icon={UploadCloud}>
              Upload Files
            </Button>
          </div>
        </div>

        {feedback.text && (
          <div
            className={`sv-notice ${
              feedback.type === 'success' ? 'sv-notice-success' : 'sv-notice-danger'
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

        {pendingDeleteFile && (
          <div
            className="sv-notice sv-notice-danger"
            role="alertdialog"
            aria-label="Confirm file deletion"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', flex: '1 1 320px' }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>
                Permanently delete <strong>{pendingDeleteFile.originalFilename}</strong>? This
                removes both the encrypted payload on disk and its MongoDB record.
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(deletingId)}
                onClick={() => setPendingDeleteFile(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                disabled={Boolean(deletingId)}
                onClick={handleConfirmDelete}
              >
                {deletingId ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        )}

        {loadError && (
          <div className="sv-notice sv-notice-danger" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={loadFiles}>
              Retry
            </Button>
          </div>
        )}

        <div className="sv-card">
          <div className="sv-toolbar" style={{ marginBottom: '1.15rem' }}>
            <div
              className="sv-input-wrap"
              style={{ minWidth: '250px', flex: '1 1 260px', maxWidth: '380px' }}
            >
              <Search size={16} className="sv-input-icon" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search files by name or MIME type..."
                className="sv-input sv-input-with-icon"
              />
            </div>
            <StatusBadge
              label={`${filteredFiles.length} ${filteredFiles.length === 1 ? 'File' : 'Files'}`}
              tone={filteredFiles.length > 0 ? 'blue' : 'slate'}
            />
          </div>

          {loading ? (
            <div className="sv-empty-state">
              <span className="sv-icon-box" aria-hidden="true">
                <Loader2 size={24} className="sv-spin" />
              </span>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                Loading Encrypted Vault
              </h2>
              <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                Fetching your file metadata from the SecureVault API...
              </p>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="sv-empty-state">
              <span
                className="sv-icon-box"
                style={{ width: '56px', height: '56px' }}
                aria-hidden="true"
              >
                <FolderLock size={26} />
              </span>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#ffffff' }}>
                {files.length === 0 ? 'Your Vault Is Currently Empty' : 'No Matching Files Found'}
              </h2>
              <p style={{ maxWidth: '430px', fontSize: '0.88rem', color: '#94a3b8' }}>
                {files.length === 0
                  ? 'Upload your first file to encrypt it with AES-256-GCM and store it securely in your vault.'
                  : 'Try clearing your search query to view all uploaded files.'}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.35rem' }}>
                <Button to={ROUTES.UPLOAD} variant="primary" size="md" icon={UploadCloud}>
                  Upload Files
                </Button>
                {files.length > 0 && (
                  <Button variant="outline" size="md" onClick={() => setSearchQuery('')}>
                    Clear Search
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="sv-table-wrap">
              <table className="sv-table">
                <thead>
                  <tr>
                    <th>Original Filename</th>
                    <th>MIME Type</th>
                    <th>Size</th>
                    <th>Upload Date</th>
                    <th>Encryption</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFiles.map((file) => {
                    const FileIcon = pickFileIcon(file.mimeType);
                    const isDownloading = downloadingId === file.id;
                    const isDownloadingEncrypted = downloadingEncryptedId === file.id;
                    const isDeleting = deletingId === file.id;

                    return (
                      <tr key={file.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <FileIcon size={17} color="#38bdf8" aria-hidden="true" />
                            <span style={{ fontWeight: 600, color: '#ffffff' }}>
                              {file.originalFilename}
                            </span>
                          </div>
                        </td>
                        <td className="sv-mono" style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                          {file.mimeType}
                        </td>
                        <td className="sv-mono" style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                          {formatBytes(file.size)}
                        </td>
                        <td style={{ color: '#94a3b8', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                          {formatTimestamp(file.createdAt)}
                        </td>
                        <td>
                          <StatusBadge label="AES-256-GCM" tone="emerald" />
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Download}
                              disabled={Boolean(downloadingId) || Boolean(deletingId)}
                              onClick={() => handleDownload(file)}
                            >
  {isDownloading ? 'Decrypting...' : 'Download'}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              icon={FileCode2}
                              disabled={Boolean(downloadingEncryptedId) || Boolean(deletingId)}
                              onClick={() => handleDownloadEncrypted(file)}
                            >
                              {isDownloadingEncrypted ? 'Downloading Encrypted...' : 'Download Encrypted'}
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              icon={Trash2}
                              disabled={Boolean(downloadingId) || Boolean(downloadingEncryptedId) || Boolean(deletingId)}
                              onClick={() => {
                                setFeedback({ type: '', text: '' });
                                setPendingDeleteFile(file);
                              }}
                            >
                              {isDeleting ? 'Deleting...' : 'Delete'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export default MyFilesPage;

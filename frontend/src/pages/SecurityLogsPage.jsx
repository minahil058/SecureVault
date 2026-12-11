import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, ScrollText, Search } from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { extractApiErrorMessage } from '../services/apiClient';
import { fetchMyAuditLogs } from '../services/auditLogService';

const LOG_CATEGORIES = ['All', 'System', 'File Access', 'Auth'];

const EVENT_CATEGORY_MAP = {
  USER_REGISTRATION: 'Auth',
  USER_LOGIN: 'Auth',
  USER_LOGOUT: 'Auth',
  FILE_UPLOAD: 'File Access',
  FILE_DOWNLOAD_ORIGINAL: 'File Access',
  FILE_DOWNLOAD_ENCRYPTED: 'File Access',
  FILE_DELETE: 'File Access',
  FILE_INTEGRITY_FAILURE: 'System',
  CSRF_REJECTION: 'System',
};

const EVENT_SEVERITY_MAP = {
  USER_REGISTRATION: { label: 'Info', tone: 'blue' },
  USER_LOGIN: { label: 'Info', tone: 'blue' },
  USER_LOGOUT: { label: 'Info', tone: 'blue' },
  FILE_UPLOAD: { label: 'Info', tone: 'blue' },
  FILE_DOWNLOAD_ORIGINAL: { label: 'Info', tone: 'blue' },
  FILE_DOWNLOAD_ENCRYPTED: { label: 'Info', tone: 'blue' },
  FILE_DELETE: { label: 'Warning', tone: 'rose' },
  FILE_INTEGRITY_FAILURE: { label: 'Critical', tone: 'rose' },
  CSRF_REJECTION: { label: 'Critical', tone: 'rose' },
};

function SecurityLogsPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetchMyAuditLogs();
      setLogs(response?.data?.logs || []);
    } catch (error) {
      const message = await extractApiErrorMessage(error, 'Failed to load security logs.');
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const response = await fetchMyAuditLogs();
        if (active) setLogs(response?.data?.logs || []);
      } catch (error) {
        if (active) {
          const message = await extractApiErrorMessage(error, 'Failed to load security logs.');
          setLoadError(message);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const filteredLogs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return logs.filter((log) => {
      const category = EVENT_CATEGORY_MAP[log.eventType] || 'System';
      const matchesCategory =
        selectedCategory === 'All' || category === selectedCategory;
      const matchesQuery =
        !normalized ||
        log.eventType.toLowerCase().includes(normalized) ||
        (log.safeMetadata?.action || '').toLowerCase().includes(normalized) ||
        (log.email || '').toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [logs, selectedCategory, query]);

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">Security Logs</h1>
            <p className="sv-page-subtitle">
              Persistent audit trail for authentication, file access, and security events.
            </p>
          </div>
          <StatusBadge label="MongoDB Audit Log" tone="blue" />
        </div>

        {loadError && (
          <div className="sv-notice sv-notice-danger" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={loadLogs}>
              Retry
            </Button>
          </div>
        )}

        <div className="sv-card">
          <div className="sv-toolbar" style={{ marginBottom: '1.15rem' }}>
            <div className="sv-toolbar-group">
              {LOG_CATEGORIES.map((category) => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </Button>
              ))}
            </div>

            <div className="sv-input-wrap" style={{ minWidth: '230px', maxWidth: '320px', flex: '1 1 240px' }}>
              <Search size={16} className="sv-input-icon" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter events or actors..."
                className="sv-input sv-input-with-icon"
              />
            </div>
          </div>

          {loading ? (
            <div className="sv-empty-state">
              <span className="sv-icon-box" aria-hidden="true">
                <ScrollText size={22} />
              </span>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                Loading Security Logs
              </h2>
              <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                Fetching audit records from SecureVault API...
              </p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="sv-empty-state">
              <span className="sv-icon-box" aria-hidden="true">
                <ScrollText size={22} />
              </span>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                No Matching Log Entries
              </h2>
              <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                Adjust the category filter or search query to view audit records.
              </p>
            </div>
          ) : (
            <div className="sv-table-wrap">
              <table className="sv-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Category</th>
                    <th>Event</th>
                    <th>Actor / Source</th>
                    <th>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => {
                    const category = EVENT_CATEGORY_MAP[log.eventType] || 'System';
                    const severity = EVENT_SEVERITY_MAP[log.eventType] || { label: 'Info', tone: 'slate' };
                    const actor = log.email || 'System';
                    const details = log.safeMetadata?.action || 'Security event recorded';
                    return (
                      <tr key={log.id}>
                        <td className="sv-mono" style={{ fontSize: '0.78rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td>
                          <StatusBadge label={category} tone="slate" />
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#ffffff' }}>{log.eventType}</div>
                          <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                            {details}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.84rem', color: '#e2e8f0' }}>{actor}</div>
                        </td>
                        <td>
                          <StatusBadge label={severity.label} tone={severity.tone} />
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

export default SecurityLogsPage;

import { useMemo, useState } from 'react';
import { Info, ScrollText, Search } from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { PREVIEW_SECURITY_LOGS } from '../data/previewData';

const LOG_CATEGORIES = ['All', 'System', 'File Access', 'Auth'];

function SecurityLogsPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');

  const filteredLogs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return PREVIEW_SECURITY_LOGS.filter((log) => {
      const matchesCategory =
        selectedCategory === 'All' || log.category === selectedCategory;
      const matchesQuery =
        !normalized ||
        log.event.toLowerCase().includes(normalized) ||
        log.details.toLowerCase().includes(normalized) ||
        log.actor.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [selectedCategory, query]);

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">Security Logs</h1>
            <p className="sv-page-subtitle">
              Audit trail view for authentication, file access, and backend system checks.
            </p>
          </div>
          <StatusBadge label="Sample Audit Preview" tone="blue" />
        </div>

        <div className="sv-notice sv-notice-info">
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>
            Log entries shown below are frontend sample records illustrating how security events
            will be presented once MongoDB audit logging is implemented.
          </span>
        </div>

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

          {filteredLogs.length === 0 ? (
            <div className="sv-empty-state">
              <span className="sv-icon-box" aria-hidden="true">
                <ScrollText size={22} />
              </span>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff' }}>
                No Matching Log Entries
              </h2>
              <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                Adjust the category filter or search query to inspect sample logs.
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
                  {filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="sv-mono" style={{ fontSize: '0.78rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                        {log.timestamp}
                      </td>
                      <td>
                        <StatusBadge label={log.category} tone="slate" />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#ffffff' }}>{log.event}</div>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                          {log.details}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.84rem', color: '#e2e8f0' }}>{log.actor}</div>
                        <div className="sv-mono" style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {log.source}
                        </div>
                      </td>
                      <td>
                        <StatusBadge label={log.severity} tone={log.tone} />
                      </td>
                    </tr>
                  ))}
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

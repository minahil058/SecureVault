import { useCallback, useEffect, useState } from 'react';
import { Activity, Database, Info, RefreshCw, Server } from 'lucide-react';
import Button from '../components/Button';
import DashboardLayout from '../components/DashboardLayout';
import StatCard from '../components/StatCard';
import { fetchHealthStatus } from '../services/healthService';
import { formatTimestamp, formatUptime } from '../utils/formatters';

function SystemHealthPage() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchHealthStatus();
      setHealth(result?.data || null);
    } catch (err) {
      setHealth(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to reach the SecureVault backend API.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchHealthStatus()
      .then((result) => {
        if (!active) return;
        setHealth(result?.data || null);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setHealth(null);
        setError(
          err.response?.data?.message ||
            err.message ||
            'Unable to reach the SecureVault backend API.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const dbStatus = health?.database?.status || 'unknown';
  const dbTone =
    dbStatus === 'connected' ? 'emerald' : dbStatus === 'disconnected' ? 'amber' : 'slate';

  return (
    <DashboardLayout>
      <div className="sv-page-stack">
        <div className="sv-page-header">
          <div>
            <h1 className="sv-page-title">System Health Monitor</h1>
            <p className="sv-page-subtitle">
              Live diagnostics fetched from Express <code className="sv-mono">GET /api/health</code>.
            </p>
          </div>
          <Button
            variant="secondary"
            size="md"
            icon={RefreshCw}
            disabled={loading}
            onClick={handleRefresh}
          >
            {loading ? 'Checking...' : 'Refresh Status'}
          </Button>
        </div>

        {error && (
          <div className="sv-notice sv-notice-danger">
            <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <div>
              <strong>Backend API Unreachable:</strong> {error}. Make sure the Express backend is
              running on port <code className="sv-mono">5000</code>.
            </div>
          </div>
        )}

        {!error && health && (
          <section className="sv-stats-grid-3">
            <StatCard
              label="API Service"
              value={health.service}
              meta={`Environment: ${health.environment}`}
              icon={Server}
              badgeLabel={`Status: ${health.status}`}
              badgeTone="emerald"
            />
            <StatCard
              label="MongoDB Connection"
              value={dbStatus}
              meta={health.database?.configured ? 'MONGO_URI configured' : 'MONGO_URI not set'}
              icon={Database}
              badgeLabel={health.database?.configured ? 'Configured' : 'Unconfigured'}
              badgeTone={dbTone}
            />
            <StatCard
              label="Server Uptime"
              value={formatUptime(health.uptimeSeconds)}
              meta={`Checked: ${formatTimestamp(health.timestamp)}`}
              icon={Activity}
              badgeLabel="Live"
              badgeTone="blue"
            />
          </section>
        )}

        {loading && !health && !error && (
          <div className="sv-card" style={{ color: '#cbd5e1', fontSize: '0.9rem' }}>
            Querying backend health endpoint...
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default SystemHealthPage;

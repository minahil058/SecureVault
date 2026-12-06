import {
  Activity,
  ArrowRight,
  Database,
  FileCheck2,
  FolderLock,
  KeyRound,
  Lock,
  ScrollText,
  Shield,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import Button from '../components/Button';
import PublicLayout from '../components/PublicLayout';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';

const SECURITY_FEATURES = [
  {
    title: 'Non-Public Storage Isolation',
    description:
      'Uploaded files are routed to a restricted backend storage directory outside static web roots so raw payloads are never directly served via URL.',
    status: 'Directory Isolated',
    tone: 'blue',
    icon: FolderLock,
  },
  {
    title: 'Authenticated Encryption Pipeline',
    description:
      'Each uploaded file is sealed with AES-256-GCM using a unique 12-byte IV before it is written to the private storage directory, so payloads are never persisted in plaintext.',
    status: 'Active Encryption',
    tone: 'blue',
    icon: Lock,
  },
  {
    title: 'Ownership-Based Access Control',
    description:
      'Cookie-based JWT sessions identify the caller, and every list, download, and delete request is scoped to files owned by that authenticated user.',
    status: 'Enforced Per Request',
    tone: 'blue',
    icon: KeyRound,
  },
  {
    title: 'GCM Integrity Verification',
    description:
      'AES-256-GCM authentication tags are verified during decryption, so tampered ciphertext, IVs, or tags are rejected instead of silently returned.',
    status: 'Tamper Detection',
    tone: 'blue',
    icon: FileCheck2,
  },
  {
    title: 'Security Audit Trail',
    description:
      'Sample-data Security Logs interface illustrating the planned audit view; authentication and file events are not yet persisted by the backend.',
    status: 'Sample Data',
    tone: 'blue',
    icon: ScrollText,
  },
  {
    title: 'Live API Health Diagnostics',
    description:
      'Real-time Express health endpoint monitoring service uptime, runtime environment, and MongoDB connection state.',
    status: 'Active Endpoint',
    tone: 'emerald',
    icon: Activity,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Authenticate Session',
    description:
      'Verify user identity via the Access Portal before issuing an authorized workspace session.',
  },
  {
    step: '02',
    title: 'Stage & Encrypt File',
    description:
      'Select files through the drag-and-drop vault uploader, then seal each payload with AES-256-GCM before persistence.',
  },
  {
    step: '03',
    title: 'Isolate in Private Vault',
    description:
      'Persist encrypted blobs in non-public server storage while indexing metadata in MongoDB.',
  },
  {
    step: '04',
    title: 'Verify & Audit Access',
    description:
      'Validate GCM authentication tags on retrieval; the Security Logs interface demonstrates the planned audit view with sample data.',
  },
];

function HomePage() {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="sv-hero">
        <div className="sv-container sv-hero-grid">
          <div>
            <StatusBadge label="SecureVault • Semester Project Foundation" tone="blue" />
            <h1 className="sv-hero-title">
              Confidential File Storage Engineered with{' '}
              <span className="sv-hero-highlight">Defense-in-Depth</span>
            </h1>
            <p className="sv-hero-lead">
              SecureVault is a full-stack React, Express, and MongoDB platform built to store,
              organize, and protect sensitive files inside isolated server storage—without exposing
              raw assets or relying on simulated security claims.
            </p>

            <div className="sv-hero-cta">
              <Button to={ROUTES.DASHBOARD} variant="primary" size="lg" icon={ArrowRight}>
                Open Dashboard
              </Button>
              <Button to={ROUTES.REGISTER} variant="secondary" size="lg" icon={ShieldCheck}>
                Create Account
              </Button>
              <Button to={ROUTES.SYSTEM_HEALTH} variant="outline" size="lg" icon={Activity}>
                API Health
              </Button>
            </div>

            <div className="sv-hero-meta">
              <span className="sv-hero-meta-item">
                <Shield size={15} color="#38bdf8" aria-hidden="true" />
                Zero Hardcoded Secrets
              </span>
              <span className="sv-hero-meta-item">
                <FolderLock size={15} color="#38bdf8" aria-hidden="true" />
                Private Server Storage Path
              </span>
              <span className="sv-hero-meta-item">
                <Database size={15} color="#38bdf8" aria-hidden="true" />
                MongoDB + Express REST API
              </span>
            </div>
          </div>

          {/* Right Architecture Overview Card */}
          <aside className="sv-hero-panel" aria-label="Security architecture status overview">
            <div className="sv-hero-panel-header">
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#ffffff' }}>
                  Vault Architecture Blueprint
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Current milestone implementation status
                </div>
              </div>
              <StatusBadge label="Live Services" tone="emerald" />
            </div>

            <div className="sv-panel-list">
              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <Activity size={18} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
                      Express Health API
                    </div>
                    <div className="sv-mono" style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      GET /api/health
                    </div>
                  </div>
                </div>
                <StatusBadge label="Operational" tone="emerald" />
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <FolderLock size={18} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
                      Private File Directory
                    </div>
                    <div className="sv-mono" style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      backend/storage (non-public)
                    </div>
                  </div>
                </div>
                <StatusBadge label="Isolated" tone="blue" />
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <UploadCloud size={18} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
                      Vault Workspace &amp; Upload UI
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      Dashboard, Files, Logs, Profile
                    </div>
                  </div>
                </div>
                <StatusBadge label="Operational" tone="emerald" />
              </div>

              <div className="sv-panel-row">
                <div className="sv-panel-row-left">
                  <span className="sv-icon-box" aria-hidden="true">
                    <Lock size={18} />
                  </span>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
                      Encryption &amp; Auth Services
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      AES-256-GCM + cookie JWT sessions
                    </div>
                  </div>
                </div>
                <StatusBadge label="Active" tone="emerald" />
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Security Features Section */}
      <section className="sv-section" id="security-features">
        <div className="sv-container">
          <div className="sv-section-header">
            <StatusBadge label="Security Architecture" tone="blue" />
            <h2 className="sv-section-title">Designed Around Verifiable Protection Layers</h2>
            <p className="sv-section-subtitle">
              Encryption, authentication, ownership checks, and integrity validation are implemented;
              the Security Logs view remains a sample-data preview.
            </p>
          </div>

          <div className="sv-features-grid">
            {SECURITY_FEATURES.map(({ title, description, status, tone, icon: Icon }) => (
              <article key={title} className="sv-card sv-card-hover">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="sv-icon-box" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <StatusBadge label={status} tone={tone} />
                </div>
                <h3 className="sv-feature-title">{title}</h3>
                <p className="sv-feature-desc">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="sv-section" id="how-it-works">
        <div className="sv-container">
          <div className="sv-section-header">
            <StatusBadge label="Workflow" tone="blue" />
            <h2 className="sv-section-title">How SecureVault Works</h2>
            <p className="sv-section-subtitle">
              A four-stage pipeline separating user identity, cryptographic processing, and private
              object storage.
            </p>
          </div>

          <div className="sv-steps-grid">
            {WORKFLOW_STEPS.map(({ step, title, description }) => (
              <article key={step} className="sv-card sv-card-hover">
                <div className="sv-step-num">STEP {step}</div>
                <h3 className="sv-feature-title" style={{ marginTop: 0 }}>
                  {title}
                </h3>
                <p className="sv-feature-desc">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action Banner */}
      <section className="sv-section" style={{ paddingTop: '1.5rem' }}>
        <div className="sv-container">
          <div className="sv-cta-banner">
            <div style={{ maxWidth: '600px' }}>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#ffffff' }}>
                Explore the SecureVault Workspace
              </h2>
              <p style={{ marginTop: '0.45rem', fontSize: '0.92rem', color: '#cbd5e1' }}>
                Inspect the dashboard statistics, file table and empty state, drag-and-drop upload
                interface, security logs, profile settings, and live backend health monitor.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <Button to={ROUTES.DASHBOARD} variant="primary" size="md" icon={ArrowRight}>
                Go to Dashboard
              </Button>
              <Button to={ROUTES.LOGIN} variant="outline" size="md">
                Open Login Page
              </Button>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export default HomePage;

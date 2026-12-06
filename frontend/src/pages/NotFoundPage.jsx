import { ArrowLeft, ShieldQuestion } from 'lucide-react';
import Button from '../components/Button';
import PublicLayout from '../components/PublicLayout';
import { ROUTES } from '../config/routes';

function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="sv-auth-wrapper">
        <div className="sv-card sv-empty-state" style={{ maxWidth: '480px', width: '100%' }}>
          <span
            className="sv-icon-box"
            style={{ width: '56px', height: '56px' }}
            aria-hidden="true"
          >
            <ShieldQuestion size={26} />
          </span>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#ffffff' }}>
            404 — Page Not Found
          </h1>
          <p style={{ fontSize: '0.9rem', color: '#94a3b8' }}>
            The requested SecureVault route does not exist or has been moved.
          </p>
          <Button to={ROUTES.HOME} variant="primary" size="md" icon={ArrowLeft}>
            Return to Home
          </Button>
        </div>
      </div>
    </PublicLayout>
  );
}

export default NotFoundPage;

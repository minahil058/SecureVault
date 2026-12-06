import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';
import PublicLayout from './PublicLayout';

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <PublicLayout>
        <div className="sv-auth-wrapper">
          <div className="sv-card sv-empty-state" style={{ maxWidth: '420px', width: '100%' }}>
            <span className="sv-icon-box" aria-hidden="true">
              <Loader2 size={22} className="sv-spin" />
            </span>
            <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#ffffff' }}>
              Verifying Session
            </h1>
            <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
              Checking your authenticated SecureVault session...
            </p>
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  return children;
}

export default ProtectedRoute;

import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import Button from '../components/Button';
import PublicLayout from '../components/PublicLayout';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';

function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const redirectTo = location.state?.from?.pathname || ROUTES.DASHBOARD;

  if (!isLoading && isAuthenticated && !successMsg) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const response = await login({ email: email.trim(), password });
      setSuccessMsg(response?.message || 'Signed in successfully. Redirecting...');
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message ||
          'Unable to sign in. Please verify your credentials and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="sv-auth-wrapper">
        <div className="sv-card sv-auth-card">
          <div className="sv-auth-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <span className="sv-icon-box" aria-hidden="true">
                <KeyRound size={20} />
              </span>
              <div>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#ffffff' }}>
                  Sign In to SecureVault
                </h1>
                <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Access your encrypted storage workspace
                </p>
              </div>
            </div>
            <StatusBadge label="HTTP-Only Cookie" tone="emerald" />
          </div>

          <div className="sv-notice sv-notice-info">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>
              {location.state?.from
                ? 'Please sign in to access your protected SecureVault workspace.'
                : 'Your session is authenticated using a signed JWT stored in an HTTP-only cookie.'}
            </span>
          </div>

          {errorMsg && (
            <div className="sv-notice sv-notice-danger" style={{ marginTop: '0.9rem' }} role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="sv-notice sv-notice-success" style={{ marginTop: '0.9rem' }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <form className="sv-auth-form" onSubmit={handleSubmit}>
            <div className="sv-field">
              <label htmlFor="login-email" className="sv-label">
                Email Address
              </label>
              <div className="sv-input-wrap">
                <Mail size={16} className="sv-input-icon" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="sv-input sv-input-with-icon"
                />
              </div>
            </div>

            <div className="sv-field">
              <label htmlFor="login-password" className="sv-label">
                Password
              </label>
              <div className="sv-input-wrap">
                <Lock size={16} className="sv-input-icon" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="sv-input sv-input-with-icon sv-input-with-action"
                />
                <button
                  type="button"
                  className="sv-input-action"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              icon={KeyRound}
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <div className="sv-auth-footer">
            <span>Need an account?</span>
            <Link to={ROUTES.REGISTER} className="sv-link-accent">
              Create an Account
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default LoginPage;

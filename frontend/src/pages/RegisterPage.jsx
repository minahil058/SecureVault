import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import Button from '../components/Button';
import PublicLayout from '../components/PublicLayout';
import StatusBadge from '../components/StatusBadge';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';

function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const passwordsMatch = !confirmPassword || password === confirmPassword;

  if (!isLoading && isAuthenticated && feedback.type !== 'success') {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback({ type: '', text: '' });

    if (fullName.trim().length < 2) {
      setFeedback({
        type: 'danger',
        text: 'Full name must be at least 2 characters.',
      });
      return;
    }

    if (password.length < 8) {
      setFeedback({
        type: 'danger',
        text: 'Password must be at least 8 characters long.',
      });
      return;
    }

    if (password !== confirmPassword) {
      setFeedback({
        type: 'danger',
        text: 'Passwords do not match. Please verify both password fields.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await register({
        name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setFeedback({
        type: 'success',
        text: response?.message || 'Account created successfully! Redirecting to dashboard...',
      });
      navigate(ROUTES.DASHBOARD, { replace: true });
    } catch (error) {
      setFeedback({
        type: 'danger',
        text:
          error.response?.data?.message ||
          'Registration failed. Please check your details and try again.',
      });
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
                <UserPlus size={20} />
              </span>
              <div>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#ffffff' }}>
                  Create SecureVault Account
                </h1>
                <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Register for private encrypted storage
                </p>
              </div>
            </div>
            <StatusBadge label="bcrypt + JWT" tone="emerald" />
          </div>

          <div className="sv-notice sv-notice-info">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>
              Passwords are salted and hashed with <code className="sv-mono">bcryptjs</code> before
              storage in MongoDB. Sessions use HTTP-only cookies.
            </span>
          </div>

          {feedback.text && (
            <div
              className={`sv-notice ${
                feedback.type === 'danger' ? 'sv-notice-danger' : 'sv-notice-success'
              }`}
              style={{ marginTop: '0.9rem' }}
              role={feedback.type === 'danger' ? 'alert' : 'status'}
            >
              {feedback.type === 'danger' ? (
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form className="sv-auth-form" onSubmit={handleSubmit}>
            <div className="sv-field">
              <label htmlFor="register-name" className="sv-label">
                Full Name
              </label>
              <div className="sv-input-wrap">
                <User size={16} className="sv-input-icon" aria-hidden="true" />
                <input
                  id="register-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Amina Tariq"
                  className="sv-input sv-input-with-icon"
                />
              </div>
            </div>

            <div className="sv-field">
              <label htmlFor="register-email" className="sv-label">
                Email Address
              </label>
              <div className="sv-input-wrap">
                <Mail size={16} className="sv-input-icon" aria-hidden="true" />
                <input
                  id="register-email"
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
              <label htmlFor="register-password" className="sv-label">
                Password
              </label>
              <div className="sv-input-wrap">
                <Lock size={16} className="sv-input-icon" aria-hidden="true" />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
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

            <div className="sv-field">
              <label htmlFor="register-confirm" className="sv-label">
                Confirm Password
              </label>
              <div className="sv-input-wrap">
                <Lock size={16} className="sv-input-icon" aria-hidden="true" />
                <input
                  id="register-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="sv-input sv-input-with-icon"
                />
              </div>
              {!passwordsMatch && (
                <span style={{ fontSize: '0.76rem', color: '#fb7185' }}>
                  Passwords do not match.
                </span>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              icon={UserPlus}
              disabled={submitting}
            >
              {submitting ? 'Creating Account...' : 'Create Account'}
            </Button>
          </form>

          <div className="sv-auth-footer">
            <span>Already have an account?</span>
            <Link to={ROUTES.LOGIN} className="sv-link-accent">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default RegisterPage;

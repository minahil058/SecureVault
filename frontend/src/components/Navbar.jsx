import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  FlaskConical,
  FolderLock,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Shield,
  UploadCloud,
  UserCircle,
  UserPlus,
  X,
} from 'lucide-react';
import { ROUTES } from '../config/routes';
import { useAuth } from '../context/useAuth';
import Button from './Button';

const PUBLIC_NAV_ITEMS = [
  { label: 'Home', to: ROUTES.HOME, icon: Home, end: true },
  { label: 'Health', to: ROUTES.SYSTEM_HEALTH, icon: Activity },
];

const AUTH_NAV_ITEMS = [
  { label: 'Home', to: ROUTES.HOME, icon: Home, end: true },
  { label: 'Dashboard', to: ROUTES.DASHBOARD, icon: LayoutDashboard },
  { label: 'My Files', to: ROUTES.FILES, icon: FolderLock },
  { label: 'Upload', to: ROUTES.UPLOAD, icon: UploadCloud },
  { label: 'Encryption Lab', to: ROUTES.ENCRYPTION_LAB, icon: FlaskConical },
  { label: 'Health', to: ROUTES.SYSTEM_HEALTH, icon: Activity },
];

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = isAuthenticated ? AUTH_NAV_ITEMS : PUBLIC_NAV_ITEMS;
  const closeMobile = () => setMobileOpen(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      closeMobile();
      navigate(ROUTES.LOGIN, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sv-navbar">
      <div className="sv-container sv-navbar-inner">
        <Link to={ROUTES.HOME} className="sv-brand" onClick={closeMobile}>
          <span className="sv-brand-mark" aria-hidden="true">
            <Shield size={20} />
          </span>
          <span className="sv-brand-text">
            <span className="sv-brand-title">SecureVault</span>
            <span className="sv-brand-sub">Encrypted Storage Platform</span>
          </span>
        </Link>

        <nav className="sv-nav-links" aria-label="Primary navigation">
          {navItems.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `sv-nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sv-nav-actions">
          {isAuthenticated ? (
            <>
              <Button to={ROUTES.PROFILE} variant="ghost" size="sm" icon={UserCircle}>
                {user?.name || 'Profile'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={LogOut}
                disabled={loggingOut}
                onClick={handleLogout}
              >
                {loggingOut ? 'Signing Out...' : 'Logout'}
              </Button>
            </>
          ) : (
            <>
              <Button to={ROUTES.LOGIN} variant="ghost" size="sm" icon={LogIn}>
                Login
              </Button>
              <Button to={ROUTES.REGISTER} variant="primary" size="sm" icon={UserPlus}>
                Register
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="sv-mobile-toggle"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className={`sv-mobile-menu ${mobileOpen ? 'open' : ''}`}>
        {navItems.map(({ label, to, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={closeMobile}
            className={({ isActive }) => `sv-nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}

        {isAuthenticated ? (
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button
              to={ROUTES.PROFILE}
              variant="outline"
              size="sm"
              fullWidth
              icon={UserCircle}
              onClick={closeMobile}
            >
              {user?.name || 'Profile'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              fullWidth
              icon={LogOut}
              disabled={loggingOut}
              onClick={handleLogout}
            >
              {loggingOut ? 'Signing Out...' : 'Logout'}
            </Button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button to={ROUTES.LOGIN} variant="outline" size="sm" fullWidth icon={LogIn} onClick={closeMobile}>
              Login
            </Button>
            <Button to={ROUTES.REGISTER} variant="primary" size="sm" fullWidth icon={UserPlus} onClick={closeMobile}>
              Register
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Navbar;

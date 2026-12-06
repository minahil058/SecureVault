import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { ROUTES } from '../config/routes';

function Footer() {
  return (
    <footer className="sv-footer">
      <div className="sv-container">
        <div className="sv-footer-grid">
          <div>
            <Link to={ROUTES.HOME} className="sv-brand">
              <span className="sv-brand-mark" aria-hidden="true">
                <ShieldCheck size={20} />
              </span>
              <span className="sv-brand-text">
                <span className="sv-brand-title">SecureVault</span>
                <span className="sv-brand-sub">Secure File Storage &amp; Encryption System</span>
              </span>
            </Link>
            <p className="sv-footer-desc">
              Full-stack university semester project built with React, Express, and MongoDB.
              Designed with isolated non-public storage and modular security layers.
            </p>
          </div>

          <div>
            <h3 className="sv-footer-heading">Platform</h3>
            <div className="sv-footer-links">
              <Link to={ROUTES.HOME}>Home Overview</Link>
              <Link to={ROUTES.DASHBOARD}>User Dashboard</Link>
              <Link to={ROUTES.FILES}>My Files</Link>
              <Link to={ROUTES.UPLOAD}>Upload Files</Link>
            </div>
          </div>

          <div>
            <h3 className="sv-footer-heading">Security &amp; Account</h3>
            <div className="sv-footer-links">
              <Link to={ROUTES.SECURITY_LOGS}>Security Logs</Link>
              <Link to={ROUTES.PROFILE}>Profile Settings</Link>
              <Link to={ROUTES.SYSTEM_HEALTH}>System Health</Link>
              <Link to={ROUTES.LOGIN}>Login / Register</Link>
            </div>
          </div>
        </div>

        <div className="sv-footer-bottom">
          <span>SecureVault • University Semester Project</span>
          <span>Frontend UI Preview • Backend Health API Active</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

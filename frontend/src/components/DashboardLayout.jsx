import { useState } from 'react';
import { PanelLeft } from 'lucide-react';
import Button from './Button';
import Footer from './Footer';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="sv-workspace-shell cyber-grid-surface">
      <Navbar />
      <div className="sv-workspace-body">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="sv-workspace-content">
          <div className="sv-workspace-topbar">
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#cbd5e1' }}>
              Workspace Navigation
            </span>
            <Button
              variant="outline"
              size="sm"
              icon={PanelLeft}
              onClick={() => setSidebarOpen(true)}
            >
              Sidebar Menu
            </Button>
          </div>
          {children}
        </main>
      </div>
      <Footer />
    </div>
  );
}

export default DashboardLayout;

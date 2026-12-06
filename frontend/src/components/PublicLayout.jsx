import Footer from './Footer';
import Navbar from './Navbar';

function PublicLayout({ children }) {
  return (
    <div className="sv-public-shell cyber-grid-surface">
      <Navbar />
      <main className="sv-public-main">{children}</main>
      <Footer />
    </div>
  );
}

export default PublicLayout;

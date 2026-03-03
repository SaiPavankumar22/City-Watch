import Sidebar from './Sidebar';

/**
 * PageLayout — wraps every authenticated page with the fixed sidebar.
 * The main content area starts after the 240px sidebar on desktop.
 */
const PageLayout = ({ children, className = '' }) => (
  <div className="min-h-screen bg-gray-950">
    <Sidebar />
    {/* Content offset by sidebar width on lg+, full width on mobile (sidebar is overlay) */}
    <main className={`lg:ml-60 min-h-screen ${className}`}>
      <div className="lg:hidden h-16" /> {/* spacer for mobile hamburger button */}
      {children}
    </main>
  </div>
);

export default PageLayout;

import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';

export const AppLayout: React.FC = () => {
  const location = useLocation();
  const isLandingPage = location.pathname === '/';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar
        onToggleMobileMenu={!isLandingPage ? () => setIsMobileMenuOpen((v) => !v) : undefined}
        isMobileMenuOpen={isMobileMenuOpen}
      />
      <div className="flex-1 flex w-full relative">
        {!isLandingPage && <Sidebar className="hidden lg:flex" />}

        {/* Mobile Drawer Sidebar */}
        {!isLandingPage && isMobileMenuOpen && (
          <div className="fixed inset-0 top-16 z-30 flex lg:hidden">
            <div
              className="fixed inset-0 top-16 bg-slate-950/80 backdrop-blur-sm"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <Sidebar className="relative z-10 flex h-full bg-slate-950 shadow-2xl" />
          </div>
        )}

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
      <Footer />
    </div>
  );
};

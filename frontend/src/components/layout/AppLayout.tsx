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
    <div className="min-h-screen flex flex-col bg-[#F3F5F8] dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 relative isolate transition-colors duration-200">
      {/* Ambiance architecturale adaptée aux modes Clair & Sombre */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-architectural-dots opacity-75" />
        <div className="absolute -top-36 left-1/3 w-[760px] h-[360px] rounded-full bg-teal-400/15 dark:bg-teal-500/12 blur-[120px]" />
        <div className="absolute top-1/3 -right-24 w-[420px] h-[420px] rounded-full bg-amber-300/15 dark:bg-amber-500/8 blur-[130px]" />
        <div className="absolute -bottom-32 -left-24 w-[460px] h-[460px] rounded-full bg-emerald-400/12 dark:bg-emerald-500/10 blur-[130px]" />
      </div>

      <Navbar
        onToggleMobileMenu={!isLandingPage ? () => setIsMobileMenuOpen((v) => !v) : undefined}
        isMobileMenuOpen={isMobileMenuOpen}
      />

      <div className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-5 pb-10 flex gap-6 relative">
        {!isLandingPage && (
          <Sidebar className="hidden lg:flex lg:sticky lg:top-24 lg:self-start lg:min-h-[calc(100vh-7.5rem)]" />
        )}

        {/* Tiroir mobile */}
        {!isLandingPage && isMobileMenuOpen && (
          <div className="fixed inset-0 top-20 z-30 flex lg:hidden px-3 pb-4">
            <div
              className="fixed inset-0 bg-slate-900/45 dark:bg-black/65 backdrop-blur-xs"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <Sidebar className="relative z-10 flex h-full shadow-2xl" />
          </div>
        )}

        <main className="flex-1 min-w-0">
          <div key={location.pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
};

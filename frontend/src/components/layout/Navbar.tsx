import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { useTheme } from '../../contexts/ThemeContext';
import { formatAddress } from '../../utils/formatters';
import { Button } from '../ui/Button';
import {
  ShieldCheck,
  Wallet,
  AlertCircle,
  LogOut,
  ArrowLeftRight,
  Sparkles,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import type { UserRole } from '../../types';

interface NavbarProps {
  onToggleMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleMobileMenu, isMobileMenuOpen }) => {
  const {
    account,
    isConnected,
    isSepolia,
    isConnecting,
    connectWallet,
    switchAccount,
    disconnectWallet,
    switchToSepolia,
    isDemoMode,
    toggleDemoMode,
    demoRole,
    setDemoRole,
  } = useWallet();

  const { activeRole } = useRole();
  const { isDark, setTheme } = useTheme();
  const navigate = useNavigate();

  const handleRoleQuickNav = (role: UserRole) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'company') navigate('/company');
    else if (role === 'jury') navigate('/jury');
    else navigate('/connect');
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-500/18 dark:text-rose-300 dark:border-rose-400/30">
            Admin
          </span>
        );
      case 'company':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-200 dark:bg-teal-500/18 dark:text-teal-300 dark:border-teal-400/30">
            Entreprise
          </span>
        );
      case 'jury':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-500/18 dark:text-violet-300 dark:border-violet-400/30">
            Jury
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            Public
          </span>
        );
    }
  };

  return (
    <header className="sticky top-3 z-40 w-full px-3 sm:px-6 lg:px-8">
      <div className="max-w-[1440px] mx-auto rounded-full bg-white/90 dark:bg-[#121B24]/90 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 shadow-[0_8px_30px_-8px_rgba(15,23,42,0.08)] dark:shadow-[0_12px_36px_-10px_rgba(0,0,0,0.65)] px-4 sm:px-6 transition-colors duration-200">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand + Mobile Trigger */}
          <div className="flex items-center gap-3">
            {onToggleMobileMenu && (
              <button
                onClick={onToggleMobileMenu}
                className="lg:hidden p-2 rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                aria-label="Menu"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}

            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-600 to-emerald-700 flex items-center justify-center text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.5)] group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  TenderChain
                  <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-400/30">
                    Sepolia
                  </span>
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
                  Portail Décentralisé des Marchés Publics
                </p>
              </div>
            </Link>

            {/* Raccourcis navigation rapide desktop */}
            <nav className="hidden xl:flex items-center gap-1 ml-5 pl-5 border-l border-slate-200 dark:border-slate-800">
              <NavLink
                to="/tenders"
                className={({ isActive }) =>
                  `px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-400/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`
                }
              >
                Marchés ouverts
              </NavLink>
              <NavLink
                to="/results"
                className={({ isActive }) =>
                  `px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-400/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`
                }
              >
                Palmarès
              </NavLink>
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Sélecteur segmenté Clair (White) / Sombre (Dark) */}
            <div
              className="flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700"
              role="group"
              aria-label="Sélecteur de thème Clair ou Sombre"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  !isDark
                    ? 'bg-white text-amber-600 shadow-xs border border-slate-200/80'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Mode Clair (White)"
              >
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Clair</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  isDark
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Mode Sombre (Dark)"
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sombre</span>
              </button>
            </div>

            {/* Mode Démonstration Selector */}
            <div className="flex items-center">
              <button
                onClick={toggleDemoMode}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  isDemoMode
                    ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-400/35 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
                title="Activer/Désactiver le mode démonstration"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span className="hidden md:inline">Mode Démo</span>
              </button>

              {isDemoMode && (
                <div className="ml-2 hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full p-0.5">
                  {(
                    [
                      { role: 'admin', label: 'Admin', activeCls: 'bg-rose-600 text-white shadow-xs' },
                      { role: 'company', label: 'Entreprise', activeCls: 'bg-teal-600 text-white shadow-xs' },
                      { role: 'jury', label: 'Jury', activeCls: 'bg-violet-600 text-white shadow-xs' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.role}
                      onClick={() => {
                        setDemoRole(item.role);
                        navigate(`/${item.role}`);
                      }}
                      className={`px-3 py-1 text-xs rounded-full font-bold transition-all cursor-pointer ${
                        demoRole === item.role
                          ? item.activeCls
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Network pill */}
            {isConnected && (
              <div className="hidden sm:flex items-center">
                {isSepolia ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                    <span>Sepolia</span>
                  </div>
                ) : (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={switchToSepolia}
                    leftIcon={<AlertCircle className="w-3.5 h-3.5" />}
                  >
                    Sepolia requis
                  </Button>
                )}
              </div>
            )}

            {/* Wallet Pill / Connect */}
            {isConnected ? (
              <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => handleRoleQuickNav(isDemoMode ? demoRole : activeRole)}
                  className="flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-[#0B1117] hover:bg-teal-50/60 dark:hover:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 shadow-2xs transition-colors cursor-pointer"
                  title="Accéder à mon espace"
                >
                  <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-teal-600 via-emerald-500 to-amber-400 shrink-0" />
                  <span className="font-mono font-bold hidden sm:inline">
                    {formatAddress(account)}
                  </span>
                  {getRoleBadge(isDemoMode ? demoRole : activeRole)}
                </button>

                {!isDemoMode && (
                  <button
                    onClick={switchAccount}
                    className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-white dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer"
                    title="Changer de compte MetaMask"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={disconnectWallet}
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-full transition-colors cursor-pointer"
                  title="Déconnecter le portefeuille"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={connectWallet}
                isLoading={isConnecting}
                leftIcon={<Wallet className="w-4 h-4" />}
              >
                Connecter MetaMask
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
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
        return <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">Admin</span>;
      case 'company':
        return <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">Entreprise</span>;
      case 'jury':
        return <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">Jury</span>;
      default:
        return <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-800 text-slate-400">Visiteur</span>;
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          <div className="flex items-center gap-2.5">
            {onToggleMobileMenu && (
              <button
                onClick={onToggleMobileMenu}
                className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800"
                aria-label="Menu"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}

            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-0.5 shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
                <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-blue-400" />
                </div>
              </div>
              <div>
                <span className="text-lg font-bold text-white tracking-tight flex items-center gap-1.5">
                  TenderChain
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-blue-950 text-blue-400 border border-blue-800/50">DApp</span>
                </span>
                <p className="text-[11px] text-slate-400 font-medium hidden sm:block">Marchés Publics & Commit-Reveal</p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Mode Démonstration Selector */}
            <div className="flex items-center">
              <button
                onClick={toggleDemoMode}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  isDemoMode
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm shadow-amber-500/10'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
                title="Activer/Désactiver le mode démonstration avec données de simulation"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Mode Démo</span>
              </button>

              {isDemoMode && (
                <div className="ml-2 hidden sm:flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5">
                  <button
                    onClick={() => { setDemoRole('admin'); navigate('/admin'); }}
                    className={`px-2 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer ${demoRole === 'admin' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Admin
                  </button>
                  <button
                    onClick={() => { setDemoRole('company'); navigate('/company'); }}
                    className={`px-2 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer ${demoRole === 'company' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Entreprise
                  </button>
                  <button
                    onClick={() => { setDemoRole('jury'); navigate('/jury'); }}
                    className={`px-2 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer ${demoRole === 'jury' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Jury
                  </button>
                </div>
              )}
            </div>

            {/* Network indicator */}
            {isConnected && (
              <div className="hidden sm:flex items-center">
                {isSepolia ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500" />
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

            {/* Wallet Connect / Account details */}
            {isConnected ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleRoleQuickNav(isDemoMode ? demoRole : activeRole)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 transition-colors cursor-pointer"
                  title="Accéder à mon tableau de bord"
                >
                  <Wallet className="w-3.5 h-3.5 text-blue-400" />
                  <span className="font-mono font-medium hidden xs:inline">{formatAddress(account)}</span>
                  {getRoleBadge(isDemoMode ? demoRole : activeRole)}
                </button>
                {!isDemoMode && (
                  <button
                    onClick={switchAccount}
                    className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-900 rounded-xl transition-colors border border-transparent hover:border-slate-800 cursor-pointer"
                    title="Changer de compte MetaMask (ouvrir la sélection de portefeuilles)"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={disconnectWallet}
                  className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-900 rounded-xl transition-colors border border-transparent hover:border-slate-800 cursor-pointer"
                  title="Déconnecter le wallet"
                >
                  <LogOut className="w-4 h-4" />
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
                Connect Wallet
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

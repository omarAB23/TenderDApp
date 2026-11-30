import React from 'react';
import { NavLink } from 'react-router-dom';
import { useRole } from '../../contexts/RoleContext';
import { useWallet } from '../../contexts/WalletContext';
import {
  LayoutDashboard,
  FilePlus2,
  Users2,
  FileText,
  Vote,
  Trophy,
  Globe,
  Send,
  Eye,
  Lock,
} from 'lucide-react';

interface SidebarProps {
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ className = '' }) => {
  const { activeRole } = useRole();
  const { isDemoMode, demoRole } = useWallet();

  const currentRole = isDemoMode ? demoRole : activeRole;

  const adminLinks = [
    { to: '/admin', label: "Vue d'ensemble", icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/admin/create-tender', label: "Créer un appel d'offres", icon: <FilePlus2 className="w-4 h-4" /> },
    { to: '/admin/jury', label: 'Gestion Jury (Registry)', icon: <Users2 className="w-4 h-4" /> },
    { to: '/tenders', label: 'Catalogue des Marchés', icon: <FileText className="w-4 h-4" /> },
    { to: '/results', label: 'Résultats & Palmarès', icon: <Trophy className="w-4 h-4" /> },
  ];

  const companyLinks = [
    { to: '/company', label: 'Tableau de bord', icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/tenders', label: 'Marchés Ouverts', icon: <FileText className="w-4 h-4" /> },
    { to: '/company/submissions', label: 'Mes Soumissions', icon: <Send className="w-4 h-4" /> },
    { to: '/results', label: 'Résultats & Palmarès', icon: <Trophy className="w-4 h-4" /> },
  ];

  const juryLinks = [
    { to: '/jury', label: 'Tableau de bord Jury', icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/jury/evaluations', label: 'Évaluation des offres', icon: <Eye className="w-4 h-4" /> },
    { to: '/jury/votes', label: 'Vote Scellé & Quorum', icon: <Vote className="w-4 h-4" /> },
    { to: '/results', label: 'Résultats & Attributions', icon: <Trophy className="w-4 h-4" /> },
  ];

  const publicLinks = [
    { to: '/', label: 'Accueil & Présentation', icon: <Globe className="w-4 h-4" /> },
    { to: '/tenders', label: "Tous les Appels d'offres", icon: <FileText className="w-4 h-4" /> },
    { to: '/results', label: 'Palmarès & Résultats', icon: <Trophy className="w-4 h-4" /> },
  ];

  const links =
    currentRole === 'admin'
      ? adminLinks
      : currentRole === 'company'
      ? companyLinks
      : currentRole === 'jury'
      ? juryLinks
      : publicLinks;

  const roleMeta: Record<string, { title: string; subtitle: string; badge: string; activeBg: string }> = {
    admin: {
      title: 'Administration',
      subtitle: 'Autorité Adjudicatrice',
      badge: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30',
      activeBg: 'bg-teal-600 text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.4)]',
    },
    company: {
      title: 'Espace Entreprise',
      subtitle: 'Opérateur Économique',
      badge: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-400/30',
      activeBg: 'bg-teal-600 text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.4)]',
    },
    jury: {
      title: 'Commission du Jury',
      subtitle: 'Scrutin & Délibération',
      badge: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/30',
      activeBg: 'bg-violet-600 text-white shadow-[0_6px_16px_-4px_rgba(124,58,237,0.4)]',
    },
    unauthorized: {
      title: 'Consultation',
      subtitle: 'Portail Ouvert',
      badge: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      activeBg: 'bg-teal-600 text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.4)]',
    },
    none: {
      title: 'Portail Public',
      subtitle: 'Transparence On-Chain',
      badge: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      activeBg: 'bg-teal-600 text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.4)]',
    },
  };

  const currentMeta = roleMeta[currentRole] || roleMeta.none!;

  return (
    <aside
      className={`w-68 shrink-0 rounded-3xl bg-white dark:bg-[#121B24] border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(15,23,42,0.06)] dark:shadow-[0_14px_38px_-12px_rgba(0,0,0,0.65)] p-4 flex flex-col justify-between transition-colors duration-200 ${className}`}
    >
      <div>
        <div className="p-3.5 mb-4 rounded-2xl bg-slate-50 dark:bg-[#0E161E] border border-slate-200/70 dark:border-slate-800">
          <span
            className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${currentMeta.badge}`}
          >
            {currentMeta.title}
          </span>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1.5">
            {currentMeta.subtitle}
          </p>
        </div>

        <nav className="space-y-1.5">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={
                link.to === '/' ||
                link.to === '/admin' ||
                link.to === '/company' ||
                link.to === '/jury'
              }
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-semibold transition-all duration-150 ${
                  isActive
                    ? currentMeta.activeBg
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'}>
                    {link.icon}
                  </span>
                  <span>{link.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Commit-Reveal Security Card */}
      <div className="mt-6 p-4 rounded-2xl bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 border border-teal-700/40 text-white shadow-md">
        <div className="flex items-center gap-2 font-bold text-xs mb-1.5">
          <div className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center text-teal-200">
            <Lock className="w-3.5 h-3.5" />
          </div>
          <span>Protocole Commit-Reveal</span>
        </div>
        <p className="text-[11px] text-teal-100/85 leading-relaxed">
          Scellement <code className="text-amber-300 font-semibold">keccak256</code>, quorum vérifié et automatisation sur Sepolia.
        </p>
      </div>
    </aside>
  );
};

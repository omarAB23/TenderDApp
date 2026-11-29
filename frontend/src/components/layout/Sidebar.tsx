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
    { to: '/results', label: 'Résultats & Clôture', icon: <Trophy className="w-4 h-4" /> },
  ];

  const companyLinks = [
    { to: '/company', label: 'Mon Espace Entreprise', icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/tenders', label: "Consulter les Appels d'offres", icon: <FileText className="w-4 h-4" /> },
    { to: '/company/submissions', label: 'Mes Soumissions (Commit)', icon: <Send className="w-4 h-4" /> },
    { to: '/results', label: 'Résultats des marchés', icon: <Trophy className="w-4 h-4" /> },
  ];

  const juryLinks = [
    { to: '/jury', label: 'Tableau de bord Jury', icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/jury/evaluations', label: 'Évaluation des offres', icon: <Eye className="w-4 h-4" /> },
    { to: '/jury/votes', label: 'Vote Scellé (Commit-Reveal)', icon: <Vote className="w-4 h-4" /> },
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

  const roleLabels = {
    admin: 'Espace Administrateur',
    company: 'Espace Entreprise',
    jury: 'Espace Membre du Jury',
    unauthorized: 'Espace Public',
    none: 'Plateforme Publique',
  };

  return (
    <aside className={`w-64 shrink-0 border-r border-slate-800/80 bg-slate-950/40 p-4 flex flex-col justify-between ${className}`}>
      <div>
        <div className="px-3 py-2 mb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {roleLabels[currentRole] || 'Navigation'}
          </p>
        </div>

        <nav className="space-y-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/' || link.to === '/admin' || link.to === '/company' || link.to === '/jury'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900 border border-transparent'
                }`
              }
            >
              {link.icon}
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Commit-Reveal Protocol reminder badge */}
      <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs">
        <div className="flex items-center gap-2 text-slate-300 font-medium mb-1">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
          <span>Protocole Commit-Reveal</span>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Garantie mathématique d'intégrité et de confidentialité pré-dépouillement sur Ethereum Sepolia.
        </p>
      </div>
    </aside>
  );
};

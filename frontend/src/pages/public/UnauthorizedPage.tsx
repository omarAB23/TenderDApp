import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ShieldAlert, RefreshCw, Sparkles, ArrowRight, HelpCircle } from 'lucide-react';

export const UnauthorizedPage: React.FC = () => {
  const { account, isDemoMode, toggleDemoMode, setDemoRole } = useWallet();
  const { detectedRole, roleError, refreshRoles, isChecking } = useRole();
  const navigate = useNavigate();

  const handleGoToMyRoleSpace = () => {
    if (detectedRole === 'admin') navigate('/admin');
    else if (detectedRole === 'jury') navigate('/jury');
    else if (detectedRole === 'company') navigate('/company');
    else navigate('/connect');
  };

  const hasValidSpace =
    detectedRole === 'admin' || detectedRole === 'jury' || detectedRole === 'company';

  return (
    <div className="max-w-xl mx-auto py-10 text-center">
      <Card className="p-8">
        <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center mx-auto mb-6 text-amber-600 dark:text-amber-400">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-2">Accès Réservé à un Autre Rôle</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
          {roleError
            ? roleError
            : 'Votre portefeuille ne dispose pas du rôle requis pour consulter cet espace. Les espaces Administrateur, Jury et Entreprise sont strictement cloisonnés.'}
        </p>

        <div className="bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 mb-6 font-mono text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400 shrink-0">Adresse connectée :</span>
          <span className="font-bold text-teal-800 dark:text-teal-300 truncate">
            {account || 'Aucune adresse détectée'}
          </span>
        </div>

        <div className="text-left bg-teal-50/50 dark:bg-teal-500/10 rounded-2xl p-4 border border-teal-200/70 dark:border-teal-500/25 text-xs text-slate-600 dark:text-slate-400 space-y-2 mb-6">
          <div className="flex items-start gap-2">
            <HelpCircle className="w-4 h-4 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p>
                • <strong className="text-slate-900 dark:text-white">Espace Admin</strong> : réservé au compte déployeur (<code className="font-mono text-teal-800 dark:text-teal-300">owner()</code>).
              </p>
              <p>
                • <strong className="text-slate-900 dark:text-white">Espace Jury</strong> : réservé aux membres actifs inscrits dans <code className="font-mono text-teal-800 dark:text-teal-300">Registry.sol</code>.
              </p>
              <p>
                • <strong className="text-slate-900 dark:text-white">Espace Entreprise</strong> : accessible sans inscription préalable à toute autre adresse connectée.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {hasValidSpace && (
            <Button
              variant="primary"
              onClick={handleGoToMyRoleSpace}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Aller vers mon espace ({detectedRole === 'admin' ? 'Admin' : detectedRole === 'jury' ? 'Jury' : 'Entreprise'})
            </Button>
          )}

          <Button
            variant="secondary"
            onClick={refreshRoles}
            isLoading={isChecking}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Revérifier mon rôle
          </Button>

          {!isDemoMode && (
            <Button
              variant="outline"
              onClick={() => {
                toggleDemoMode();
                setDemoRole('company');
                navigate('/company');
              }}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Mode Démo
            </Button>
          )}
        </div>

        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 flex justify-center gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link to="/tenders" className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors">
            Consulter les marchés publics ouverts
          </Link>
          <span>•</span>
          <Link to="/" className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors">
            Retour à l'accueil
          </Link>
        </div>
      </Card>
    </div>
  );
};

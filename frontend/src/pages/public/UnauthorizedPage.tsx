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
    <div className="max-w-xl mx-auto py-12 text-center">
      <Card className="p-8">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto mb-6 text-amber-400">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <h2 className="text-2xl font-bold text-white mb-2">Accès Réservé à un Autre Rôle</h2>
        <p className="text-sm text-slate-300 mb-6">
          {roleError
            ? roleError
            : "Votre portefeuille ne dispose pas du rôle requis pour consulter cet espace. Les espaces Administrateur, Jury et Entreprise sont strictement cloisonnés."}
        </p>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 mb-6 font-mono text-xs text-slate-300 flex items-center justify-between gap-2">
          <span className="text-slate-500 shrink-0">Adresse connectée :</span>
          <span className="font-semibold text-blue-400 truncate">
            {account || 'Aucune adresse détectée'}
          </span>
        </div>

        <div className="text-left bg-slate-900/60 rounded-xl p-4 border border-slate-800 text-xs text-slate-400 space-y-2 mb-6">
          <div className="flex items-start gap-2">
            <HelpCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p>
                • <strong className="text-slate-200">Espace Admin</strong> : réservé au compte déployeur (<code className="font-mono">owner()</code>).
              </p>
              <p>
                • <strong className="text-slate-200">Espace Jury</strong> : réservé aux membres actifs inscrits dans <code className="font-mono">Registry.sol</code>.
              </p>
              <p>
                • <strong className="text-slate-200">Espace Entreprise</strong> : accessible sans inscription préalable à toute autre adresse connectée (un membre du jury ou l'administrateur n'y a pas accès).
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

        <div className="mt-6 pt-6 border-t border-slate-800 flex justify-center gap-4 text-xs text-slate-400">
          <Link to="/tenders" className="hover:text-blue-400 transition-colors">
            Consulter les marchés publics ouverts
          </Link>
          <span>•</span>
          <Link to="/" className="hover:text-blue-400 transition-colors">
            Retour à l'accueil
          </Link>
        </div>
      </Card>
    </div>
  );
};

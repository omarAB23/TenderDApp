import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../../config/contracts';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Wallet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeftRight,
  ShieldCheck,
  ExternalLink,
  Sparkles,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export const ConnectPage: React.FC = () => {
  const {
    account,
    isConnected,
    isSepolia,
    isConnecting,
    isMetaMaskInstalled,
    connectWallet,
    switchAccount,
    switchToSepolia,
    isDemoMode,
    toggleDemoMode,
  } = useWallet();

  const { detectedRole, isChecking, roleError, refreshRoles } = useRole();
  const navigate = useNavigate();

  const handleGoToSpace = () => {
    if (detectedRole === 'admin') navigate('/admin');
    else if (detectedRole === 'jury') navigate('/jury');
    else if (detectedRole === 'company') navigate('/company');
    else navigate('/unauthorized');
  };

  const roleLabels: Record<string, { label: string; color: string }> = {
    admin: { label: 'Administrateur (Owner des Smart Contracts)', color: 'text-rose-700 dark:text-rose-300' },
    jury: { label: 'Membre du Jury (Enregistré dans Registry.sol)', color: 'text-violet-700 dark:text-violet-300' },
    company: { label: 'Entreprise Soumissionnaire (Accès libre)', color: 'text-teal-700 dark:text-teal-300' },
    unauthorized: { label: 'Vérification impossible (Erreur RPC / Contrat)', color: 'text-amber-700 dark:text-amber-300' },
    none: { label: 'Utilisateur Public (Non connecté)', color: 'text-slate-500 dark:text-slate-400' },
  };

  const canEnterDashboard =
    isConnected &&
    isSepolia &&
    !isChecking &&
    !roleError &&
    (detectedRole === 'admin' || detectedRole === 'jury' || detectedRole === 'company');

  return (
    <div className="max-w-xl mx-auto py-8 space-y-6">
      <div className="text-center">
        <div className="w-15 h-15 rounded-full bg-teal-600 text-white shadow-md flex items-center justify-center mx-auto mb-4">
          <Wallet className="w-7 h-7" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Connexion Web3 (MetaMask)</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
          Détection automatique du rôle depuis <code className="font-mono text-teal-800 dark:text-teal-300 font-semibold">owner()</code> et <code className="font-mono text-teal-800 dark:text-teal-300 font-semibold">Registry.isJuryMember()</code>, sans inscription préalable pour les entreprises.
        </p>
      </div>

      <Card className="space-y-4">
        {/* Step 1 */}
        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200/80 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">1. Extension Portefeuille</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
              {isMetaMaskInstalled ? 'MetaMask détecté sur ce navigateur' : 'MetaMask absent'}
            </p>
          </div>
          {isMetaMaskInstalled ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200"
            >
              <span>Installer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Step 2 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">2. Compte Ethereum</p>
            {isConnected && account ? (
              <p className="text-xs font-mono font-semibold text-teal-800 dark:text-teal-300 mt-1 break-all">{account}</p>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">Aucun compte connecté (Mode Public)</p>
            )}
          </div>
          {isConnected ? (
            <div className="flex items-center gap-2 shrink-0">
              {!isDemoMode && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={switchAccount}
                  isLoading={isConnecting}
                  leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
                >
                  Changer de compte
                </Button>
              )}
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={connectWallet}
              isLoading={isConnecting}
              disabled={!isMetaMaskInstalled}
            >
              Connecter MetaMask
            </Button>
          )}
        </div>

        {/* Step 3 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200/80 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">3. Réseau Blockchain</p>
            <p className="text-sm font-medium text-slate-900 dark:text-white mt-0.5">
              {!isConnected
                ? 'En attente du portefeuille'
                : isSepolia
                ? `${CONTRACTS_CONFIG.sepoliaParams.chainName} (Chain ID ${SEPOLIA_CHAIN_ID})`
                : 'Réseau incorrect : veuillez basculer vers Sepolia'}
            </p>
          </div>
          {isConnected &&
            (isSepolia ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Button variant="danger" size="sm" onClick={switchToSepolia}>
                Basculer sur Sepolia
              </Button>
            ))}
        </div>

        {/* Step 4 */}
        {isConnected && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  4. Rôle On-Chain détecté
                </p>
                {isChecking ? (
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-teal-600 dark:text-teal-400" />
                    Vérification de owner() et Registry.isJuryMember()...
                  </p>
                ) : (
                  <p className={`text-sm font-bold mt-0.5 ${roleLabels[detectedRole]?.color || 'text-slate-900 dark:text-white'}`}>
                    {roleLabels[detectedRole]?.label}
                  </p>
                )}
              </div>
              {!isChecking && isSepolia && (
                <button
                  onClick={refreshRoles}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200 underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Revérifier</span>
                </button>
              )}
            </div>

            {roleError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{roleError}</span>
              </div>
            )}
          </div>
        )}

        {/* Action CTA */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          {canEnterDashboard ? (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={handleGoToSpace}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Accéder à mon Tableau de Bord
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => {
                if (!isDemoMode) toggleDemoMode();
                navigate('/admin');
              }}
              leftIcon={<Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
            >
              Tester en Mode Démonstration
            </Button>
          )}
        </div>
      </Card>

      <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-500/12 border border-teal-200/80 dark:border-teal-500/30 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
        <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5" />
        <p>
          <strong>Note de sécurité :</strong> Ne communiquez jamais votre clé privée ou votre phrase secrète. Chaque transaction reste strictement contrôlée on-chain par <code className="font-mono text-teal-900 dark:text-teal-200 font-semibold">Registry.sol</code> et <code className="font-mono text-teal-900 dark:text-teal-200 font-semibold">TenderManager.sol</code>.
        </p>
      </div>
    </div>
  );
};

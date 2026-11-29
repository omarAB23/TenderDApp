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
    admin: { label: 'Administrateur (Owner des Smart Contracts)', color: 'text-rose-400' },
    jury: { label: 'Membre du Jury (Enregistré dans Registry.sol)', color: 'text-purple-400' },
    company: { label: 'Entreprise Soumissionnaire (Accès libre)', color: 'text-blue-400' },
    unauthorized: { label: 'Vérification impossible (Erreur RPC / Contrat)', color: 'text-amber-400' },
    none: { label: 'Utilisateur Public (Non connecté)', color: 'text-slate-400' },
  };

  const canEnterDashboard =
    isConnected &&
    isSepolia &&
    !isChecking &&
    !roleError &&
    (detectedRole === 'admin' || detectedRole === 'jury' || detectedRole === 'company');

  return (
    <div className="max-w-xl mx-auto py-10 space-y-6">
      <div className="text-center">
        <div className="w-14 h-14 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center mx-auto mb-4 text-blue-400">
          <Wallet className="w-7 h-7" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Connexion Web3 (MetaMask)</h1>
        <p className="text-sm text-slate-400 mt-1">
          Détection automatique du rôle depuis <code className="font-mono text-slate-300">owner()</code> et <code className="font-mono text-slate-300">Registry.isJuryMember()</code>, sans inscription préalable pour les entreprises.
        </p>
      </div>

      <Card className="space-y-5">
        {/* Step 1: MetaMask Presence */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950 border border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">1. Extension Portefeuille</p>
            <p className="text-sm font-medium text-white mt-0.5">
              {isMetaMaskInstalled ? 'MetaMask détecté sur ce navigateur' : 'MetaMask absent'}
            </p>
          </div>
          {isMetaMaskInstalled ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              <span>Installer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Step 2: Account Connection */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">2. Compte Ethereum</p>
            {isConnected && account ? (
              <p className="text-xs font-mono text-blue-400 mt-1 break-all">{account}</p>
            ) : (
              <p className="text-sm text-slate-300 mt-0.5">Aucun compte connecté (Mode Public)</p>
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
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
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

        {/* Step 3: Network Sepolia */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">3. Réseau Blockchain</p>
            <p className="text-sm text-white mt-0.5">
              {!isConnected
                ? 'En attente du portefeuille'
                : isSepolia
                ? `${CONTRACTS_CONFIG.sepoliaParams.chainName} (Chain ID ${SEPOLIA_CHAIN_ID})`
                : 'Réseau incorrect : veuillez basculer vers Sepolia'}
            </p>
          </div>
          {isConnected &&
            (isSepolia ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <Button variant="danger" size="sm" onClick={switchToSepolia}>
                Basculer sur Sepolia
              </Button>
            ))}
        </div>

        {/* Step 4: Detected Role */}
        {isConnected && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  4. Rôle On-Chain détecté
                </p>
                {isChecking ? (
                  <p className="text-sm text-slate-300 mt-0.5 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                    Vérification de owner() et Registry.isJuryMember()...
                  </p>
                ) : (
                  <p className={`text-sm font-semibold mt-0.5 ${roleLabels[detectedRole]?.color || 'text-white'}`}>
                    {roleLabels[detectedRole]?.label}
                  </p>
                )}
              </div>
              {!isChecking && isSepolia && (
                <button
                  onClick={refreshRoles}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Revérifier</span>
                </button>
              )}
            </div>

            {roleError && (
              <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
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
              leftIcon={<Sparkles className="w-4 h-4 text-amber-400" />}
            >
              Tester en Mode Démonstration
            </Button>
          )}
        </div>
      </Card>

      <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p>
          <strong>Note de sécurité :</strong> Ne communiquez jamais votre clé privée ou votre phrase secrète. Les autorisations affichées côté React facilitent la navigation, tandis que chaque transaction reste strictement contrôlée on-chain par <code className="font-mono text-slate-300">Registry.sol</code> et <code className="font-mono text-slate-300">TenderManager.sol</code>.
        </p>
      </div>
    </div>
  );
};

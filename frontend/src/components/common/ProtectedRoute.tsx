import React from 'react';
import { Navigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../../config/contracts';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import type { UserRole } from '../../types';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { isConnected, isSepolia, switchToSepolia, isDemoMode } = useWallet();
  const { isAdmin, isJury, detectedRole, isChecking, roleError, refreshRoles } =
    useRole();

  if (!isConnected && !isDemoMode) {
    return <Navigate to="/connect" replace />;
  }

  if (!isDemoMode && !isSepolia) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <Card className="p-6 border-rose-200 dark:border-rose-500/35 bg-rose-50/70 dark:bg-rose-950/35 space-y-4">
          <div className="flex items-start gap-3 text-rose-900 dark:text-rose-200">
            <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Mauvais réseau blockchain détecté</h3>
              <p className="text-xs text-rose-800 dark:text-rose-200/85 mt-1 leading-relaxed">
                Veuillez basculer votre portefeuille MetaMask sur{' '}
                <strong>{CONTRACTS_CONFIG.sepoliaParams.chainName}</strong> (Chain ID{' '}
                {SEPOLIA_CHAIN_ID}) afin de vérifier votre rôle et d'interagir avec les contrats.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="danger" size="sm" onClick={switchToSepolia}>
              Basculer vers Sepolia
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (isChecking) {
    return (
      <div className="py-20 text-center text-slate-500 dark:text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-teal-600 dark:text-teal-400 mb-3" />
        <p className="text-sm font-medium">Vérification de votre rôle auprès de Registry et TenderManager...</p>
      </div>
    );
  }

  if (!isDemoMode && roleError) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <Card className="p-6 border-amber-200 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/35 space-y-4">
          <div className="flex items-start gap-3 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Erreur de vérification sur la blockchain
              </h3>
              <p className="text-xs text-amber-800 dark:text-amber-200/85 mt-1 leading-relaxed">{roleError}</p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={refreshRoles}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Réessayer la vérification
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const hasPermission = isDemoMode
    ? allowedRoles.includes(detectedRole)
    : (allowedRoles.includes('admin') && detectedRole === 'admin' && isAdmin && !isJury) ||
      (allowedRoles.includes('jury') && detectedRole === 'jury' && isJury && !isAdmin) ||
      (allowedRoles.includes('company') && detectedRole === 'company' && !isAdmin && !isJury);

  if (!hasPermission) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <div className="space-y-6">{children}</div>;
};

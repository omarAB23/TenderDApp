import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useWallet } from './WalletContext';
import { TenderService } from '../services/blockchain/tenderService';
import { RegistryService } from '../services/blockchain/registryService';
import { BlockchainProvider } from '../services/blockchain/provider';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../config/contracts';
import type { UserRole, RoleState } from '../types';

interface RoleContextType extends RoleState {
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  refreshRoles: () => Promise<void>;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { account, chainId, isSepolia, isConnected, isDemoMode, demoRole } = useWallet();

  const [isAdmin, setIsAdmin] = useState(false);
  const [isJury, setIsJury] = useState(false);
  const [detectedRole, setDetectedRole] = useState<UserRole>('none');
  const [activeRole, setActiveRole] = useState<UserRole>('none');
  const [isChecking, setIsChecking] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  const checkRoles = useCallback(async () => {
    // Mode Démonstration : simulation fidèle (Admin = owner, Jury = Registry, autre = Entreprise)
    if (isDemoMode) {
      const effectiveRole: UserRole =
        demoRole === 'admin' || demoRole === 'jury' || demoRole === 'company'
          ? demoRole
          : 'none';
      setIsAdmin(effectiveRole === 'admin');
      setIsJury(effectiveRole === 'jury');
      setDetectedRole(effectiveRole);
      setActiveRole(effectiveRole);
      setRoleError(null);
      setIsChecking(false);
      return;
    }

    // 1. Aucun portefeuille connecté : utilisateur public
    if (!isConnected || !account) {
      setIsAdmin(false);
      setIsJury(false);
      setDetectedRole('none');
      setActiveRole('none');
      setRoleError(null);
      setIsChecking(false);
      return;
    }

    // Réseau incorrect : ne jamais accorder un rôle par défaut, demander de basculer vers Sepolia
    if (!isSepolia) {
      setIsAdmin(false);
      setIsJury(false);
      setDetectedRole('none');
      setActiveRole('none');
      setRoleError(
        `Réseau incorrect détecté (Chain ID ${chainId ?? 'inconnu'}). Veuillez basculer sur ${CONTRACTS_CONFIG.sepoliaParams.chainName} (Chain ID ${SEPOLIA_CHAIN_ID}).`
      );
      setIsChecking(false);
      return;
    }

    // Contrats non configurés : refuser de considérer l'adresse comme entreprise par défaut
    if (!TenderService.isConfigured() || !RegistryService.isConfigured()) {
      setIsAdmin(false);
      setIsJury(false);
      setDetectedRole('unauthorized');
      setActiveRole('unauthorized');
      setRoleError(
        "Les adresses des contrats Registry et TenderManager ne sont pas configurées dans le frontend. Exécutez d'abord le script de déploiement."
      );
      setIsChecking(false);
      return;
    }

    setIsChecking(true);
    setRoleError(null);

    try {
      const normalizedAccount = account.toLowerCase();

      // Lecture stricte : toute erreur RPC ou absence de contrat lève une exception
      const [contractOwner, juryMember] = await Promise.all([
        TenderService.getOwnerStrict(),
        RegistryService.isJuryMemberStrict(account),
      ]);

      // 2. Adresse égale à owner() : Admin
      const adminMatch = contractOwner.toLowerCase() === normalizedAccount;
      // 3. Adresse enregistrée dans Registry.isJuryMember(address) : Jury
      const juryMatch = !adminMatch && juryMember;
      // 4. Toute autre adresse connectée (uniquement si lecture RPC réussie) : Entreprise

      setIsAdmin(adminMatch);
      setIsJury(juryMatch);

      const role: UserRole = adminMatch
        ? 'admin'
        : juryMatch
        ? 'jury'
        : 'company';

      setDetectedRole(role);
      setActiveRole(role);
    } catch (err: any) {
      console.error('Erreur RPC lors de la détection des rôles:', err);
      // Sécurité : une erreur de lecture blockchain ne donne JAMAIS le rôle Entreprise
      setIsAdmin(false);
      setIsJury(false);
      setDetectedRole('unauthorized');
      setActiveRole('unauthorized');
      setRoleError(
        BlockchainProvider.humanizeError(err) ||
          'Impossible de vérifier votre rôle sur la blockchain (erreur RPC).'
      );
    } finally {
      setIsChecking(false);
    }
  }, [account, chainId, isSepolia, isConnected, isDemoMode, demoRole]);

  useEffect(() => {
    checkRoles();
  }, [checkRoles]);

  return (
    <RoleContext.Provider
      value={{
        isAdmin,
        isJury,
        detectedRole,
        activeRole,
        setActiveRole,
        isChecking,
        roleError,
        refreshRoles: checkRoles,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
};

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
};

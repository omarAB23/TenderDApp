import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { BlockchainProvider } from '../services/blockchain/provider';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../config/contracts';
import { useToast } from './ToastContext';
import {
  MOCK_ADMIN_ADDRESS,
  MOCK_COMPANY_ADDRESS,
  MOCK_JURY_ADDRESS,
} from '../services/mock/mockData';
import type { UserRole } from '../types';

interface WalletContextType {
  account: string | null;
  chainId: number | null;
  isSepolia: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  isMetaMaskInstalled: boolean;
  connectWallet: () => Promise<void>;
  switchAccount: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  switchToSepolia: () => Promise<void>;
  // Mode démonstration (simulation locale sans aucune écriture on-chain)
  isDemoMode: boolean;
  toggleDemoMode: () => void;
  demoRole: UserRole;
  setDemoRole: (role: UserRole) => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const WalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [realAccount, setRealAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMetaMaskInstalled, setIsMetaMaskInstalled] = useState(false);

  // Mode démo isolé du vrai compte MetaMask
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    return localStorage.getItem('tender_demo_mode') === 'true';
  });
  const [demoRole, setDemoRoleState] = useState<UserRole>('admin');

  const { success, error, warning, info } = useToast();

  const isSepolia = chainId === SEPOLIA_CHAIN_ID;
  const isConnected = Boolean(realAccount);

  // Vérifier la présence de MetaMask et écouter les changements de compte / réseau
  useEffect(() => {
    const installed = BlockchainProvider.isMetaMaskInstalled();
    setIsMetaMaskInstalled(installed);

    if (installed && window.ethereum) {
      window.ethereum
        .request({ method: 'eth_accounts' })
        .then(async (accounts: string[]) => {
          if (accounts.length > 0) {
            setRealAccount(ethers.getAddress(accounts[0]));
            const provider = BlockchainProvider.getBrowserProvider();
            const network = await provider.getNetwork();
            setChainId(Number(network.chainId));
          }
        })
        .catch(console.error);

      const handleAccountsChanged = (accounts: string[]) => {
        if (accounts.length === 0) {
          setRealAccount(null);
          setChainId(null);
          info('Wallet déconnecté', 'Vous naviguez désormais en tant qu’utilisateur public.');
        } else {
          const newAcc = ethers.getAddress(accounts[0]);
          setRealAccount(newAcc);
          info(
            'Compte actif mis à jour',
            `Connecté avec ${newAcc.substring(0, 6)}...${newAcc.substring(newAcc.length - 4)}`
          );
        }
      };

      const handleChainChanged = (newChainIdHex: string) => {
        const id = parseInt(newChainIdHex, 16);
        setChainId(id);
        if (id !== SEPOLIA_CHAIN_ID) {
          warning(
            'Réseau non conforme',
            `Veuillez basculer sur ${CONTRACTS_CONFIG.sepoliaParams.chainName} (Chain ID ${SEPOLIA_CHAIN_ID}).`
          );
        } else {
          success(
            'Réseau conforme actif',
            `Connecté à ${CONTRACTS_CONFIG.sepoliaParams.chainName}.`
          );
        }
      };

      // Synchroniser aussi lorsque l'utilisateur revient sur l'onglet après avoir changé de compte dans MetaMask
      const handleVisibilityOrFocus = async () => {
        try {
          const accounts: string[] = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts && accounts.length > 0) {
            const active = ethers.getAddress(accounts[0]);
            setRealAccount((prev) => (prev !== active ? active : prev));
          } else {
            setRealAccount(null);
          }
        } catch {
          // Ignorer silencieusement
        }
      };

      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);
      window.addEventListener('focus', handleVisibilityOrFocus);

      return () => {
        window.removeEventListener('focus', handleVisibilityOrFocus);
        if (window.ethereum?.removeListener) {
          window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
          window.ethereum.removeListener('chainChanged', handleChainChanged);
        }
      };
    }
  }, [info, success, warning]);

  const connectWallet = useCallback(async () => {
    if (!BlockchainProvider.isMetaMaskInstalled()) {
      error(
        'MetaMask introuvable',
        "Veuillez installer l'extension MetaMask pour utiliser cette application."
      );
      return;
    }

    try {
      setIsConnecting(true);
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (accounts && accounts.length > 0) {
        const connectedAddress = ethers.getAddress(accounts[0]);
        setRealAccount(connectedAddress);

        const provider = BlockchainProvider.getBrowserProvider();
        const network = await provider.getNetwork();
        const currentChainId = Number(network.chainId);
        setChainId(currentChainId);

        if (isDemoMode) {
          setIsDemoMode(false);
          localStorage.setItem('tender_demo_mode', 'false');
        }

        success(
          'Connexion réussie',
          `Connecté avec ${connectedAddress.substring(0, 6)}...${connectedAddress.substring(connectedAddress.length - 4)}`
        );

        if (currentChainId !== SEPOLIA_CHAIN_ID) {
          warning(
            'Réseau différent',
            `Vous n'êtes pas sur ${CONTRACTS_CONFIG.sepoliaParams.chainName}. Veuillez basculer vers Sepolia.`
          );
        }
      }
    } catch (err: any) {
      console.error('Erreur connexion wallet:', err);
      error('Échec de la connexion', BlockchainProvider.humanizeError(err));
    } finally {
      setIsConnecting(false);
    }
  }, [error, isDemoMode, success, warning]);

  /**
   * Ouvre explicitement le sélecteur de comptes MetaMask (EIP-2255 wallet_requestPermissions)
   * afin d'autoriser et basculer vers un autre portefeuille (Jury, Entreprise, Admin).
   */
  const switchAccount = useCallback(async () => {
    if (!BlockchainProvider.isMetaMaskInstalled() || !window.ethereum) {
      error('MetaMask introuvable', "Veuillez installer l'extension MetaMask.");
      return;
    }

    try {
      setIsConnecting(true);
      await window.ethereum.request({
        method: 'wallet_requestPermissions',
        params: [{ eth_accounts: {} }],
      });

      const accounts: string[] = await window.ethereum.request({ method: 'eth_accounts' });
      if (accounts && accounts.length > 0) {
        const selectedAddress = ethers.getAddress(accounts[0]);
        setRealAccount(selectedAddress);

        const provider = BlockchainProvider.getBrowserProvider();
        const network = await provider.getNetwork();
        setChainId(Number(network.chainId));

        if (isDemoMode) {
          setIsDemoMode(false);
          localStorage.setItem('tender_demo_mode', 'false');
        }

        success(
          'Changement de compte effectué',
          `Compte actif : ${selectedAddress.substring(0, 6)}...${selectedAddress.substring(selectedAddress.length - 4)}`
        );
      }
    } catch (err: any) {
      console.error('Erreur sélection compte MetaMask:', err);
      error('Sélection annulée', BlockchainProvider.humanizeError(err));
    } finally {
      setIsConnecting(false);
    }
  }, [error, isDemoMode, success]);

  const disconnectWallet = useCallback(async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      localStorage.setItem('tender_demo_mode', 'false');
      info('Mode Démonstration quitté', 'Retour à la navigation publique.');
      return;
    }

    // Révoquer la permission du site dans MetaMask (EIP-2255) pour permettre de choisir un autre compte à la reconnexion
    if (window.ethereum) {
      try {
        await window.ethereum.request({
          method: 'wallet_revokePermissions',
          params: [{ eth_accounts: {} }],
        });
      } catch {
        // Ignorer si la version de MetaMask ne supporte pas wallet_revokePermissions
      }
    }

    setRealAccount(null);
    info('Déconnexion', "Votre portefeuille a été déconnecté de l'application.");
  }, [info, isDemoMode]);

  const switchToSepolia = useCallback(async () => {
    try {
      await BlockchainProvider.switchToSepolia();
      const provider = BlockchainProvider.getBrowserProvider();
      const network = await provider.getNetwork();
      setChainId(Number(network.chainId));
      success('Réseau changé', `Connexion établie avec ${CONTRACTS_CONFIG.sepoliaParams.chainName}.`);
    } catch (err: any) {
      console.error('Erreur changement réseau:', err);
      error('Changement de réseau échoué', BlockchainProvider.humanizeError(err));
    }
  }, [error, success]);

  const toggleDemoMode = useCallback(() => {
    setIsDemoMode((prev) => {
      const next = !prev;
      localStorage.setItem('tender_demo_mode', String(next));
      if (next) {
        info(
          'Mode Démonstration activé',
          'Simulation locale (Admin, Jury prédéfini, Entreprise sans inscription) sans modifier la blockchain.'
        );
      } else {
        info('Mode Démonstration désactivé', 'Retour aux interactions réelles avec MetaMask.');
      }
      return next;
    });
  }, [info]);

  // En Mode Démo, on modifie uniquement le rôle simulé sans altérer realAccount
  const setDemoRole = useCallback((role: UserRole) => {
    setDemoRoleState(role);
  }, []);

  const simulatedAccount =
    demoRole === 'admin'
      ? MOCK_ADMIN_ADDRESS
      : demoRole === 'jury'
      ? MOCK_JURY_ADDRESS
      : demoRole === 'company'
      ? MOCK_COMPANY_ADDRESS
      : null;

  return (
    <WalletContext.Provider
      value={{
        account: isDemoMode ? simulatedAccount : realAccount,
        chainId: isDemoMode ? SEPOLIA_CHAIN_ID : chainId,
        isSepolia: isDemoMode ? true : isSepolia,
        isConnected: isDemoMode ? Boolean(simulatedAccount) : isConnected,
        isConnecting,
        isMetaMaskInstalled,
        connectWallet,
        switchAccount,
        disconnectWallet,
        switchToSepolia,
        isDemoMode,
        toggleDemoMode,
        demoRole,
        setDemoRole,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
};

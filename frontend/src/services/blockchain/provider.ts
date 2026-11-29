import { ethers } from 'ethers';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID, SEPOLIA_HEX_CHAIN_ID } from '../../config/contracts';

declare global {
  interface Window {
    ethereum?: any;
  }
}

export class BlockchainProvider {
  private static fallbackProvider: ethers.JsonRpcProvider | null = null;

  /**
   * Vérifie si MetaMask (ou un provider compatible EIP-1193) est installé
   */
  static isMetaMaskInstalled(): boolean {
    return typeof window !== 'undefined' && Boolean(window.ethereum);
  }

  /**
   * Retourne une instance de BrowserProvider (MetaMask)
   */
  static getBrowserProvider(): ethers.BrowserProvider {
    if (!this.isMetaMaskInstalled()) {
      throw new Error("MetaMask n'est pas installé sur ce navigateur.");
    }
    return new ethers.BrowserProvider(window.ethereum);
  }

  /**
   * Retourne un provider de lecture sur le réseau cible (MetaMask si sur le bon réseau, sinon RPC configuré)
   */
  static async getReadProvider(): Promise<ethers.Provider> {
    if (this.isMetaMaskInstalled()) {
      try {
        const browserProvider = this.getBrowserProvider();
        const network = await browserProvider.getNetwork();
        if (Number(network.chainId) === SEPOLIA_CHAIN_ID) {
          return browserProvider;
        }
      } catch {
        // Fallback sur RPC configuré
      }
    }
    if (!this.fallbackProvider) {
      this.fallbackProvider = new ethers.JsonRpcProvider(CONTRACTS_CONFIG.rpcUrl, SEPOLIA_CHAIN_ID);
    }
    return this.fallbackProvider;
  }

  /**
   * Vérifie qu'un smart contract est bien déployé à l'adresse donnée sur le provider courant.
   * Lève une erreur explicite en cas de panne RPC ou d'absence de bytecode.
   */
  static async assertContractDeployed(
    address: string,
    contractLabel: string,
    provider: ethers.Provider
  ): Promise<void> {
    if (!address || !ethers.isAddress(address) || address === ethers.ZeroAddress) {
      throw new Error(`L'adresse du contrat ${contractLabel} n'est pas configurée.`);
    }
    const code = await provider.getCode(address);
    if (!code || code === '0x') {
      throw new Error(
        `Aucun contrat ${contractLabel} trouvé à l'adresse ${address} sur ce réseau (Chain ID ${SEPOLIA_CHAIN_ID}).`
      );
    }
  }

  /**
   * Vérifie que MetaMask est sur le réseau attendu (Sepolia par défaut) et retourne le Signer
   */
  static async getVerifiedSepoliaSigner(): Promise<ethers.Signer> {
    if (!this.isMetaMaskInstalled()) {
      throw new Error("MetaMask n'est pas installé sur ce navigateur.");
    }
    const provider = this.getBrowserProvider();
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
      throw new Error(
        `Mauvais réseau détecté. Veuillez basculer sur ${CONTRACTS_CONFIG.sepoliaParams.chainName} (Chain ID ${SEPOLIA_CHAIN_ID}) avant de signer.`
      );
    }
    return await provider.getSigner();
  }

  /**
   * Retourne le signer connecté
   */
  static async getSigner(): Promise<ethers.Signer> {
    return await this.getVerifiedSepoliaSigner();
  }

  /**
   * Vérifie si le réseau connecté correspond au réseau cible (Sepolia)
   */
  static async isSepoliaNetwork(): Promise<boolean> {
    try {
      const provider = this.getBrowserProvider();
      const network = await provider.getNetwork();
      return Number(network.chainId) === SEPOLIA_CHAIN_ID;
    } catch {
      return false;
    }
  }

  /**
   * Demande à MetaMask de basculer vers le réseau cible (Ethereum Sepolia)
   */
  static async switchToSepolia(): Promise<void> {
    if (!this.isMetaMaskInstalled()) {
      throw new Error("MetaMask n'est pas détecté.");
    }

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: SEPOLIA_HEX_CHAIN_ID }],
      });
    } catch (switchError: any) {
      if (switchError.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [CONTRACTS_CONFIG.sepoliaParams],
        });
      } else {
        throw switchError;
      }
    }
  }

  /**
   * Décode et humanise les erreurs blockchain courantes
   */
  static humanizeError(error: any): string {
    if (!error) return 'Une erreur inconnue est survenue.';

    const message = error.shortMessage || error.reason || error.message || String(error);

    if (
      error.code === 4001 ||
      error.code === 'ACTION_REJECTED' ||
      message.includes('user rejected') ||
      message.includes('User rejected')
    ) {
      return "Transaction refusée par l'utilisateur dans MetaMask.";
    }
    if (message.includes('insufficient funds')) {
      return 'Fonds ETH insuffisants pour couvrir les frais de gas.';
    }
    if (message.includes('Commitment mismatch')) {
      return "Échec de vérification cryptographique : le montant, le délai ou le salt ne correspondent pas à l'engagement scellé initial.";
    }
    if (message.includes('Vote commitment mismatch')) {
      return "Échec de vérification du vote : le choix d'offre ou le salt ne correspondent pas au vote scellé engagé.";
    }
    if (message.includes('Wrong phase')) {
      return "L'appel d'offres n'est pas dans la phase requise. Si l'échéance précédente est dépassée, cliquez d'abord sur « Avancer Phase ».";
    }
    if (message.includes('Submission deadline passed')) {
      return 'La date limite de soumission des offres est dépassée.';
    }
    if (message.includes('Reveal deadline passed')) {
      return 'La date limite de révélation des offres est dépassée.';
    }
    if (message.includes('Commit deadline passed')) {
      return "La date limite d'engagement des votes du jury est dépassée.";
    }
    if (message.includes('Vote reveal deadline passed')) {
      return 'La date limite de révélation des votes est dépassée.';
    }
    if (message.includes('Already submitted')) {
      return 'Cette adresse a déjà déposé une offre pour cet appel d’offres.';
    }
    if (message.includes('Not offer owner')) {
      return "Seule l'adresse ayant soumis cette offre est autorisée à la révéler.";
    }
    if (message.includes('Already revealed')) {
      return 'Cette offre ou ce vote a déjà été révélé sur la blockchain.';
    }
    if (message.includes('Already committed')) {
      return 'Vous avez déjà engagé votre vote scellé pour cet appel d’offres.';
    }
    if (message.includes('Not authorized jury member')) {
      return "Votre adresse ne fait pas partie du snapshot du jury autorisé pour cet appel d'offres.";
    }
    if (message.includes('Empty jury')) {
      return "Impossible de créer un appel d'offres : aucun membre actif du jury n'est enregistré dans Registry.sol.";
    }
    if (message.includes('Already registered') || message.includes('Duplicate jury member')) {
      return 'Cette adresse est déjà enregistrée comme membre actif du jury dans Registry.';
    }
    if (message.includes('Not registered')) {
      return "Cette adresse n'est pas un membre actif du jury dans Registry.";
    }
    if (message.includes('Invalid address')) {
      return "L'adresse fournie est invalide ou nulle.";
    }
    if (message.includes('Transition not available')) {
      return "La transition vers la phase suivante n'est pas encore possible sur la blockchain (échéance ou quorum non atteint).";
    }
    if (message.includes('Not awaiting second session')) {
      return "Ce marché n'est pas en attente de programmation d'une deuxième session.";
    }
    if (message.includes('Second session already started')) {
      return 'La deuxième session de vote a déjà démarré.';
    }
    if (message.includes('Quorum not met')) {
      return "Le quorum requis n'est pas atteint pour autoriser cette étape.";
    }
    if (message.includes('Tender already finalized')) {
      return 'Cet appel d’offres est déjà clôturé ou terminé.';
    }
    if (message.includes('OwnableUnauthorizedAccount')) {
      return "Action réservée à l'administrateur propriétaire du contrat (owner).";
    }

    return message.length > 160 ? `${message.substring(0, 157)}...` : message;
  }
}

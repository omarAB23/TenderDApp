import { ethers } from 'ethers';
import { CONTRACTS_CONFIG } from '../../config/contracts';
import { BlockchainProvider } from './provider';
import { TenderMetadataStore } from '../../utils/tenderMetadataStore';

export class RegistryService {
  private static async getReadContract(): Promise<ethers.Contract> {
    const address = CONTRACTS_CONFIG.registry.address;
    if (!this.isConfigured()) {
      throw new Error(
        "L'adresse du contrat Registry n'est pas configurée (VITE_REGISTRY_ADDRESS)."
      );
    }
    const provider = await BlockchainProvider.getReadProvider();
    await BlockchainProvider.assertContractDeployed(address, 'Registry', provider);
    return new ethers.Contract(address, CONTRACTS_CONFIG.registry.abi, provider);
  }

  private static async getWriteContract(): Promise<ethers.Contract> {
    const address = CONTRACTS_CONFIG.registry.address;
    if (!this.isConfigured()) {
      throw new Error(
        "L'adresse du contrat Registry n'est pas configurée (VITE_REGISTRY_ADDRESS)."
      );
    }
    const signer = await BlockchainProvider.getVerifiedSepoliaSigner();
    return new ethers.Contract(address, CONTRACTS_CONFIG.registry.abi, signer);
  }

  /**
   * Vérifie si le contrat Registry est configuré avec une adresse valide
   */
  static isConfigured(): boolean {
    return Boolean(
      CONTRACTS_CONFIG.registry.address &&
        ethers.isAddress(CONTRACTS_CONFIG.registry.address) &&
        CONTRACTS_CONFIG.registry.address !== ethers.ZeroAddress
    );
  }

  static getContractAddress(): string {
    return CONTRACTS_CONFIG.registry.address || '';
  }

  /**
   * Récupère l'adresse du propriétaire (Admin) en levant une erreur si la lecture échoue
   */
  static async getOwnerStrict(): Promise<string> {
    const contract = await this.getReadContract();
    const owner: string = await contract.owner();
    if (!owner || !ethers.isAddress(owner)) {
      throw new Error('Impossible de lire owner() sur le contrat Registry.');
    }
    return ethers.getAddress(owner);
  }

  /**
   * Récupère l'adresse du propriétaire (Admin)
   */
  static async getOwner(): Promise<string> {
    if (!this.isConfigured()) return '';
    try {
      return await this.getOwnerStrict();
    } catch (err) {
      console.error('Erreur récupération owner Registry:', err);
      return '';
    }
  }

  /**
   * Vérifie strictement si une adresse est membre actif du jury dans Registry.sol
   * (propage toute erreur RPC afin de ne jamais accorder par défaut le rôle Entreprise)
   */
  static async isJuryMemberStrict(address: string): Promise<boolean> {
    if (!address || !ethers.isAddress(address)) {
      throw new Error('Adresse utilisateur invalide.');
    }
    const contract = await this.getReadContract();
    const result = await contract.isJuryMember(address);
    return Boolean(result);
  }

  /**
   * Vérifie si une adresse est un membre actif du jury
   */
  static async isJuryMember(address: string): Promise<boolean> {
    if (!this.isConfigured() || !address) return false;
    try {
      return await this.isJuryMemberStrict(address);
    } catch (err) {
      console.error('Erreur vérification membre jury Registry:', err);
      return false;
    }
  }

  /**
   * Retourne la liste directe des membres actifs du jury depuis le tableau on-chain de Registry.sol
   */
  static async getJuryMembers(): Promise<string[]> {
    if (!this.isConfigured()) return [];
    const contract = await this.getReadContract();
    const members: string[] = await contract.getJuryMembers();
    return members.map((m) => ethers.getAddress(m));
  }

  /**
   * Retourne le nombre de membres actifs du jury dans Registry.sol
   */
  static async getJuryMemberCount(): Promise<number> {
    if (!this.isConfigured()) return 0;
    try {
      const contract = await this.getReadContract();
      const count = await contract.getJuryMemberCount();
      return Number(count);
    } catch (err) {
      console.error('Erreur lecture getJuryMemberCount Registry:', err);
      return 0;
    }
  }

  /**
   * Ajoute un membre du jury dans Registry.sol (réservé à owner)
   */
  static async registerJuryMember(
    memberAddress: string
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.registerJuryMember(memberAddress);
    return await tx.wait();
  }

  /**
   * Révoque un membre du jury dans Registry.sol (réservé à owner)
   */
  static async revokeJuryMember(
    memberAddress: string
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.revokeJuryMember(memberAddress);
    return await tx.wait();
  }

  /**
   * Récupère la liste des membres actifs depuis `Registry.getJuryMembers()` et complète
   * éventuellement avec les membres révoqués issus des événements récents.
   */
  static async getAllJuryMembersWithStatus(): Promise<
    { address: string; name?: string; isAuthorized: boolean }[]
  > {
    if (!this.isConfigured()) return [];

    const contract = await this.getReadContract();
    const activeAddresses: string[] = await contract.getJuryMembers();
    const activeSet = new Set<string>(activeAddresses.map((a) => ethers.getAddress(a)));
    const allKnown = new Set<string>(activeSet);

    // Lecture optionnelle des événements récents pour afficher aussi les jurés révoqués
    try {
      const provider = await BlockchainProvider.getReadProvider();
      const latestBlock = await provider.getBlockNumber();
      const fromBlock = Math.max(0, latestBlock - 40000);
      const events = await contract.queryFilter(
        contract.filters.JuryMemberRegistered(),
        fromBlock,
        latestBlock
      );
      for (const ev of events) {
        if ('args' in ev && ev.args && ev.args[0]) {
          allKnown.add(ethers.getAddress(ev.args[0]));
        }
      }
    } catch {
      // Certains RPC publics limitent eth_getLogs : la source primaire getJuryMembers() reste garantie
    }

    return Array.from(allKnown).map((addr) => ({
      address: addr,
      name: TenderMetadataStore.getEntityName(addr),
      isAuthorized: activeSet.has(addr),
    }));
  }
}

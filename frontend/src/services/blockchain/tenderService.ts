import { ethers } from 'ethers';
import { CONTRACTS_CONFIG } from '../../config/contracts';
import { BlockchainProvider } from './provider';
import { TenderMetadataStore } from '../../utils/tenderMetadataStore';
import { apiClient } from '../api/apiClient';
import type {
  TenderData,
  OfferData,
  TenderPhase,
  AutomationStatusResponse,
} from '../../types';

export class TenderService {
  private static async getReadContract(): Promise<ethers.Contract> {
    const address = CONTRACTS_CONFIG.tenderManager.address;
    if (!this.isConfigured()) {
      throw new Error(
        "L'adresse du contrat TenderManager n'est pas configurée (VITE_TENDER_MANAGER_ADDRESS)."
      );
    }
    const provider = await BlockchainProvider.getReadProvider();
    await BlockchainProvider.assertContractDeployed(address, 'TenderManager', provider);
    return new ethers.Contract(address, CONTRACTS_CONFIG.tenderManager.abi, provider);
  }

  private static async getWriteContract(): Promise<ethers.Contract> {
    const address = CONTRACTS_CONFIG.tenderManager.address;
    if (!this.isConfigured()) {
      throw new Error(
        "L'adresse du contrat TenderManager n'est pas configurée dans VITE_TENDER_MANAGER_ADDRESS."
      );
    }
    const signer = await BlockchainProvider.getVerifiedSepoliaSigner();
    return new ethers.Contract(address, CONTRACTS_CONFIG.tenderManager.abi, signer);
  }

  static isConfigured(): boolean {
    return Boolean(
      CONTRACTS_CONFIG.tenderManager.address &&
        ethers.isAddress(CONTRACTS_CONFIG.tenderManager.address) &&
        CONTRACTS_CONFIG.tenderManager.address !== ethers.ZeroAddress
    );
  }

  static getContractAddress(): string {
    return CONTRACTS_CONFIG.tenderManager.address || '';
  }

  static async getOwnerStrict(): Promise<string> {
    const contract = await this.getReadContract();
    const owner: string = await contract.owner();
    if (!owner || !ethers.isAddress(owner)) {
      throw new Error('Impossible de lire owner() sur le contrat TenderManager.');
    }
    return ethers.getAddress(owner);
  }

  static async getOwner(): Promise<string> {
    if (!this.isConfigured()) return '';
    try {
      return await this.getOwnerStrict();
    } catch (err) {
      console.error('Erreur getOwner TenderManager:', err);
      return '';
    }
  }

  static async getRegistryAddress(): Promise<string> {
    if (!this.isConfigured()) return '';
    try {
      const contract = await this.getReadContract();
      return await contract.registry();
    } catch (err) {
      console.error('Erreur lecture registry() sur TenderManager:', err);
      return '';
    }
  }

  static async getProchainAppelOffreId(): Promise<number> {
    if (!this.isConfigured()) return 1;
    try {
      const contract = await this.getReadContract();
      const nextId = await contract.prochainAppelOffreId();
      return Number(nextId);
    } catch (err) {
      console.error('Erreur prochainAppelOffreId:', err);
      return 1;
    }
  }

  static async getAppelOffre(tenderId: number): Promise<TenderData> {
    const contract = await this.getReadContract();
    const data = await contract.getAppelOffre(tenderId);
    const localMeta = TenderMetadataStore.getForTender(
      this.getContractAddress(),
      Number(data.id),
      data.cidCahierDesCharges
    );

    return {
      id: Number(data.id),
      cidCahierDesCharges: data.cidCahierDesCharges,
      dateDebutPhase: Number(data.dateDebutPhase),
      dateFinSoumission: Number(data.dateFinSoumission),
      dateFinRevelationOffres: Number(data.dateFinRevelationOffres),
      dateFinEngagementVotes: Number(data.dateFinEngagementVotes),
      dateFinRevelationVotes: Number(data.dateFinRevelationVotes),
      dureeRevelationOffres: Number(data.dureeRevelationOffres),
      dureeEngagementVotes: Number(data.dureeEngagementVotes),
      dureeRevelationVotes: Number(data.dureeRevelationVotes),
      dureeDeuxiemeSession: Number(data.dureeDeuxiemeSession || 600),
      etat: Number(data.etat) as TenderPhase,
      nombreOffres: Number(data.nombreOffres),
      totalMembres: Number(data.totalMembres),
      quorumRequis: Number(data.quorumRequis),
      nombreVotesEngages: Number(data.nombreVotesEngages),
      votesSessionCourante: Number(data.votesSessionCourante),
      nombreVotesReveles: Number(data.nombreVotesReveles),
      numeroSession: Number(data.numeroSession || 1),
      offreGagnanteId: Number(data.offreGagnanteId),
      estCloture: Boolean(data.estCloture),
      title: localMeta?.title,
      reference: localMeta?.reference,
      description: localMeta?.description,
    };
  }

  static async getAllAppelsOffres(): Promise<TenderData[]> {
    if (!this.isConfigured()) return [];
    try {
      const nextId = await this.getProchainAppelOffreId();
      const total = nextId - 1;
      if (total <= 0) return [];

      const promises: Promise<TenderData>[] = [];
      for (let i = 1; i <= total; i++) {
        promises.push(this.getAppelOffre(i));
      }
      const list = await Promise.all(promises);
      return list.sort((a, b) => b.id - a.id);
    } catch (err) {
      console.error('Erreur getAllAppelsOffres:', err);
      return [];
    }
  }

  static async peutAvancerPhase(
    tenderId: number
  ): Promise<{ possible: boolean; raison: string }> {
    if (!this.isConfigured()) return { possible: false, raison: 'Non configuré' };
    try {
      const contract = await this.getReadContract();
      const [possible, raison] = await contract.peutAvancerPhase(BigInt(tenderId));
      return { possible: Boolean(possible), raison: String(raison) };
    } catch {
      return { possible: false, raison: 'Erreur lecture' };
    }
  }

  static async getOffre(tenderId: number, offerId: number): Promise<OfferData> {
    const contract = await this.getReadContract();
    const data = await contract.getOffre(tenderId, offerId);
    return {
      id: Number(data.id),
      entreprise: data.entreprise,
      commitment: data.commitment,
      hashDocument: data.hashDocument,
      cidDocument: data.cidDocument,
      montant: BigInt(data.montant),
      delai: Number(data.delai),
      nombreVotes: Number(data.nombreVotes),
      estRevelee: Boolean(data.estRevelee),
    };
  }

  static async getAllOffresForTender(tenderId: number, nombreOffres: number): Promise<OfferData[]> {
    if (!this.isConfigured() || nombreOffres <= 0) return [];
    try {
      const promises: Promise<OfferData>[] = [];
      for (let i = 1; i <= nombreOffres; i++) {
        promises.push(this.getOffre(tenderId, i));
      }
      return await Promise.all(promises);
    } catch (err) {
      console.error('Erreur getAllOffresForTender:', err);
      return [];
    }
  }

  static async getCompanyOfferForTender(
    tenderId: number,
    nombreOffres: number,
    companyAddress: string
  ): Promise<OfferData | null> {
    if (!companyAddress || nombreOffres <= 0) return null;
    const offers = await this.getAllOffresForTender(tenderId, nombreOffres);
    return (
      offers.find((o) => o.entreprise.toLowerCase() === companyAddress.toLowerCase()) || null
    );
  }

  /**
   * Notifie de façon non bloquante le scheduler backend Express afin qu'il vérifie
   * immédiatement si le quorum ou une échéance permet d'avancer la phase.
   */
  static triggerBackendAutomationCheck(): void {
    apiClient.post('/api/automation/check-now').catch(() => {
      // Silencieux si le backend n'est pas joignable à cet instant
    });
  }

  static async getAutomationStatus(): Promise<AutomationStatusResponse | null> {
    try {
      const res = await apiClient.get<AutomationStatusResponse>('/api/automation/status', {
        timeout: 4000,
      });
      return res.data;
    } catch {
      return null;
    }
  }

  static async creerAppelOffre(
    cid: string,
    dureeSoumission: number,
    dureeRevelationOffres: number,
    dureeEngagementVotes: number,
    dureeRevelationVotes: number
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.creerAppelOffre(
      cid,
      BigInt(dureeSoumission),
      BigInt(dureeRevelationOffres),
      BigInt(dureeEngagementVotes),
      BigInt(dureeRevelationVotes)
    );
    const receipt = await tx.wait();
    this.triggerBackendAutomationCheck();
    return receipt;
  }

  static async soumettreOffre(
    tenderId: number,
    commitment: string,
    hashDocument: string,
    cidDocument: string
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.soumettreOffre(
      BigInt(tenderId),
      commitment,
      hashDocument,
      cidDocument
    );
    return await tx.wait();
  }

  static async revelerOffre(
    tenderId: number,
    offerId: number,
    montant: bigint | string | number,
    delai: number,
    salt: string
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.revelerOffre(
      BigInt(tenderId),
      BigInt(offerId),
      BigInt(montant),
      BigInt(delai),
      salt
    );
    return await tx.wait();
  }

  static async engagerVote(
    tenderId: number,
    commitment: string
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.engagerVote(BigInt(tenderId), commitment);
    return await tx.wait();
  }

  static async revelerVote(
    tenderId: number,
    offerId: number,
    salt: string
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.revelerVote(BigInt(tenderId), BigInt(offerId), salt);
    return await tx.wait();
  }

  static async programmerDeuxiemeSession(
    tenderId: number,
    dureeSecondes: number
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.programmerDeuxiemeSession(
      BigInt(tenderId),
      BigInt(dureeSecondes)
    );
    const receipt = await tx.wait();
    this.triggerBackendAutomationCheck();
    return receipt;
  }

  static async modifierDureeDeuxiemeSession(
    tenderId: number,
    dureeSecondes: number
  ): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.modifierDureeDeuxiemeSession(
      BigInt(tenderId),
      BigInt(dureeSecondes)
    );
    return await tx.wait();
  }

  static async avancerPhase(tenderId: number): Promise<ethers.ContractTransactionReceipt> {
    const contract = await this.getWriteContract();
    const tx = await contract.avancerPhase(BigInt(tenderId));
    return await tx.wait();
  }

  static async hasCompanySubmitted(tenderId: number, companyAddress: string): Promise<boolean> {
    if (!this.isConfigured() || !companyAddress) return false;
    try {
      const contract = await this.getReadContract();
      return await contract.aSoumis(BigInt(tenderId), companyAddress);
    } catch {
      return false;
    }
  }

  static async isJuryAuthorizedForTender(
    tenderId: number,
    juryAddress: string
  ): Promise<boolean> {
    if (!this.isConfigured() || !juryAddress) return false;
    try {
      const contract = await this.getReadContract();
      return await contract.juryAutorisePourAppel(BigInt(tenderId), juryAddress);
    } catch {
      return false;
    }
  }

  static async hasJuryCommittedVote(tenderId: number, juryAddress: string): Promise<boolean> {
    if (!this.isConfigured() || !juryAddress) return false;
    try {
      const contract = await this.getReadContract();
      return await contract.aEngageVote(BigInt(tenderId), juryAddress);
    } catch {
      return false;
    }
  }

  static async getJuryVoteCommitment(tenderId: number, juryAddress: string): Promise<string> {
    if (!this.isConfigured() || !juryAddress) return ethers.ZeroHash;
    try {
      const contract = await this.getReadContract();
      return await contract.engagementsVotes(BigInt(tenderId), juryAddress);
    } catch {
      return ethers.ZeroHash;
    }
  }

  static async hasJuryRevealedVote(tenderId: number, juryAddress: string): Promise<boolean> {
    if (!this.isConfigured() || !juryAddress) return false;
    try {
      const contract = await this.getReadContract();
      return await contract.aReveleVote(BigInt(tenderId), juryAddress);
    } catch {
      return false;
    }
  }

  /**
   * Abonnement aux événements temps réel de TenderManager + synchronisation périodique légère
   * afin d'actualiser automatiquement les écrans après chaque transition déclenchée par le backend.
   */
  static subscribeToUpdates(onUpdate: () => void, pollIntervalMs = 12000): () => void {
    let activeContract: ethers.Contract | null = null;
    let isCancelled = false;

    const trigger = () => {
      if (!isCancelled) onUpdate();
    };

    if (this.isConfigured()) {
      this.getReadContract()
        .then((contract) => {
          if (isCancelled) return;
          activeContract = contract;
          const events = [
            'PhaseChanged',
            'PhaseChangee',
            'VoteCommitted',
            'QuorumReached',
            'QuorumNotReached',
            'SecondSessionScheduled',
            'SecondSessionStarted',
            'VoteRevealed',
            'TenderClosed',
            'OffreSoumise',
            'OffreRevelee',
          ];
          for (const evName of events) {
            try {
              contract.on(evName, trigger);
            } catch {
              // Ignorer si l'événement n'est pas filtrable sur le RPC courant
            }
          }
        })
        .catch(() => {
          // Le repli périodique prendra le relais
        });
    }

    const intervalId = window.setInterval(trigger, pollIntervalMs);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
      if (activeContract) {
        try {
          activeContract.removeAllListeners();
        } catch {}
      }
    };
  }

  static async getTenderTransactions(
    tenderId: number
  ): Promise<{ creationTx?: string; closingTx?: string }> {
    if (!this.isConfigured()) return {};
    try {
      const contract = await this.getReadContract();
      const [createdEvents, closedEvents] = await Promise.all([
        contract.queryFilter(contract.filters.AppelOffreCree(BigInt(tenderId)), 0, 'latest'),
        contract.queryFilter(contract.filters.AppelOffreCloture(BigInt(tenderId)), 0, 'latest'),
      ]);

      return {
        creationTx: createdEvents[0]?.transactionHash,
        closingTx: closedEvents[closedEvents.length - 1]?.transactionHash,
      };
    } catch (err) {
      console.warn('Impossible de récupérer les transactions associées:', err);
      return {};
    }
  }
}

export type UserRole = 'admin' | 'company' | 'jury' | 'unauthorized' | 'none';

export interface RoleState {
  isAdmin: boolean;
  isJury: boolean;
  detectedRole: UserRole;
  isChecking: boolean;
  roleError: string | null;
}

export enum TenderPhase {
  Soumission = 0,
  RevelationOffres = 1,
  EngagementVotes = 2,
  RevelationVotes = 3,
  Cloture = 4,
  QuorumNonAtteint = 5,
  QuorumNonAtteintFinal = 6,
}

export const TENDER_PHASE_LABELS: Record<TenderPhase, string> = {
  [TenderPhase.Soumission]: 'Soumission des offres (Commit)',
  [TenderPhase.RevelationOffres]: 'Révélation des offres (Reveal)',
  [TenderPhase.EngagementVotes]: 'Engagement des votes (Commit)',
  [TenderPhase.RevelationVotes]: 'Révélation des votes (Reveal)',
  [TenderPhase.Cloture]: 'Clôturé / Attribué',
  [TenderPhase.QuorumNonAtteint]: 'Quorum non atteint (2e session prévue)',
  [TenderPhase.QuorumNonAtteintFinal]: 'Non clôturé (Quorum final non atteint)',
};

export const TENDER_PHASE_BADGE_VARIANTS: Record<
  TenderPhase,
  { label: string; color: string; bg: string; border: string }
> = {
  [TenderPhase.Soumission]: {
    label: 'Soumission en cours',
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
  },
  [TenderPhase.RevelationOffres]: {
    label: 'Révélation des offres',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
  },
  [TenderPhase.EngagementVotes]: {
    label: 'Vote du jury (Commit)',
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/20',
  },
  [TenderPhase.RevelationVotes]: {
    label: 'Dépouillement des votes (Reveal)',
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/20',
  },
  [TenderPhase.Cloture]: {
    label: "Appel d'offres clôturé",
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
  },
  [TenderPhase.QuorumNonAtteint]: {
    label: 'Quorum S1 non atteint (2e convocation)',
    color: 'text-amber-300',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/30',
  },
  [TenderPhase.QuorumNonAtteintFinal]: {
    label: 'Échec quorum final (Sans résultat)',
    color: 'text-rose-400',
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/30',
  },
};

export function isTerminalPhase(etat: TenderPhase): boolean {
  return etat === TenderPhase.Cloture || etat === TenderPhase.QuorumNonAtteintFinal;
}

export interface TenderMetadata {
  title?: string;
  reference?: string;
  description?: string;
  specificationCid: string;
}

export interface TenderData {
  id: number;
  cidCahierDesCharges: string;
  dateDebutPhase: number;
  dateFinSoumission: number;
  dateFinRevelationOffres: number;
  dateFinEngagementVotes: number;
  dateFinRevelationVotes: number;
  dureeRevelationOffres: number;
  dureeEngagementVotes: number;
  dureeRevelationVotes: number;
  dureeDeuxiemeSession: number;
  etat: TenderPhase;
  nombreOffres: number;
  totalMembres: number;
  quorumRequis: number;
  nombreVotesEngages: number;
  votesSessionCourante: number;
  nombreVotesReveles: number;
  numeroSession: number;
  offreGagnanteId: number;
  estCloture: boolean;
  // Metadata optional
  title?: string;
  reference?: string;
  description?: string;
}

export interface OfferData {
  id: number;
  entreprise: string;
  commitment: string;
  hashDocument: string;
  cidDocument: string;
  montant: bigint;
  delai: number;
  nombreVotes: number;
  estRevelee: boolean;
}

export interface SavedOfferCommitment {
  tenderId: number;
  companyAddress: string;
  montant: string;
  delai: number;
  hashDocument: string;
  cidDocument: string;
  salt: string;
  commitment: string;
  createdAt: number;
}

export interface SavedVoteCommitment {
  contractAddress?: string;
  chainId?: number;
  tenderId: number;
  juryAddress: string;
  offerId: number;
  salt: string;
  commitment: string;
  createdAt: number;
}

export interface AutomationStatusResponse {
  enabled: boolean;
  cronSchedule: string;
  relayerAddress: string | null;
  contractAddress: string | null;
  chainId: number;
  isScanning: boolean;
  inFlightTenders: number[];
  lastCheckAt: string | null;
  lastError: string | null;
}

export interface IpfsUploadResponse {
  cid: string;
  gatewayUrl: string;
}

export interface IpfsHashOnlyResponse {
  cid: string;
}

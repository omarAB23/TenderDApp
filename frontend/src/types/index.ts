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
    label: 'Soumission ouverte',
    color: 'text-teal-800 dark:text-teal-300',
    bg: 'bg-teal-50 dark:bg-teal-500/15',
    border: 'border-teal-200 dark:border-teal-400/30',
  },
  [TenderPhase.RevelationOffres]: {
    label: 'Révélation des offres',
    color: 'text-amber-800 dark:text-amber-300',
    bg: 'bg-amber-50 dark:bg-amber-500/15',
    border: 'border-amber-200 dark:border-amber-400/30',
  },
  [TenderPhase.EngagementVotes]: {
    label: 'Vote du jury (Commit)',
    color: 'text-violet-800 dark:text-violet-300',
    bg: 'bg-violet-50 dark:bg-violet-500/15',
    border: 'border-violet-200 dark:border-violet-400/30',
  },
  [TenderPhase.RevelationVotes]: {
    label: 'Dépouillement (Reveal)',
    color: 'text-cyan-800 dark:text-cyan-300',
    bg: 'bg-cyan-50 dark:bg-cyan-500/15',
    border: 'border-cyan-200 dark:border-cyan-400/30',
  },
  [TenderPhase.Cloture]: {
    label: 'Marché clôturé',
    color: 'text-emerald-800 dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-500/15',
    border: 'border-emerald-200 dark:border-emerald-400/30',
  },
  [TenderPhase.QuorumNonAtteint]: {
    label: 'Quorum S1 non atteint (2e session)',
    color: 'text-orange-800 dark:text-orange-300',
    bg: 'bg-orange-50 dark:bg-orange-500/15',
    border: 'border-orange-200 dark:border-orange-400/30',
  },
  [TenderPhase.QuorumNonAtteintFinal]: {
    label: 'Sans suite (Quorum final non atteint)',
    color: 'text-rose-800 dark:text-rose-300',
    bg: 'bg-rose-50 dark:bg-rose-500/15',
    border: 'border-rose-200 dark:border-rose-400/30',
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

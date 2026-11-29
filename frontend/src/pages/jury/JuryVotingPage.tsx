import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { IpfsService } from '../../services/ipfs/ipfsService';
import { BlockchainProvider } from '../../services/blockchain/provider';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../../config/contracts';
import { generateSalt, computeVoteCommitment } from '../../utils/crypto';
import {
  downloadJsonFile,
  readJsonFile,
  formatAddress,
  formatEth,
  formatDateTime,
  formatRemainingTime,
  getActivePhaseDeadline,
} from '../../utils/formatters';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { TransactionStatusModal, type TxState } from '../../components/ui/TransactionStatusModal';
import { useToast } from '../../contexts/ToastContext';
import {
  Download,
  KeyRound,
  CheckCircle2,
  Clock,
  Coins,
  Upload,
  AlertTriangle,
  Lock,
  Vote,
  Users2,
  ExternalLink,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  TenderPhase,
  type TenderData,
  type OfferData,
  type SavedVoteCommitment,
} from '../../types';
import { MOCK_TENDERS, MOCK_OFFERS } from '../../services/mock/mockData';

function getVoteStorageKeys(contractAddress: string, tenderId: number, juryAddress: string): string[] {
  const lowerAcc = juryAddress.toLowerCase();
  const lowerContract = (contractAddress || 'demo').toLowerCase();
  return [
    `jury_vote_${lowerContract}_${tenderId}_${lowerAcc}`,
    `jury_vote_${tenderId}_${lowerAcc}`, // Rétrocompatibilité
  ];
}

function loadSavedVote(
  contractAddress: string,
  tenderId: number,
  juryAddress: string
): SavedVoteCommitment | null {
  for (const key of getVoteStorageKeys(contractAddress, tenderId, juryAddress)) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedVoteCommitment;
        if (parsed && parsed.salt && parsed.offerId) {
          return parsed;
        }
      }
    } catch {}
  }
  return null;
}

function persistSavedVote(
  contractAddress: string,
  tenderId: number,
  juryAddress: string,
  data: SavedVoteCommitment
): void {
  for (const key of getVoteStorageKeys(contractAddress, tenderId, juryAddress)) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {}
  }
}

export const JuryVotingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTenderId = searchParams.get('tenderId');
  const initialOfferId = searchParams.get('voteOfferId');

  const { account, chainId, isSepolia, isDemoMode } = useWallet();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<number>(
    initialTenderId ? Number(initialTenderId) : 0
  );
  const [offers, setOffers] = useState<OfferData[]>([]);
  const [selectedOfferId, setSelectedOfferId] = useState<number>(
    initialOfferId ? Number(initialOfferId) : 0
  );
  const [isAuthorizedInSnapshot, setIsAuthorizedInSnapshot] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Horloge locale 1s pour actualiser le compte à rebours visuel
  const [, setClockTick] = useState<number>(0);

  // État Commit & Sauvegarde du vote
  const [voteSalt, setVoteSalt] = useState<string>(() => generateSalt());
  const [hasCommittedVote, setHasCommittedVote] = useState<boolean>(false);
  const [hasRevealedVote, setHasRevealedVote] = useState<boolean>(false);
  const [justCommittedSuccess, setJustCommittedSuccess] = useState<boolean>(false);
  const [justRevealedSuccess, setJustRevealedSuccess] = useState<boolean>(false);

  // État Reveal (chargé depuis localStorage ou import JSON)
  const [savedVote, setSavedVote] = useState<SavedVoteCommitment | null>(null);
  const [revealOfferId, setRevealOfferId] = useState<number>(0);
  const [revealSalt, setRevealSalt] = useState<string>('');

  // Modal Transaction
  const [txState, setTxState] = useState<TxState>('idle');
  const [txHash, setTxHash] = useState<string>('');
  const [txError, setTxError] = useState<string>('');
  const [isTxModalOpen, setIsTxModalOpen] = useState<boolean>(false);
  const [modalTitle, setModalTitle] = useState<string>('Scrutin du Jury');

  useEffect(() => {
    const t = window.setInterval(() => setClockTick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  const contractAddr = isDemoMode
    ? CONTRACTS_CONFIG.tenderManager.address || '0x1111111111111111111111111111111111111111'
    : CONTRACTS_CONFIG.tenderManager.address;

  const fetchAllData = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        let loadedTenders: TenderData[] = [];
        if (isDemoMode) {
          loadedTenders = MOCK_TENDERS;
        } else {
          loadedTenders = await TenderService.getAllAppelsOffres();
        }
        setTenders(loadedTenders);

        let targetId = selectedTenderId;
        if (!targetId && loadedTenders.length > 0) {
          // Privilégier un marché en phase de vote ayant des offres, sinon un marché avec offres
          const bestMatch =
            loadedTenders.find(
              (t) =>
                (t.etat === TenderPhase.EngagementVotes ||
                  t.etat === TenderPhase.RevelationVotes) &&
                t.nombreOffres > 0
            ) ||
            loadedTenders.find(
              (t) =>
                t.etat === TenderPhase.EngagementVotes ||
                t.etat === TenderPhase.RevelationVotes
            ) ||
            loadedTenders.find((t) => t.nombreOffres > 0) ||
            loadedTenders[0];

          if (bestMatch) {
            targetId = bestMatch.id;
            setSelectedTenderId(targetId);
          }
        }

        if (!targetId) return;

        const activeTender = loadedTenders.find((t) => t.id === targetId);
        if (!activeTender) return;

        if (isDemoMode) {
          const revealedOff = (MOCK_OFFERS[targetId] || []).filter((o) => o.estRevelee);
          setOffers(revealedOff);
          setSelectedOfferId((prev) => {
            if (initialOfferId && revealedOff.some((o) => o.id === Number(initialOfferId))) {
              return Number(initialOfferId);
            }
            if (prev && revealedOff.some((o) => o.id === prev)) return prev;
            return revealedOff[0]?.id || 0;
          });
          setIsAuthorizedInSnapshot(true);
          setHasCommittedVote(targetId === 4);
          setHasRevealedVote(targetId === 4);
        } else {
          const [allOff, auth, comm, rev] = await Promise.all([
            activeTender.nombreOffres > 0
              ? TenderService.getAllOffresForTender(activeTender.id, activeTender.nombreOffres)
              : Promise.resolve([]),
            account
              ? TenderService.isJuryAuthorizedForTender(activeTender.id, account)
              : Promise.resolve(false),
            account
              ? TenderService.hasJuryCommittedVote(activeTender.id, account)
              : Promise.resolve(false),
            account
              ? TenderService.hasJuryRevealedVote(activeTender.id, account)
              : Promise.resolve(false),
          ]);

          const revealedOff = allOff.filter((o) => o.estRevelee);
          setOffers(revealedOff);
          setSelectedOfferId((prev) => {
            if (initialOfferId && revealedOff.some((o) => o.id === Number(initialOfferId))) {
              return Number(initialOfferId);
            }
            if (prev && revealedOff.some((o) => o.id === prev)) return prev;
            return revealedOff[0]?.id || 0;
          });

          setIsAuthorizedInSnapshot(auth);
          setHasCommittedVote(comm);
          setHasRevealedVote(rev);
        }

        if (account) {
          const found = loadSavedVote(contractAddr, targetId, account);
          setSavedVote(found);
          if (found) {
            setRevealOfferId(found.offerId);
            setRevealSalt(found.salt);
          } else if (!silent) {
            setRevealOfferId(0);
            setRevealSalt('');
          }
        }
      } catch (err) {
        console.error('Erreur chargement suivi vote jury:', err);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [account, contractAddr, initialOfferId, isDemoMode, selectedTenderId]
  );

  useEffect(() => {
    void fetchAllData(false);
  }, [fetchAllData]);

  // Abonnement automatique aux événements blockchain + synchronisation périodique
  useEffect(() => {
    if (isDemoMode) return;
    return TenderService.subscribeToUpdates(() => {
      void fetchAllData(true);
    }, 10000);
  }, [fetchAllData, isDemoMode]);

  // Régénérer un nouveau salt lorsqu'on change d'appel d'offres et réinitialiser les bannières locales
  useEffect(() => {
    setVoteSalt(generateSalt());
    setJustCommittedSuccess(false);
    setJustRevealedSuccess(false);
  }, [selectedTenderId, account]);

  const currentTender = tenders.find((t) => t.id === selectedTenderId);
  const nowSec = Math.floor(Date.now() / 1000);
  const activeDeadline = currentTender ? getActivePhaseDeadline(currentTender) : 0;

  const isPhaseCommit = currentTender?.etat === TenderPhase.EngagementVotes;
  const isPhaseReveal = currentTender?.etat === TenderPhase.RevelationVotes;
  const isWaitingSecondSession = currentTender?.etat === TenderPhase.QuorumNonAtteint;
  const isFailedFinalQuorum = currentTender?.etat === TenderPhase.QuorumNonAtteintFinal;
  const isClosed = currentTender?.etat === TenderPhase.Cloture;

  const isCommitWindowOpen =
    Boolean(currentTender) &&
    isPhaseCommit &&
    (isDemoMode || nowSec < currentTender!.dateFinEngagementVotes);

  const isRevealWindowOpen =
    Boolean(currentTender) &&
    isPhaseReveal &&
    (isDemoMode || nowSec < currentTender!.dateFinRevelationVotes);

  const buildCurrentVoteBackup = (): SavedVoteCommitment | null => {
    if (!account || !selectedTenderId || !selectedOfferId || !contractAddr) return null;
    const targetChainId = isDemoMode ? SEPOLIA_CHAIN_ID : chainId || SEPOLIA_CHAIN_ID;
    const commitment = computeVoteCommitment(
      contractAddr,
      targetChainId,
      selectedTenderId,
      account,
      selectedOfferId,
      voteSalt
    );
    return {
      contractAddress: contractAddr,
      chainId: targetChainId,
      tenderId: selectedTenderId,
      juryAddress: account,
      offerId: selectedOfferId,
      salt: voteSalt,
      commitment,
      createdAt: Date.now(),
    };
  };

  const handleExportVoteJson = (customBackup?: SavedVoteCommitment | null) => {
    const dataToExport = customBackup || savedVote || buildCurrentVoteBackup();
    if (!dataToExport || !account) {
      error('Aucune donnée à exporter', 'Sélectionnez d’abord une offre révélée.');
      return;
    }
    persistSavedVote(contractAddr, selectedTenderId, account, dataToExport);
    setSavedVote(dataToExport);
    downloadJsonFile(
      `sauvegarde_vote_ao_${selectedTenderId}_${account.substring(0, 6)}.json`,
      dataToExport
    );
    success(
      'Sauvegarde JSON téléchargée',
      'Conservez ce fichier pour pouvoir révéler votre vote depuis n’importe quel poste.'
    );
  };

  const handleCommitVote = async () => {
    if (!account) {
      error('Wallet non connecté', 'Veuillez connecter votre portefeuille MetaMask.');
      return;
    }
    if (!isDemoMode && !isSepolia) {
      error('Réseau invalide', 'Veuillez basculer sur Ethereum Sepolia.');
      return;
    }
    if (!isAuthorizedInSnapshot) {
      error('Non autorisé', 'Votre adresse ne fait pas partie du snapshot du jury pour ce marché.');
      return;
    }
    if (!selectedOfferId) {
      error('Aucune offre sélectionnée', 'Veuillez sélectionner une offre révélée à soutenir.');
      return;
    }

    const freshSalt = voteSalt || generateSalt();
    const targetChainId = isDemoMode ? SEPOLIA_CHAIN_ID : chainId || SEPOLIA_CHAIN_ID;
    const commitment = computeVoteCommitment(
      contractAddr,
      targetChainId,
      selectedTenderId,
      account,
      selectedOfferId,
      freshSalt
    );

    const backupPayload: SavedVoteCommitment = {
      contractAddress: contractAddr,
      chainId: targetChainId,
      tenderId: selectedTenderId,
      juryAddress: account,
      offerId: selectedOfferId,
      salt: freshSalt,
      commitment,
      createdAt: Date.now(),
    };

    // Sauvegarde automatique locale AVANT l'envoi de la transaction afin de ne jamais perdre le salt
    persistSavedVote(contractAddr, selectedTenderId, account, backupPayload);

    if (isDemoMode) {
      setSavedVote(backupPayload);
      setHasCommittedVote(true);
      setJustCommittedSuccess(true);
      setRevealOfferId(selectedOfferId);
      setRevealSalt(freshSalt);
      setModalTitle('Engagement du Vote Scellé');
      setTxState('success');
      setIsTxModalOpen(true);
      success('Vote engagé avec succès.', 'Votre engagement secret est enregistré en mode démo.');
      return;
    }

    try {
      setTxError('');
      setTxHash('');
      setModalTitle('Engagement du Vote Scellé (Commit)');
      setTxState('waiting_signature');
      setIsTxModalOpen(true);

      const receipt = await TenderService.engagerVote(selectedTenderId, commitment);

      setTxHash(receipt.hash);
      setTxState('success');
      setSavedVote(backupPayload);
      setHasCommittedVote(true);
      setJustCommittedSuccess(true);
      setRevealOfferId(selectedOfferId);
      setRevealSalt(freshSalt);
      success(
        'Vote engagé avec succès.',
        'Votre salt est sauvegardé localement. Le scrutin reste ouvert aux autres jurés jusqu’à la date limite avant le passage automatique au dépouillement.'
      );
      await fetchAllData(true);
    } catch (err: any) {
      console.error('Erreur engagement vote:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const handleFileUploadReveal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await readJsonFile<SavedVoteCommitment>(file);
      if (!data.salt || !data.offerId) {
        error('Fichier invalide', 'Ce fichier JSON ne contient pas offerId et salt.');
        return;
      }
      setRevealOfferId(Number(data.offerId));
      setRevealSalt(data.salt);
      if (account) {
        persistSavedVote(contractAddr, selectedTenderId, account, data);
        setSavedVote(data);
      }
      info('Sauvegarde restaurée', 'Vos données secrètes de révélation ont été chargées.');
    } catch (err: any) {
      error('Erreur lecture JSON', err.message);
    }
  };

  const handleRevealVote = async () => {
    if (!account) {
      error('Wallet non connecté', 'Veuillez connecter MetaMask.');
      return;
    }
    if (!revealOfferId || !revealSalt) {
      error(
        'Données de révélation introuvables.',
        'Veuillez importer votre fichier JSON de sauvegarde ou renseigner votre offre et votre salt.'
      );
      return;
    }

    if (isDemoMode) {
      setHasRevealedVote(true);
      setJustRevealedSuccess(true);
      setModalTitle('Révélation du Vote');
      setTxState('success');
      setIsTxModalOpen(true);
      success('Vote révélé avec succès.', 'Votre voix a été comptabilisée en mode démo.');
      return;
    }

    try {
      const onChainCommitment = await TenderService.getJuryVoteCommitment(selectedTenderId, account);
      if (!onChainCommitment || onChainCommitment === ethers.ZeroHash) {
        error('Vote non encore engagé.', "Aucun engagement n'a été trouvé pour votre adresse sur ce marché.");
        return;
      }

      const recomputed = computeVoteCommitment(
        CONTRACTS_CONFIG.tenderManager.address,
        chainId || SEPOLIA_CHAIN_ID,
        selectedTenderId,
        account,
        revealOfferId,
        revealSalt
      );

      if (recomputed.toLowerCase() !== onChainCommitment.toLowerCase()) {
        error(
          'Non-concordance cryptographique (Vote commitment mismatch)',
          "L'offre ou le salt ne correspondent pas au hash engagé sur la blockchain."
        );
        return;
      }

      setTxError('');
      setTxHash('');
      setModalTitle('Révélation du Vote (Reveal)');
      setTxState('waiting_signature');
      setIsTxModalOpen(true);

      const receipt = await TenderService.revelerVote(selectedTenderId, revealOfferId, revealSalt);
      setTxHash(receipt.hash);
      setTxState('success');
      setHasRevealedVote(true);
      setJustRevealedSuccess(true);
      success('Vote révélé avec succès.', 'Votre voix a été officiellement ajoutée au dépouillement.');
      await fetchAllData(true);
    } catch (err: any) {
      console.error('Erreur révélation vote:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const getSessionStatusLabel = (t: TenderData): string => {
    if (t.etat === TenderPhase.Soumission || t.etat === TenderPhase.RevelationOffres) {
      return 'En attente de la fin de révélation des offres';
    }
    if (t.etat === TenderPhase.EngagementVotes) {
      return t.numeroSession === 2
        ? 'Deuxième convocation (Session 2) en cours'
        : 'Première session (Session 1) en cours';
    }
    if (t.etat === TenderPhase.QuorumNonAtteint) {
      return 'Quorum Session 1 non atteint — Préparation de la 2e convocation';
    }
    if (t.etat === TenderPhase.RevelationVotes) {
      return `Quorum validé (Session ${t.numeroSession}) — Dépouillement ouvert`;
    }
    if (t.etat === TenderPhase.Cloture) {
      return 'Scrutin clôturé & résultat proclamé';
    }
    return 'Échec définitif faute de quorum après la 2e session';
  };

  const quorumProgressPct =
    currentTender && currentTender.quorumRequis > 0
      ? Math.min(100, Math.round((currentTender.nombreVotesEngages / currentTender.quorumRequis) * 100))
      : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Suivi du Quorum & Vote Scellé du Jury
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Examinez les offres révélées, engagez votre vote secret puis révélez-le lors du dépouillement automatique.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => fetchAllData(false)}
          isLoading={isLoading}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Actualiser
        </Button>
      </div>

      {/* Sélecteur d'appel d'offres */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            Appel d'offres concerné :
          </span>
          <select
            value={selectedTenderId}
            onChange={(e) => setSelectedTenderId(Number(e.target.value))}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            {tenders.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.id} — {t.title || `Marché n°${t.id}`} ({t.nombreOffres} offre(s))
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Alerte si non autorisé dans le snapshot */}
      {!isAuthorizedInSnapshot && currentTender && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-200">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Hors du snapshot du jury pour ce marché</p>
            <p className="text-rose-300/80 mt-0.5">
              Votre adresse ne faisait pas partie du jury enregistré lors de la création de l'appel d'offres #{currentTender.id}. Vous ne pouvez pas voter sur ce marché.
            </p>
          </div>
        </div>
      )}

      {/* Tableau de suivi temps réel du marché, de la session et du quorum */}
      {currentTender && (
        <Card className="space-y-5 border-slate-800">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-mono text-xs font-bold text-purple-400 bg-purple-950 px-2.5 py-0.5 rounded border border-purple-900/50">
                  Marché #{currentTender.id}
                </span>
                <Badge phase={currentTender.etat} />
                {currentTender.numeroSession === 2 && (
                  <Badge variant="amber">2e Convocation (Session 2)</Badge>
                )}
              </div>
              <h2 className="text-lg font-bold text-white">
                {currentTender.title || `Appel d'offres n°${currentTender.id}`}
              </h2>
              <p className="text-xs text-slate-400 mt-1">{getSessionStatusLabel(currentTender)}</p>
            </div>

            <div className="text-left md:text-right text-xs space-y-1 shrink-0 bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
              <div className="text-slate-400">
                Temps restant :{' '}
                <strong className="text-blue-400 font-mono">
                  {activeDeadline > 0 ? formatRemainingTime(activeDeadline) : 'Terminé'}
                </strong>
              </div>
              {activeDeadline > 0 && (
                <div className="text-[11px] text-slate-500">
                  Échéance : {formatDateTime(activeDeadline)}
                </div>
              )}
            </div>
          </div>

          {/* Indicateurs Quorum & Session */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <span className="text-[11px] text-slate-400 uppercase font-semibold">Jurés du Marché</span>
              <p className="text-xl font-bold text-white mt-1 flex items-center gap-1.5">
                <Users2 className="w-4 h-4 text-purple-400" />
                {currentTender.totalMembres}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <span className="text-[11px] text-slate-400 uppercase font-semibold">Quorum Requis</span>
              <p className="text-xl font-bold text-amber-400 mt-1 font-mono">
                {currentTender.quorumRequis} vote(s)
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <span className="text-[11px] text-slate-400 uppercase font-semibold">Votes Engagés</span>
              <p className="text-xl font-bold text-blue-400 mt-1 font-mono">
                {currentTender.nombreVotesEngages} / {currentTender.quorumRequis}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <span className="text-[11px] text-slate-400 uppercase font-semibold">Session Actuelle</span>
              <p className="text-sm font-bold text-white mt-1.5">
                {currentTender.numeroSession === 2 ? 'Session 2 (2e convocation)' : 'Session 1 (Initiale)'}
              </p>
            </div>
          </div>

          {/* Barre de progression du quorum */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">
                Progression du quorum ({currentTender.nombreVotesEngages} vote(s) engagé(s) sur{' '}
                {currentTender.quorumRequis} requis)
              </span>
              <span
                className={`font-semibold ${
                  currentTender.nombreVotesEngages >= currentTender.quorumRequis
                    ? 'text-emerald-400'
                    : 'text-purple-400'
                }`}
              >
                {currentTender.nombreVotesEngages >= currentTender.quorumRequis
                  ? 'Quorum atteint ✓'
                  : `${quorumProgressPct}%`}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all duration-500 ${
                  currentTender.nombreVotesEngages >= currentTender.quorumRequis
                    ? 'bg-emerald-500'
                    : 'bg-purple-500'
                }`}
                style={{ width: `${quorumProgressPct}%` }}
              />
            </div>
          </div>
        </Card>
      )}

      {/* Bannières d'état explicites sur le vote du juré connecté */}
      {currentTender && isAuthorizedInSnapshot && (
        <>
          {justCommittedSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-emerald-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <p className="font-semibold text-sm text-white">Vote engagé avec succès.</p>
                  <p className="text-emerald-300/80 mt-0.5">
                    Votre choix reste strictement confidentiel jusqu'à l'ouverture automatique de la phase de révélation.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExportVoteJson()}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Exporter la sauvegarde JSON
              </Button>
            </div>
          )}

          {justRevealedSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span className="font-semibold text-sm text-white">
                Vote révélé avec succès. Votre suffrage est enregistré sur la blockchain.
              </span>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          1. PHASE ENGAGEMENT VOTES (COMMIT — SESSION 1 OU SESSION 2)
         ===================================================================== */}
      {currentTender && isPhaseCommit && (
        <Card className="border-purple-900/50 space-y-6">
          <CardHeader
            title={
              currentTender.numeroSession === 2
                ? 'Vote Scellé — Deuxième Convocation (Session 2, Quorum = 1)'
                : 'Vote Scellé — Première Session (Commit)'
            }
            subtitle="Sélectionnez l'offre révélée que vous soutenez puis cliquez sur « Engager mon vote ». Votre choix ne sera pas révélé publiquement avant la phase Reveal."
          />

          {hasCommittedVote ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-emerald-500/30 text-center space-y-3">
              <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
              <h4 className="text-base font-bold text-white">Vote déjà engagé.</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                Votre engagement secret est enregistré sur Ethereum (1 seul vote autorisé par juré et par appel d'offres). Le scrutin reste ouvert aux autres membres du jury jusqu'à la date limite ; si le quorum minimal ({currentTender.quorumRequis}) est atteint à l'échéance, la phase de révélation s'ouvrira automatiquement.
              </p>
              {savedVote && (
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExportVoteJson(savedVote)}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Exporter une copie JSON de ma sauvegarde
                  </Button>
                </div>
              )}
            </div>
          ) : !isCommitWindowOpen ? (
            <div className="p-6 rounded-2xl bg-amber-950/30 border border-amber-500/30 text-center space-y-2">
              <Clock className="w-9 h-9 text-amber-400 mx-auto" />
              <h4 className="text-base font-bold text-white">Phase de vote terminée.</h4>
              <p className="text-xs text-amber-200/80">
                L'échéance de cette session est atteinte. Le service d'automatisation synchronise la transition sur Ethereum...
              </p>
            </div>
          ) : offers.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400">
              Aucune offre révélée et éligible n'est disponible sur cet appel d'offres.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/30 flex items-center justify-between gap-3 text-xs text-purple-200">
                <span>
                  Statut de votre participation : <strong>Vote non encore engagé.</strong>
                </span>
                <span className="text-[11px] text-purple-300/80">
                  Salt aléatoire 256 bits généré et sauvegardé automatiquement
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">
                  Offres révélées et éligibles au vote ({offers.length}) *
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {offers.map((off) => {
                    const isSelected = selectedOfferId === off.id;
                    return (
                      <div
                        key={off.id}
                        onClick={() => setSelectedOfferId(off.id)}
                        className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-purple-950/40 border-purple-500 ring-1 ring-purple-500/50 shadow-lg shadow-purple-900/20'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono text-xs font-bold text-white bg-slate-900 px-2.5 py-1 rounded border border-slate-700">
                            Offre #{off.id}
                          </span>
                          <span className="text-xs font-mono text-purple-300">
                            {formatAddress(off.entreprise, 6)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs font-mono mb-3">
                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                            <span className="text-[10px] text-slate-500 uppercase block">Montant</span>
                            <span className="text-white font-bold flex items-center gap-1 mt-0.5">
                              <Coins className="w-3.5 h-3.5 text-amber-400" />
                              {formatEth(off.montant)}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                            <span className="text-[10px] text-slate-500 uppercase block">Délai</span>
                            <span className="text-white font-bold flex items-center gap-1 mt-0.5">
                              <Clock className="w-3.5 h-3.5 text-blue-400" />
                              {off.delai} jours
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                          {off.cidDocument ? (
                            <a
                              href={IpfsService.getGatewayUrl(off.cidDocument)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                            >
                              <span>Dossier PDF IPFS</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                          <span
                            className={`font-semibold ${
                              isSelected ? 'text-purple-300' : 'text-slate-500'
                            }`}
                          >
                            {isSelected ? 'Sélectionnée ✓' : 'Cliquer pour choisir'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={!selectedOfferId || !isAuthorizedInSnapshot}
                  onClick={() => handleExportVoteJson()}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  Exporter sauvegarde JSON (Optionnel)
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  disabled={!selectedOfferId || !isAuthorizedInSnapshot}
                  onClick={handleCommitVote}
                  leftIcon={<Vote className="w-4 h-4" />}
                  className="bg-purple-600 hover:bg-purple-500 shadow-purple-600/20"
                >
                  Engager mon vote
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* =====================================================================
          2. ÉTAT QUORUM NON ATTEINT EN SESSION 1 (ATTENTE SESSION 2)
         ===================================================================== */}
      {currentTender && isWaitingSecondSession && (
        <Card className="border-amber-500/40 bg-amber-950/20 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                Quorum non atteint lors de la première session — Deuxième convocation prévue
              </h3>
              <p className="text-xs text-amber-200/80 leading-relaxed">
                La première session s'est achevée avec {currentTender.nombreVotesEngages} vote(s) engagé(s). Une deuxième session (quorum ramené à <strong>1 vote</strong>) démarre automatiquement ou sur programmation de l'administrateur.{' '}
                {hasCommittedVote
                  ? 'Votre vote engagé lors de la Session 1 est intégralement conservé !'
                  : 'Vous pourrez engager votre vote dès l’ouverture de la deuxième session.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* =====================================================================
          3. PHASE REVELATION DES VOTES (REVEAL)
         ===================================================================== */}
      {currentTender && isPhaseReveal && (
        <Card className="border-indigo-500/40 space-y-6">
          <CardHeader
            title="Dépouillement & Révélation des Votes (Reveal)"
            subtitle="Le quorum a été atteint. Révélez maintenant votre choix afin qu'il soit comptabilisé dans le résultat final."
          />

          {hasRevealedVote ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-emerald-500/30 text-center space-y-3">
              <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
              <h4 className="text-base font-bold text-white">Vote révélé avec succès.</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Votre voix est comptabilisée sur la blockchain. Le résultat définitif sera calculé automatiquement à l'expiration de la phase de révélation.
              </p>
            </div>
          ) : !hasCommittedVote ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-2">
              <Lock className="w-9 h-9 text-slate-500 mx-auto" />
              <h4 className="text-base font-bold text-white">Vote non encore engagé — Phase de vote terminée.</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Vous n'avez pas engagé de vote pendant la phase Commit sur cet appel d'offres : seuls les engagements enregistrés peuvent être révélés.
              </p>
            </div>
          ) : !isRevealWindowOpen ? (
            <div className="p-6 rounded-2xl bg-amber-950/30 border border-amber-500/30 text-center space-y-2">
              <Clock className="w-9 h-9 text-amber-400 mx-auto" />
              <h4 className="text-base font-bold text-white">Phase de vote terminée.</h4>
              <p className="text-xs text-amber-200/80">
                La période de révélation est close. Clôture automatique du marché en cours...
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {savedVote || (revealOfferId && revealSalt) ? (
                <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      Données secrètes retrouvées automatiquement pour l'<strong>Offre #{revealOfferId}</strong>. Vous pouvez révéler en un clic.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Données de révélation introuvables.</p>
                    <p className="text-rose-300/80 mt-0.5">
                      Aucune sauvegarde locale trouvée sur ce navigateur pour ce compte. Importez votre fichier JSON exporté ci-dessous.
                    </p>
                  </div>
                </div>
              )}

              <div className="border border-dashed border-slate-800 hover:border-slate-700 rounded-xl p-4 text-center bg-slate-950/50">
                <input
                  type="file"
                  id="vote-backup-file"
                  accept=".json,application/json"
                  onChange={handleFileUploadReveal}
                  className="hidden"
                />
                <label htmlFor="vote-backup-file" className="cursor-pointer block">
                  <Upload className="w-5 h-5 text-purple-400 mx-auto mb-1" />
                  <p className="text-xs font-semibold text-white">
                    Importer une sauvegarde JSON de vote
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Utile si vous avez changé d'ordinateur ou vidé les données du navigateur
                  </p>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Offre soutenue (ID) *
                  </label>
                  <input
                    type="number"
                    value={revealOfferId || ''}
                    onChange={(e) => setRevealOfferId(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    placeholder="Ex: 1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Salt secret (bytes32) *
                  </label>
                  <input
                    type="text"
                    value={revealSalt}
                    onChange={(e) => setRevealSalt(e.target.value.trim())}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono focus:outline-none focus:border-amber-500"
                    placeholder="0x..."
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!isAuthorizedInSnapshot || !revealOfferId || !revealSalt}
                  onClick={handleRevealVote}
                  leftIcon={<KeyRound className="w-4 h-4" />}
                  className="bg-amber-600 hover:bg-amber-500 shadow-amber-600/20"
                >
                  Révéler mon vote
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* =====================================================================
          4. ÉTATS FINAUX OU PHASES PRÉALABLES
         ===================================================================== */}
      {currentTender && isFailedFinalQuorum && (
        <Card className="border-rose-500/40 bg-rose-950/20 text-center py-10 px-6 space-y-3">
          <XCircle className="w-11 h-11 text-rose-400 mx-auto" />
          <h4 className="text-lg font-bold text-white">
            Appel d'offres non clôturé faute de quorum
          </h4>
          <p className="text-xs text-rose-200/80 max-w-lg mx-auto leading-relaxed">
            Le quorum requis n'a pas été atteint à l'issue de la deuxième convocation. Conformément aux règles du smart contract, aucun résultat n'a été calculé et aucun gagnant n'a été désigné.
          </p>
        </Card>
      )}

      {currentTender && isClosed && (
        <Card className="text-center py-10 px-6 space-y-3 border-emerald-500/30">
          <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
          <h4 className="text-lg font-bold text-white">Phase de vote terminée — Marché clôturé</h4>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Le dépouillement est achevé ({currentTender.nombreVotesReveles} vote(s) révélé(s)).
          </p>
          <div className="pt-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/results?tenderId=${currentTender.id}`)}
            >
              Consulter le résultat officiel
            </Button>
          </div>
        </Card>
      )}

      {currentTender &&
        (currentTender.etat === TenderPhase.Soumission ||
          currentTender.etat === TenderPhase.RevelationOffres) && (
          <Card className="text-center py-10 px-6 space-y-3">
            <Clock className="w-10 h-10 text-slate-500 mx-auto" />
            <h4 className="text-base font-bold text-white">
              En attente de l'ouverture automatique du scrutin du jury
            </h4>
            <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
              Ce marché est actuellement en phase de{' '}
              <strong>
                {currentTender.etat === TenderPhase.Soumission
                  ? 'soumission des offres'
                  : 'révélation des offres'}
              </strong>
              . Dès que la période de révélation des offres se termine, l'application passera automatiquement à la phase <strong>Engagement des votes (Commit)</strong> et affichera ici les offres éligibles ainsi que le bouton « Engager mon vote ».
            </p>
          </Card>
        )}

      <TransactionStatusModal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        state={txState}
        txHash={txHash}
        errorMessage={txError}
        title={modalTitle}
      />
    </div>
  );
};

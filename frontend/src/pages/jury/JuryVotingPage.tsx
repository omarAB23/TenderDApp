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
    `jury_vote_${tenderId}_${lowerAcc}`,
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

  const [, setClockTick] = useState<number>(0);

  const [voteSalt, setVoteSalt] = useState<string>(() => generateSalt());
  const [hasCommittedVote, setHasCommittedVote] = useState<boolean>(false);
  const [hasRevealedVote, setHasRevealedVote] = useState<boolean>(false);
  const [justCommittedSuccess, setJustCommittedSuccess] = useState<boolean>(false);
  const [justRevealedSuccess, setJustRevealedSuccess] = useState<boolean>(false);

  const [savedVote, setSavedVote] = useState<SavedVoteCommitment | null>(null);
  const [revealOfferId, setRevealOfferId] = useState<number>(0);
  const [revealSalt, setRevealSalt] = useState<string>('');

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

  useEffect(() => {
    if (isDemoMode) return;
    return TenderService.subscribeToUpdates(() => {
      void fetchAllData(true);
    }, 10000);
  }, [fetchAllData, isDemoMode]);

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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Suivi du Quorum & Vote Scellé du Jury
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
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
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
            Appel d'offres concerné :
          </span>
          <select
            value={selectedTenderId}
            onChange={(e) => setSelectedTenderId(Number(e.target.value))}
            className="bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-full px-4 py-2 text-sm font-medium text-slate-900 dark:text-white"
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
        <div className="p-4 rounded-3xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/30 flex items-start gap-3 text-xs text-rose-900 dark:text-rose-200">
          <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Hors du snapshot du jury pour ce marché</p>
            <p className="text-rose-800 dark:text-rose-300 mt-0.5">
              Votre adresse ne faisait pas partie du jury enregistré lors de la création de l'appel d'offres #{currentTender.id}. Vous ne pouvez pas voter sur ce marché.
            </p>
          </div>
        </div>
      )}

      {/* Tableau de suivi temps réel du marché, de la session et du quorum */}
      {currentTender && (
        <Card className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-mono text-xs font-bold text-violet-800 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/12 px-3 py-0.5 rounded-full border border-violet-200 dark:border-violet-500/30">
                  Marché #{currentTender.id}
                </span>
                <Badge phase={currentTender.etat} />
                {currentTender.numeroSession === 2 && (
                  <Badge variant="amber">2e Convocation (Session 2)</Badge>
                )}
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {currentTender.title || `Appel d'offres n°${currentTender.id}`}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{getSessionStatusLabel(currentTender)}</p>
            </div>

            <div className="text-left md:text-right text-xs space-y-1 shrink-0 bg-slate-50 dark:bg-[#0E161F] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80">
              <div className="text-slate-600 dark:text-slate-400">
                Temps restant :{' '}
                <strong className="text-teal-700 dark:text-teal-300 font-mono">
                  {activeDeadline > 0 ? formatRemainingTime(activeDeadline) : 'Terminé'}
                </strong>
              </div>
              {activeDeadline > 0 && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Échéance : {formatDateTime(activeDeadline)}
                </div>
              )}
            </div>
          </div>

          {/* Indicateurs Quorum & Session */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-violet-50/60 dark:bg-violet-500/12 border border-violet-200/80 dark:border-violet-500/30">
              <span className="text-[11px] text-violet-800 dark:text-violet-300 uppercase font-bold">Jurés du Marché</span>
              <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5 font-mono">
                <Users2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                {currentTender.totalMembres}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-500/12 border border-amber-200/80 dark:border-amber-500/30">
              <span className="text-[11px] text-amber-800 dark:text-amber-300 uppercase font-bold">Quorum Requis</span>
              <p className="text-xl font-extrabold text-amber-800 dark:text-amber-300 mt-1 font-mono">
                {currentTender.quorumRequis} vote(s)
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-500/12 border border-teal-200/80 dark:border-teal-500/30">
              <span className="text-[11px] text-teal-800 dark:text-teal-300 uppercase font-bold">Votes Engagés</span>
              <p className="text-xl font-extrabold text-teal-800 dark:text-teal-300 mt-1 font-mono">
                {currentTender.nombreVotesEngages} / {currentTender.quorumRequis}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80">
              <span className="text-[11px] text-slate-600 dark:text-slate-400 uppercase font-bold">Session Actuelle</span>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1.5">
                {currentTender.numeroSession === 2 ? 'Session 2 (2e convocation)' : 'Session 1 (Initiale)'}
              </p>
            </div>
          </div>

          {/* Barre de progression du quorum */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                Progression du quorum ({currentTender.nombreVotesEngages} vote(s) engagé(s) sur{' '}
                {currentTender.quorumRequis} requis)
              </span>
              <span
                className={`font-bold ${
                  currentTender.nombreVotesEngages >= currentTender.quorumRequis
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-violet-700 dark:text-violet-300'
                }`}
              >
                {currentTender.nombreVotesEngages >= currentTender.quorumRequis
                  ? 'Quorum atteint ✓'
                  : `${quorumProgressPct}%`}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-700/80">
              <div
                className={`h-full rounded-full transition-all duration-500 shimmer-bar ${
                  currentTender.nombreVotesEngages >= currentTender.quorumRequis
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    : 'bg-gradient-to-r from-violet-600 to-purple-500'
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
            <div className="p-5 rounded-3xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-emerald-900 dark:text-emerald-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">Vote engagé avec succès.</p>
                  <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">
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
            <div className="p-5 rounded-3xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Vote révélé avec succès. Votre suffrage est enregistré sur la blockchain.
              </span>
            </div>
          )}
        </>
      )}

      {/* 1. PHASE ENGAGEMENT VOTES (COMMIT) */}
      {currentTender && isPhaseCommit && (
        <Card className="border-violet-200 dark:border-violet-500/30 space-y-6">
          <CardHeader
            title={
              currentTender.numeroSession === 2
                ? 'Vote Scellé — Deuxième Convocation (Session 2, Quorum = 1)'
                : 'Vote Scellé — Première Session (Commit)'
            }
            subtitle="Sélectionnez l'offre révélée que vous soutenez puis cliquez sur « Engager mon vote ». Votre choix ne sera pas révélé publiquement avant la phase Reveal."
          />

          {hasCommittedVote ? (
            <div className="p-8 rounded-3xl bg-emerald-50/70 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">Vote déjà engagé.</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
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
            <div className="p-8 rounded-3xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 text-center space-y-2">
              <Clock className="w-10 h-10 text-amber-600 dark:text-amber-400 mx-auto" />
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">Phase de vote terminée.</h4>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                L'échéance de cette session est atteinte. Le service d'automatisation synchronise la transition sur Ethereum...
              </p>
            </div>
          ) : offers.length === 0 ? (
            <div className="p-8 rounded-3xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 text-center text-xs text-slate-500 dark:text-slate-400">
              Aucune offre révélée et éligible n'est disponible sur cet appel d'offres.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-500/12 border border-violet-200 dark:border-violet-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-violet-900 dark:text-violet-200">
                <span>
                  Statut de votre participation : <strong>Vote non encore engagé.</strong>
                </span>
                <span className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                  Salt aléatoire 256 bits généré et sauvegardé automatiquement
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3">
                  Offres révélées et éligibles au vote ({offers.length}) *
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {offers.map((off) => {
                    const isSelected = selectedOfferId === off.id;
                    return (
                      <div
                        key={off.id}
                        onClick={() => setSelectedOfferId(off.id)}
                        className={`p-5 rounded-3xl border-2 cursor-pointer transition-all duration-200 ${
                          isSelected
                            ? 'bg-violet-50/90 dark:bg-violet-500/18 border-violet-600 shadow-md -translate-y-0.5'
                            : 'bg-slate-50/70 dark:bg-[#0E161F]/80 border-slate-200 dark:border-slate-700/80 hover:border-violet-300 hover:bg-white dark:hover:bg-[#16222D]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono text-xs font-bold text-violet-900 dark:text-violet-200 bg-white dark:bg-[#121B24] px-3 py-1 rounded-full border border-violet-200 dark:border-violet-500/30">
                            Offre #{off.id}
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {formatAddress(off.entreprise, 6)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs font-mono mb-3">
                          <div className="p-3 rounded-2xl bg-white dark:bg-[#121B24] border border-slate-200/80 dark:border-slate-800">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Montant</span>
                            <span className="text-slate-900 dark:text-white font-extrabold flex items-center gap-1 mt-0.5">
                              <Coins className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              {formatEth(off.montant)}
                            </span>
                          </div>
                          <div className="p-3 rounded-2xl bg-white dark:bg-[#121B24] border border-slate-200/80 dark:border-slate-800">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Délai</span>
                            <span className="text-slate-900 dark:text-white font-extrabold flex items-center gap-1 mt-0.5">
                              <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                              {off.delai} jours
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                          {off.cidDocument ? (
                            <a
                              href={IpfsService.getGatewayUrl(off.cidDocument)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200 font-bold"
                            >
                              <span>Dossier PDF IPFS</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          <span
                            className={`font-bold ${
                              isSelected ? 'text-violet-700 dark:text-violet-300' : 'text-slate-500 dark:text-slate-400'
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

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={!selectedOfferId || !isAuthorizedInSnapshot}
                  onClick={() => handleExportVoteJson()}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  Exporter sauvegarde JSON (Optionnel)
                </Button>

                <Button
                  type="button"
                  variant="purple"
                  size="lg"
                  disabled={!selectedOfferId || !isAuthorizedInSnapshot}
                  onClick={handleCommitVote}
                  leftIcon={<Vote className="w-4 h-4" />}
                >
                  Engager mon vote
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 2. ÉTAT QUORUM NON ATTEINT EN SESSION 1 */}
      {currentTender && isWaitingSecondSession && (
        <Card className="border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/12 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Quorum non atteint lors de la première session — Deuxième convocation prévue
              </h3>
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                La première session s'est achevée avec {currentTender.nombreVotesEngages} vote(s) engagé(s). Une deuxième session (quorum ramené à <strong>1 vote</strong>) démarre automatiquement ou sur programmation de l'administrateur.{' '}
                {hasCommittedVote
                  ? 'Votre vote engagé lors de la Session 1 est intégralement conservé !'
                  : 'Vous pourrez engager votre vote dès l’ouverture de la deuxième session.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* 3. PHASE REVELATION DES VOTES (REVEAL) */}
      {currentTender && isPhaseReveal && (
        <Card className="border-amber-200 dark:border-amber-500/30 space-y-6">
          <CardHeader
            title="Dépouillement & Révélation des Votes (Reveal)"
            subtitle="Le quorum a été atteint. Révélez maintenant votre choix afin qu'il soit comptabilisé dans le résultat final."
          />

          {hasRevealedVote ? (
            <div className="p-8 rounded-3xl bg-emerald-50/70 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">Vote révélé avec succès.</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Votre voix est comptabilisée sur la blockchain. Le résultat définitif sera calculé automatiquement à l'expiration de la phase de révélation.
              </p>
            </div>
          ) : !hasCommittedVote ? (
            <div className="p-8 rounded-3xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 text-center space-y-2">
              <Lock className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">Vote non encore engagé — Phase de vote terminée.</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Vous n'avez pas engagé de vote pendant la phase Commit sur cet appel d'offres : seuls les engagements enregistrés peuvent être révélés.
              </p>
            </div>
          ) : !isRevealWindowOpen ? (
            <div className="p-8 rounded-3xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 text-center space-y-2">
              <Clock className="w-10 h-10 text-amber-600 dark:text-amber-400 mx-auto" />
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">Phase de vote terminée.</h4>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                La période de révélation est close. Clôture automatique du marché en cours...
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {savedVote || (revealOfferId && revealSalt) ? (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      Données secrètes retrouvées automatiquement pour l'<strong>Offre #{revealOfferId}</strong>. Vous pouvez révéler en un clic.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Données de révélation introuvables.</p>
                    <p className="text-rose-800 dark:text-rose-300 mt-0.5">
                      Aucune sauvegarde locale trouvée sur ce navigateur pour ce compte. Importez votre fichier JSON exporté ci-dessous.
                    </p>
                  </div>
                </div>
              )}

              <div className="border-2 border-dashed border-slate-200 dark:border-slate-700/80 hover:border-violet-400 rounded-3xl p-5 text-center bg-slate-50 dark:bg-[#0E161F]">
                <input
                  type="file"
                  id="vote-backup-file"
                  accept=".json,application/json"
                  onChange={handleFileUploadReveal}
                  className="hidden"
                />
                <label htmlFor="vote-backup-file" className="cursor-pointer block">
                  <Upload className="w-5 h-5 text-violet-600 dark:text-violet-400 mx-auto mb-1" />
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Importer une sauvegarde JSON de vote
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Utile si vous avez changé d'ordinateur ou vidé les données du navigateur
                  </p>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Offre soutenue (ID) *
                  </label>
                  <input
                    type="number"
                    value={revealOfferId || ''}
                    onChange={(e) => setRevealOfferId(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-4 py-2.5 text-sm text-slate-900 dark:text-white font-mono font-bold"
                    placeholder="Ex: 1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Salt secret (bytes32) *
                  </label>
                  <input
                    type="text"
                    value={revealSalt}
                    onChange={(e) => setRevealSalt(e.target.value.trim())}
                    className="w-full bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 font-mono font-semibold"
                    placeholder="0x..."
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="amber"
                  size="lg"
                  disabled={!isAuthorizedInSnapshot || !revealOfferId || !revealSalt}
                  onClick={handleRevealVote}
                  leftIcon={<KeyRound className="w-4 h-4" />}
                >
                  Révéler mon vote
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 4. ÉTATS FINAUX OU PHASES PRÉALABLES */}
      {currentTender && isFailedFinalQuorum && (
        <Card className="border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/12 text-center py-10 px-6 space-y-3">
          <XCircle className="w-11 h-11 text-rose-600 dark:text-rose-400 mx-auto" />
          <h4 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Appel d'offres non clôturé faute de quorum
          </h4>
          <p className="text-xs text-rose-800 dark:text-rose-300 max-w-lg mx-auto leading-relaxed">
            Le quorum requis n'a pas été atteint à l'issue de la deuxième convocation. Conformément aux règles du smart contract, aucun résultat n'a été calculé et aucun gagnant n'a été désigné.
          </p>
        </Card>
      )}

      {currentTender && isClosed && (
        <Card className="text-center py-10 px-6 space-y-3 border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/10">
          <CheckCircle2 className="w-11 h-11 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h4 className="text-lg font-extrabold text-slate-900 dark:text-white">Phase de vote terminée — Marché clôturé</h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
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
            <Clock className="w-10 h-10 text-teal-600 dark:text-teal-400 mx-auto" />
            <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
              En attente de l'ouverture automatique du scrutin du jury
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
              Ce marché est actuellement en phase de{' '}
              <strong className="text-slate-900 dark:text-white">
                {currentTender.etat === TenderPhase.Soumission
                  ? 'soumission des offres'
                  : 'révélation des offres'}
              </strong>
              . Dès que la période de révélation des offres se termine, l'application passera automatiquement à la phase <strong className="text-slate-900 dark:text-white">Engagement des votes (Commit)</strong> et affichera ici les offres éligibles ainsi que le bouton « Engager mon vote ».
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

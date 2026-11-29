import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { RegistryService } from '../../services/blockchain/registryService';
import { MOCK_TENDERS, MOCK_JURY_MEMBERS } from '../../services/mock/mockData';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { TransactionStatusModal, type TxState } from '../../components/ui/TransactionStatusModal';
import { BlockchainProvider } from '../../services/blockchain/provider';
import {
  formatDateTime,
  formatRemainingTime,
  formatAddress,
  getActivePhaseDeadline,
} from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import {
  FileText,
  Clock,
  CheckCircle2,
  Users2,
  PlusCircle,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  Cpu,
  CalendarClock,
} from 'lucide-react';
import {
  TenderPhase,
  isTerminalPhase,
  type TenderData,
  type AutomationStatusResponse,
} from '../../types';

export const AdminDashboard: React.FC = () => {
  const { isDemoMode } = useWallet();
  const { success, error } = useToast();
  const navigate = useNavigate();

  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [juryCount, setJuryCount] = useState<number>(0);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [, setTick] = useState<number>(0);

  // Durées personnalisées (en minutes) par tenderId pour programmer la 2e session (10 min par défaut)
  const [session2MinutesByTender, setSession2MinutesByTender] = useState<Record<number, number>>({});
  const [confirmedSession2Deadlines, setConfirmedSession2Deadlines] = useState<
    Record<number, number>
  >({});

  const [txState, setTxState] = useState<TxState>('idle');
  const [txHash, setTxHash] = useState<string>('');
  const [txError, setTxError] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalTitle, setModalTitle] = useState<string>('Programmation de la 2e session');

  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        if (isDemoMode) {
          setTenders(MOCK_TENDERS);
          setJuryCount(MOCK_JURY_MEMBERS.filter((j) => j.isAuthorized).length);
          setAutomationStatus({
            enabled: true,
            cronSchedule: '*/15 * * * * *',
            relayerAddress: '0x1111111111111111111111111111111111111111',
            contractAddress: '0x4277851730Dea84bf42C7Fc83A04A05f6262629b',
            chainId: 11155111,
            isScanning: false,
            inFlightTenders: [],
            lastCheckAt: new Date().toISOString(),
            lastError: null,
          });
        } else {
          const [loadedTenders, activeJuryCount, autoStat] = await Promise.all([
            TenderService.getAllAppelsOffres(),
            RegistryService.getJuryMemberCount(),
            TenderService.getAutomationStatus(),
          ]);
          setTenders(loadedTenders);
          setJuryCount(activeJuryCount);
          setAutomationStatus(autoStat);

          setSession2MinutesByTender((prev) => {
            const next = { ...prev };
            for (const t of loadedTenders) {
              if (next[t.id] === undefined) {
                next[t.id] = Math.max(1, Math.round((t.dureeDeuxiemeSession || 600) / 60));
              }
            }
            return next;
          });
        }
      } catch (err) {
        console.error('Erreur chargement dashboard admin:', err);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [isDemoMode]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (isDemoMode) return;
    return TenderService.subscribeToUpdates(() => {
      void loadData(true);
    }, 10000);
  }, [isDemoMode, loadData]);

  const activeTenders = tenders.filter((t) => !isTerminalPhase(t.etat));
  const closedTenders = tenders.filter((t) => t.etat === TenderPhase.Cloture);
  const awaitingSession2Tenders = tenders.filter(
    (t) => t.etat === TenderPhase.QuorumNonAtteint
  );

  const handleScheduleSecondSession = async (tender: TenderData) => {
    const durationMin = Number(session2MinutesByTender[tender.id] ?? 10);
    if (!durationMin || durationMin <= 0) {
      error('Durée invalide', 'Veuillez saisir une durée supérieure à 0 minute.');
      return;
    }

    const durationSec = Math.max(60, Math.round(durationMin * 60));

    if (isDemoMode) {
      const nowSec = Math.floor(Date.now() / 1000);
      const newDeadline = nowSec + durationSec;
      setTenders((prev) =>
        prev.map((item) =>
          item.id === tender.id
            ? {
                ...item,
                etat: TenderPhase.EngagementVotes,
                numeroSession: 2,
                quorumRequis: 1,
                dureeDeuxiemeSession: durationSec,
                dateDebutPhase: nowSec,
                dateFinEngagementVotes: newDeadline,
              }
            : item
        )
      );
      setConfirmedSession2Deadlines((prev) => ({ ...prev, [tender.id]: newDeadline }));
      success(
        'Deuxième session démarrée (Démo)',
        `Nouvelle échéance : ${formatDateTime(newDeadline)}`
      );
      return;
    }

    try {
      setTxError('');
      setTxHash('');
      setModalTitle(`Programmation de la 2e session — Marché #${tender.id}`);
      setTxState('waiting_signature');
      setIsModalOpen(true);

      const receipt = await TenderService.programmerDeuxiemeSession(tender.id, durationSec);
      setTxHash(receipt.hash);
      setTxState('success');

      const updated = await TenderService.getAppelOffre(tender.id);
      setConfirmedSession2Deadlines((prev) => ({
        ...prev,
        [tender.id]: updated.dateFinEngagementVotes,
      }));
      success(
        'Deuxième session enregistrée sur Ethereum',
        `Deadline définitive : ${formatDateTime(updated.dateFinEngagementVotes)}`
      );
      await loadData(true);
    } catch (err: any) {
      console.error('Erreur programmation 2e session:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const getQuorumStatusBadge = (t: TenderData) => {
    if (t.etat === TenderPhase.QuorumNonAtteintFinal) {
      return <Badge variant="rose" size="sm">Échec final</Badge>;
    }
    if (t.etat === TenderPhase.QuorumNonAtteint) {
      return <Badge variant="amber" size="sm">Non atteint (S1)</Badge>;
    }
    if (t.etat === TenderPhase.Soumission || t.etat === TenderPhase.RevelationOffres) {
      return <Badge variant="slate" size="sm">En attente scrutin</Badge>;
    }
    if (t.nombreVotesEngages >= t.quorumRequis) {
      return <Badge variant="emerald" size="sm">Quorum atteint ✓</Badge>;
    }
    return (
      <Badge variant="purple" size="sm">
        En cours ({t.nombreVotesEngages}/{t.quorumRequis})
      </Badge>
    );
  };

  const getSecondSessionStatusText = (t: TenderData): string => {
    if (t.etat === TenderPhase.QuorumNonAtteint) {
      return `À programmer (${Math.round((t.dureeDeuxiemeSession || 600) / 60)} min par défaut)`;
    }
    if (t.numeroSession === 2 && t.etat === TenderPhase.EngagementVotes) {
      return `En cours — Fin : ${formatDateTime(t.dateFinEngagementVotes)}`;
    }
    if (t.numeroSession === 2 && t.etat === TenderPhase.RevelationVotes) {
      return 'Quorum S2 atteint (Reveal)';
    }
    if (t.etat === TenderPhase.QuorumNonAtteintFinal) {
      return 'Expirée sans quorum';
    }
    if (t.numeroSession === 2 && t.estCloture) {
      return 'Clôturée avec succès';
    }
    return `Non requise (prévue : ${Math.round((t.dureeDeuxiemeSession || 600) / 60)} min)`;
  };

  return (
    <div className="space-y-8">
      {/* Contract not configured banner */}
      {!isDemoMode && (!TenderService.isConfigured() || !RegistryService.isConfigured()) && (
        <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Adresses des contrats Registry / TenderManager non configurées</p>
            <p className="text-amber-300/80 mt-0.5">
              Déployez les contrats avec <code className="bg-slate-900 px-1.5 py-0.5 rounded font-mono">npm run deploy:sepolia</code>.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Tableau de Bord Administrateur
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Supervision en temps réel des phases automatisées, du quorum du jury et des deuxièmes convocations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadData(false)}
            isLoading={isLoading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Actualiser
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/create-tender')}
            leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
          >
            Nouvel Appel d'Offres
          </Button>
        </div>
      </div>

      {/* Statut du Service d'Automatisation Backend Express */}
      <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
              automationStatus?.enabled
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}
          >
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-white flex items-center gap-2">
              <span>Automatisation des phases (Scheduler Backend Express)</span>
              {automationStatus?.enabled ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Actif ({automationStatus.cronSchedule})
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Backend hors ligne ou non configuré
                </span>
              )}
            </div>
            <p className="text-slate-400 mt-0.5">
              {automationStatus?.enabled
                ? `Transitions on-chain déclenchées automatiquement sans clic manuel • Relayer : ${formatAddress(automationStatus.relayerAddress, 6)}`
                : 'Démarrez le serveur backend (`npm run backend:dev`) pour activer le passage automatique des phases sur Ethereum.'}
            </p>
          </div>
        </div>
        {automationStatus?.lastCheckAt && (
          <span className="text-[11px] font-mono text-slate-500 shrink-0">
            Dernier contrôle : {new Date(automationStatus.lastCheckAt).toLocaleTimeString('fr-FR')}
          </span>
        )}
      </div>

      {/* Notification dédiée lorsqu'une deuxième session est requise (QuorumNonAtteint) */}
      {awaitingSession2Tenders.map((t) => (
        <div
          key={`s2-alert-${t.id}`}
          className="p-5 rounded-2xl bg-amber-950/40 border border-amber-500/40 space-y-4"
        >
          <div className="flex items-start gap-3">
            <CalendarClock className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-bold text-white">
                Deuxième convocation requise — Appel d'offres #{t.id} ({t.title || `Marché n°${t.id}`})
              </h3>
              <p className="text-xs text-amber-200/85 mt-1 leading-relaxed">
                Le quorum de la Session 1 n'a pas été atteint ({t.nombreVotesEngages} vote(s) engagé(s)). Les votes déjà engagés sont conservés et le nouveau quorum est fixé à <strong>1 vote</strong>. Vous pouvez personnaliser la durée ci-dessous (initialisée à <strong>10 minutes</strong> par défaut) et lancer immédiatement la deuxième session sur la blockchain.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2 border-t border-amber-500/20">
            <div className="w-full sm:w-64">
              <label className="block text-[11px] font-semibold text-amber-200 uppercase tracking-wider mb-1">
                Durée de la 2e session (en minutes)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={session2MinutesByTender[t.id] ?? 10}
                onChange={(e) =>
                  setSession2MinutesByTender((prev) => ({
                    ...prev,
                    [t.id]: Number(e.target.value),
                  }))
                }
                className="w-full bg-slate-950 border border-amber-500/40 rounded-xl px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
              />
            </div>

            <Button
              variant="primary"
              size="md"
              onClick={() => handleScheduleSecondSession(t)}
              leftIcon={<CalendarClock className="w-4 h-4" />}
              className="bg-amber-600 hover:bg-amber-500 shadow-amber-600/20 shrink-0"
            >
              Programmer la deuxième session
            </Button>
          </div>
        </div>
      ))}

      {/* Affichage des deadlines définitives récemment confirmées pour une 2e session */}
      {Object.entries(confirmedSession2Deadlines).map(([idStr, deadlineTs]) => (
        <div
          key={`confirmed-s2-${idStr}`}
          className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs text-emerald-200"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              <strong>Deuxième session confirmée sur Ethereum pour le Marché #{idStr}</strong> — Deadline définitive enregistrée :{' '}
              <span className="font-mono text-white font-semibold">{formatDateTime(deadlineTs)}</span>
            </span>
          </div>
        </div>
      ))}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Marchés</p>
            <p className="text-2xl font-bold text-white mt-0.5">{tenders.length}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Actifs</p>
            <p className="text-2xl font-bold text-white mt-0.5">{activeTenders.length}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Clôturés</p>
            <p className="text-2xl font-bold text-white mt-0.5">{closedTenders.length}</p>
          </div>
        </Card>

        <Card
          className="flex items-center gap-4 cursor-pointer hover:border-slate-700"
          onClick={() => navigate('/admin/jury')}
        >
          <div className="w-11 h-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
            <Users2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              Membres Jury (Registry)
            </p>
            <p className="text-2xl font-bold text-white mt-0.5">{juryCount}</p>
          </div>
        </Card>
      </div>

      {/* Warning if 0 jury */}
      {juryCount === 0 && !isLoading && (
        <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-purple-200">
            <p className="font-semibold">
              Prérequis avant création d'un appel d'offres : au moins un membre actif du jury dans Registry
            </p>
            <p className="text-purple-300/80 mt-0.5">
              <code className="font-mono">TenderManager.sol</code> fige le snapshot et calcule <code className="font-mono">quorum = (totalMembres / 2) + 1</code> à partir de <code className="font-mono">Registry.getJuryMembers()</code>.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/jury')}
            className="bg-purple-600 hover:bg-purple-500 shrink-0"
          >
            Gérer le Jury
          </Button>
        </div>
      )}

      {/* Tableau détaillé de supervision des marchés, phases, sessions et quorums */}
      <Card>
        <CardHeader
          title="Supervision des Marchés, Phases & Quorums"
          subtitle="Les passages entre phases s'exécutent automatiquement sur Ethereum dès l'atteinte d'une deadline ou du quorum."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/tenders')}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Catalogue complet
            </Button>
          }
        />

        {tenders.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <FileText className="w-10 h-10 mx-auto text-slate-600 mb-3" />
            <p className="text-sm">Aucun appel d'offres n'est actuellement publié.</p>
            <Button
              variant="primary"
              size="sm"
              className="mt-4"
              onClick={() => navigate('/admin/create-tender')}
              leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
            >
              Publier le premier appel d'offres
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-950/60 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Marché</th>
                  <th className="py-3.5 px-4 font-semibold">Phase & Session</th>
                  <th className="py-3.5 px-4 font-semibold">Début / Fin & Temps Restant</th>
                  <th className="py-3.5 px-4 font-semibold">Jurés & Quorum</th>
                  <th className="py-3.5 px-4 font-semibold">Deuxième Convocation</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {tenders.map((t) => {
                  const deadline = getActivePhaseDeadline(t);

                  return (
                    <tr key={t.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-4 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-900/50">
                            #{t.id}
                          </span>
                          <div>
                            <span className="block truncate max-w-xs">
                              {t.title || `Appel d'offres n°${t.id}`}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {t.nombreOffres} offre(s) • {t.nombreVotesReveles} vote(s) révélé(s)
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 space-y-1">
                        <Badge phase={t.etat} />
                        <div className="text-[11px] text-slate-400 font-medium">
                          Session n°{t.numeroSession}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-xs text-slate-300 space-y-0.5">
                        <div className="text-[11px] text-slate-400">
                          Début : {formatDateTime(t.dateDebutPhase)}
                        </div>
                        {deadline > 0 ? (
                          <>
                            <div className="text-[11px] text-slate-300">
                              Fin : {formatDateTime(deadline)}
                            </div>
                            <div className="text-[11px] font-semibold text-blue-400 font-mono">
                              {formatRemainingTime(deadline)}
                            </div>
                          </>
                        ) : (
                          <div className="text-[11px] font-medium text-slate-500">
                            Phase finale atteinte
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-xs space-y-1.5">
                        <div className="font-mono text-slate-200">
                          Jurés : <strong>{t.totalMembres}</strong> • Quorum :{' '}
                          <strong className="text-amber-400">{t.quorumRequis}</strong>
                        </div>
                        <div className="font-mono text-slate-400">
                          Votes engagés :{' '}
                          <strong className="text-white">{t.nombreVotesEngages}</strong>
                        </div>
                        <div>{getQuorumStatusBadge(t)}</div>
                      </td>

                      <td className="py-4 px-4 text-xs text-slate-300">
                        <div>{getSecondSessionStatusText(t)}</div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/tenders/${t.id}`)}
                        >
                          Détails
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <TransactionStatusModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        state={txState}
        txHash={txHash}
        errorMessage={txError}
        title={modalTitle}
      />
    </div>
  );
};

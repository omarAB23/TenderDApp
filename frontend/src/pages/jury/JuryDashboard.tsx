import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { MOCK_TENDERS } from '../../services/mock/mockData';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  formatRemainingTime,
  getActivePhaseDeadline,
} from '../../utils/formatters';
import {
  Users2,
  Vote,
  Eye,
  CheckCircle2,
  Clock,
  Award,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { TenderPhase, type TenderData } from '../../types';

export const JuryDashboard: React.FC = () => {
  const { account, isDemoMode } = useWallet();
  const navigate = useNavigate();

  const [juryTenders, setJuryTenders] = useState<TenderData[]>([]);
  const [committedTenderIds, setCommittedTenderIds] = useState<number[]>([]);
  const [revealedTenderIds, setRevealedTenderIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [, setTick] = useState<number>(0);

  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        if (isDemoMode) {
          setJuryTenders(MOCK_TENDERS);
          setCommittedTenderIds([4, 5]);
          setRevealedTenderIds([4]);
        } else {
          const loaded = await TenderService.getAllAppelsOffres();
          if (account) {
            const authorized: TenderData[] = [];
            const committed: number[] = [];
            const revealed: number[] = [];

            for (const t of loaded) {
              const isAuth = await TenderService.isJuryAuthorizedForTender(t.id, account);
              if (isAuth) {
                authorized.push(t);
                const [hasCommitted, hasRevealed] = await Promise.all([
                  TenderService.hasJuryCommittedVote(t.id, account),
                  TenderService.hasJuryRevealedVote(t.id, account),
                ]);
                if (hasCommitted) committed.push(t.id);
                if (hasRevealed) revealed.push(t.id);
              }
            }
            setJuryTenders(authorized);
            setCommittedTenderIds(committed);
            setRevealedTenderIds(revealed);
          } else {
            setJuryTenders([]);
          }
        }
      } catch (err) {
        console.error('Erreur chargement dashboard jury:', err);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [account, isDemoMode]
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

  const voteCommitPhaseTenders = juryTenders.filter(
    (t) => t.etat === TenderPhase.EngagementVotes
  );
  const voteRevealPhaseTenders = juryTenders.filter(
    (t) => t.etat === TenderPhase.RevelationVotes
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Espace Membre du Jury
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Suivez le quorum en temps réel, évaluez les offres révélées et engagez/révélez votre vote scellé.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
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
            variant="purple"
            size="sm"
            onClick={() => navigate('/jury/votes')}
            leftIcon={<Vote className="w-4 h-4" />}
          >
            Suivi des Votes & Quorum
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Marchés Assignés"
          value={juryTenders.length}
          icon={<Users2 className="w-5 h-5" />}
          tone="purple"
        />
        <StatCard
          label="Scrutins Commit"
          value={voteCommitPhaseTenders.length}
          icon={<Vote className="w-5 h-5" />}
          tone="blue"
        />
        <StatCard
          label="Votes à Révéler"
          value={voteRevealPhaseTenders.length}
          icon={<Clock className="w-5 h-5" />}
          tone="amber"
        />
        <StatCard
          label="Clôturés"
          value={juryTenders.filter((t) => t.estCloture).length}
          icon={<Award className="w-5 h-5" />}
          tone="emerald"
        />
      </div>

      {/* Alerte Scrutin Commit actif */}
      {voteCommitPhaseTenders.length > 0 && (
        <div className="p-5 rounded-3xl bg-violet-50 dark:bg-violet-500/12 border border-violet-200 dark:border-violet-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Vote className="w-5 h-5 text-violet-700 dark:text-violet-300 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Session de Vote Ouverte : {voteCommitPhaseTenders.length} marché(s) en phase Commit
              </h4>
              <p className="text-xs text-violet-900/85 dark:text-violet-200/85 mt-0.5">
                Le vote reste ouvert à tous les jurés jusqu'à la date limite. À l'échéance, si le quorum requis est atteint, la phase de révélation s'ouvrira automatiquement.
              </p>
            </div>
          </div>
          <Button
            variant="purple"
            size="sm"
            onClick={() => navigate(`/jury/votes?tenderId=${voteCommitPhaseTenders[0]!.id}`)}
            className="shrink-0"
          >
            Engager mon vote
          </Button>
        </div>
      )}

      {/* Alerte Révélation active */}
      {voteRevealPhaseTenders.length > 0 && (
        <div className="p-5 rounded-3xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Dépouillement ouvert : {voteRevealPhaseTenders.length} marché(s) en attente de révélation de votre vote
              </h4>
              <p className="text-xs text-amber-900/85 dark:text-amber-200/85 mt-0.5">
                Révélez votre vote engagé avant l'expiration de la phase Reveal.
              </p>
            </div>
          </div>
          <Button
            variant="amber"
            size="sm"
            onClick={() => navigate(`/jury/votes?tenderId=${voteRevealPhaseTenders[0]!.id}`)}
            className="shrink-0"
          >
            Révéler mon vote
          </Button>
        </div>
      )}

      <Card>
        <CardHeader
          title="Appels d'Offres Assignés à la Commission"
          subtitle="Suivi en temps réel de la phase, du quorum, de la session et de vos actions de vote"
        />

        {juryTenders.length === 0 ? (
          <div className="text-center py-12 text-slate-500 dark:text-slate-400">
            <Users2 className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <p className="text-sm">Vous n'êtes actuellement assigné à aucun appel d'offres.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-50 dark:bg-[#0E161F] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700/80">
                <tr>
                  <th className="py-3.5 px-4 font-bold">Marché</th>
                  <th className="py-3.5 px-4 font-bold">Phase & Session</th>
                  <th className="py-3.5 px-4 font-bold">Quorum / Votes</th>
                  <th className="py-3.5 px-4 font-bold">Temps Restant</th>
                  <th className="py-3.5 px-4 font-bold">Mon Statut</th>
                  <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-[#121B24]">
                {juryTenders.map((t) => {
                  const hasCommitted = committedTenderIds.includes(t.id);
                  const hasRevealed = revealedTenderIds.includes(t.id);
                  const deadline = getActivePhaseDeadline(t);

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors">
                      <td className="py-4 px-4 font-medium text-slate-900 dark:text-white">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-bold text-violet-800 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/12 px-2.5 py-0.5 rounded-full border border-violet-200 dark:border-violet-500/30">
                            #{t.id}
                          </span>
                          <div>
                            <span className="block font-bold truncate max-w-xs">
                              {t.title || `Appel d'offres n°${t.id}`}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t.nombreOffres} offre(s) déposée(s)
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 space-y-1">
                        <Badge phase={t.etat} />
                        {t.numeroSession === 2 && (
                          <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            2e Convocation (Session 2)
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-xs font-mono">
                        <div className="text-slate-900 dark:text-white font-bold">
                          {t.nombreVotesEngages} / {t.quorumRequis} requis
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">({t.totalMembres} jurés inscrits)</div>
                      </td>

                      <td className="py-4 px-4 text-xs text-teal-700 dark:text-teal-300 font-bold font-mono">
                        {deadline > 0 ? formatRemainingTime(deadline) : '—'}
                      </td>

                      <td className="py-4 px-4 text-xs">
                        {t.etat < TenderPhase.EngagementVotes && (
                          <span className="text-slate-500 dark:text-slate-400">Attente révélation offres</span>
                        )}
                        {t.etat === TenderPhase.EngagementVotes &&
                          (hasCommitted ? (
                            <span className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Vote engagé ✓
                            </span>
                          ) : (
                            <span className="text-violet-700 dark:text-violet-300 font-bold animate-pulse">
                              Vote non encore engagé
                            </span>
                          ))}
                        {t.etat === TenderPhase.QuorumNonAtteint && (
                          <span className="text-amber-700 dark:text-amber-300 font-semibold">
                            {hasCommitted
                              ? 'Vote S1 conservé (attente S2)'
                              : 'En attente ouverture S2'}
                          </span>
                        )}
                        {t.etat === TenderPhase.RevelationVotes &&
                          (hasRevealed ? (
                            <span className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Vote révélé ✓
                            </span>
                          ) : hasCommitted ? (
                            <span className="text-amber-700 dark:text-amber-300 font-bold animate-pulse">
                              À révéler maintenant
                            </span>
                          ) : (
                            <span className="text-slate-400">Non votant</span>
                          ))}
                        {t.etat === TenderPhase.Cloture && (
                          <span className="text-slate-500 dark:text-slate-400 font-medium">Clôturé</span>
                        )}
                        {t.etat === TenderPhase.QuorumNonAtteintFinal && (
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">Quorum final non atteint</span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right space-x-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/jury/evaluations?tenderId=${t.id}`)}
                          leftIcon={<Eye className="w-3.5 h-3.5" />}
                        >
                          Évaluer
                        </Button>

                        {t.etat === TenderPhase.EngagementVotes && !hasCommitted && (
                          <Button
                            variant="purple"
                            size="sm"
                            onClick={() => navigate(`/jury/votes?tenderId=${t.id}`)}
                            leftIcon={<Vote className="w-3.5 h-3.5" />}
                          >
                            Engager mon vote
                          </Button>
                        )}

                        {t.etat === TenderPhase.RevelationVotes && hasCommitted && !hasRevealed && (
                          <Button
                            variant="amber"
                            size="sm"
                            onClick={() => navigate(`/jury/votes?tenderId=${t.id}`)}
                            leftIcon={<KeyRound className="w-3.5 h-3.5" />}
                          >
                            Révéler mon vote
                          </Button>
                        )}

                        {((t.etat === TenderPhase.EngagementVotes && hasCommitted) ||
                          (t.etat === TenderPhase.RevelationVotes && (!hasCommitted || hasRevealed)) ||
                          t.etat === TenderPhase.QuorumNonAtteint) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/jury/votes?tenderId=${t.id}`)}
                          >
                            Suivi Quorum
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

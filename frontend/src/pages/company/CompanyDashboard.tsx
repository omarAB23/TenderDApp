import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { MOCK_TENDERS } from '../../services/mock/mockData';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatRemainingTime } from '../../utils/formatters';
import {
  FileText,
  Send,
  Trophy,
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
} from 'lucide-react';
import type { TenderData } from '../../types';

export const CompanyDashboard: React.FC = () => {
  const { account, isDemoMode } = useWallet();
  const navigate = useNavigate();

  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [submittedTenderIds, setSubmittedTenderIds] = useState<number[]>([]);
  const [unrevealedTenderIds, setUnrevealedTenderIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        if (isDemoMode) {
          setTenders(MOCK_TENDERS);
          setSubmittedTenderIds([1, 2, 4]);
          setUnrevealedTenderIds([2]);
        } else {
          const loaded = await TenderService.getAllAppelsOffres();
          setTenders(loaded);

          if (account) {
            const submitted: number[] = [];
            const needReveal: number[] = [];
            for (const t of loaded) {
              const hasSub = await TenderService.hasCompanySubmitted(t.id, account);
              if (hasSub) {
                submitted.push(t.id);
                if (t.etat === 1) {
                  const myOffer = await TenderService.getCompanyOfferForTender(t.id, t.nombreOffres, account);
                  if (myOffer && !myOffer.estRevelee) {
                    needReveal.push(t.id);
                  }
                }
              }
            }
            setSubmittedTenderIds(submitted);
            setUnrevealedTenderIds(needReveal);
          }
        }
      } catch (err) {
        console.error('Erreur chargement dashboard entreprise:', err);
      } finally {
        setIsLoading(false);
      }
    };
    load();
    if (isDemoMode) return;
    return TenderService.subscribeToUpdates(() => {
      void load();
    }, 10000);
  }, [account, isDemoMode]);

  const nowSec = Math.floor(Date.now() / 1000);
  const openTenders = tenders.filter((t) => t.etat === 0 && (isDemoMode || nowSec < t.dateFinSoumission));
  const revealPendingTenders = tenders.filter((t) => unrevealedTenderIds.includes(t.id));
  const participatedTenders = tenders.filter((t) => submittedTenderIds.includes(t.id));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Espace Entreprise</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Participation ouverte sans inscription préalable : consultez les cahiers des charges, déposez vos engagements scellés et révélez vos offres à l'échéance.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate('/tenders')}
          leftIcon={<FileText className="w-4 h-4" />}
        >
          Consulter les Marchés Ouverts
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Marchés Ouverts"
          value={openTenders.length}
          tone="blue"
          hint="Soumission active"
          icon={<FileText className="w-5 h-5" />}
        />
        <StatCard
          label="Mes Participations"
          value={participatedTenders.length}
          tone="purple"
          hint="Engagements déposés"
          onClick={() => navigate('/company/submissions')}
          icon={<Send className="w-5 h-5" />}
        />
        <StatCard
          label="Offres à Révéler"
          value={revealPendingTenders.length}
          tone="amber"
          hint="Action requise en Reveal"
          onClick={() => navigate('/company/submissions')}
          icon={<Clock className="w-5 h-5" />}
        />
        <StatCard
          label="Marchés Clôturés"
          value={tenders.filter((t) => t.estCloture).length}
          tone="emerald"
          hint="Voir le palmarès"
          onClick={() => navigate('/results')}
          icon={<Trophy className="w-5 h-5" />}
        />
      </div>

      {revealPendingTenders.length > 0 && (
        <div className="p-5 rounded-3xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Action Requise : {revealPendingTenders.length} offre(s) en attente de révélation !
              </h4>
              <p className="text-xs text-amber-900/90 dark:text-amber-200/90 mt-0.5">
                La phase de soumission est close. Publiez votre PDF sur Pinata et révélez votre offre avec votre salt avant l'échéance.
              </p>
            </div>
          </div>
          <Button
            variant="amber"
            size="sm"
            onClick={() => navigate('/company/submissions')}
            className="shrink-0"
          >
            Accéder aux Révélations
          </Button>
        </div>
      )}

      <Card>
        <CardHeader
          title="Appels d'Offres en Phase de Soumission"
          subtitle="Déposez votre engagement cryptographique scellé avant la clôture."
          action={
            <Button variant="outline" size="sm" onClick={() => navigate('/tenders')} rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              Voir tout
            </Button>
          }
        />

        {isLoading ? (
          <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-sm">Chargement des appels d'offres...</div>
        ) : openTenders.length === 0 ? (
          <div className="text-center py-10 text-slate-500 dark:text-slate-400">
            <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm">Aucun marché n'est actuellement en phase de soumission ouverte.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {openTenders.map((t) => {
              const alreadySubmitted = submittedTenderIds.includes(t.id);
              return (
                <div
                  key={t.id}
                  className="p-5 rounded-3xl bg-slate-50/80 dark:bg-[#0E161F]/90 border border-slate-200/90 dark:border-slate-800 hover:border-teal-400 hover:bg-white dark:hover:bg-[#16222D] hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="font-mono text-xs font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/12 px-3 py-0.5 rounded-full border border-teal-200 dark:border-teal-500/30">
                        Marché #{t.id}
                      </span>
                      <Badge phase={t.etat} />
                    </div>

                    <h4 className="text-base font-bold text-slate-900 dark:text-white mb-1.5 line-clamp-1">
                      {t.title || `Appel d'offres n°${t.id}`}
                    </h4>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-4 leading-relaxed">
                      {t.description || 'Consultez le cahier des charges officiel pour prendre connaissance des exigences techniques et administratives.'}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-4 bg-white dark:bg-[#121B24] p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div>
                        <span>Date limite : </span>
                        <strong className="text-slate-900 dark:text-white font-mono">{formatRemainingTime(t.dateFinSoumission)}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-800">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/tenders/${t.id}`)}
                    >
                      Détails & Cahier des charges
                    </Button>

                    {alreadySubmitted ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        Engagement soumis
                      </span>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate(`/company/submit/${t.id}`)}
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                      >
                        Soumettre une offre
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

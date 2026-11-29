import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { MOCK_TENDERS } from '../../services/mock/mockData';
import { Card, CardHeader } from '../../components/ui/Card';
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
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Espace Entreprise</h1>
          <p className="text-sm text-slate-400 mt-1">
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
        <Card className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Marchés Ouverts</p>
            <p className="text-2xl font-bold text-white mt-0.5">{openTenders.length}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 cursor-pointer hover:border-slate-700" onClick={() => navigate('/company/submissions')}>
          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Send className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Mes Participations</p>
            <p className="text-2xl font-bold text-white mt-0.5">{participatedTenders.length}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 cursor-pointer hover:border-slate-700" onClick={() => navigate('/company/submissions')}>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Offres à Révéler</p>
            <p className="text-2xl font-bold text-amber-400 mt-0.5">{revealPendingTenders.length}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 cursor-pointer hover:border-slate-700" onClick={() => navigate('/results')}>
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Marchés Clôturés</p>
            <p className="text-2xl font-bold text-white mt-0.5">{tenders.filter((t) => t.estCloture).length}</p>
          </div>
        </Card>
      </div>

      {revealPendingTenders.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-950/40 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-amber-200">
                Action Requise : {revealPendingTenders.length} offre(s) en attente de révélation !
              </h4>
              <p className="text-xs text-amber-300/80 mt-0.5">
                La phase de soumission est close. Publiez votre PDF sur Pinata et révélez votre offre avec votre salt avant l'échéance.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/company/submissions')}
            className="bg-amber-600 hover:bg-amber-500 shadow-amber-600/20 shrink-0"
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
          <div className="text-center py-10 text-slate-400 text-sm">Chargement des appels d'offres...</div>
        ) : openTenders.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <FileText className="w-8 h-8 mx-auto text-slate-600 mb-2" />
            <p className="text-sm">Aucun marché n'est actuellement en phase de soumission ouverte.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {openTenders.map((t) => {
              const alreadySubmitted = submittedTenderIds.includes(t.id);
              return (
                <div
                  key={t.id}
                  className="p-5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="font-mono text-xs text-blue-400 bg-blue-950 px-2 py-0.5 rounded border border-blue-900/50">
                        #{t.id}
                      </span>
                      <Badge phase={t.etat} />
                    </div>

                    <h4 className="text-base font-semibold text-white mb-1.5 line-clamp-1">
                      {t.title || `Appel d'offres n°${t.id}`}
                    </h4>

                    <p className="text-xs text-slate-400 line-clamp-2 mb-4 leading-relaxed">
                      {t.description || 'Consultez le cahier des charges officiel pour prendre connaissance des exigences techniques et administratives.'}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-slate-400 mb-4 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
                      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      <div>
                        <span>Date limite : </span>
                        <strong className="text-slate-200">{formatRemainingTime(t.dateFinSoumission)}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/60">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/tenders/${t.id}`)}
                    >
                      Détails & Cahier des charges
                    </Button>

                    {alreadySubmitted ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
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

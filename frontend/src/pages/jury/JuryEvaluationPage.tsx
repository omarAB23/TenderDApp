import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { IpfsService } from '../../services/ipfs/ipfsService';
import { formatEth, formatAddress } from '../../utils/formatters';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  Vote,
  ExternalLink,
  Clock,
  Coins,
  FileCheck2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import type { TenderData, OfferData } from '../../types';
import { MOCK_TENDERS, MOCK_OFFERS } from '../../services/mock/mockData';

export const JuryEvaluationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTenderId = searchParams.get('tenderId');

  const { account, isDemoMode } = useWallet();
  const navigate = useNavigate();

  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<number>(initialTenderId ? Number(initialTenderId) : 1);
  const [offers, setOffers] = useState<OfferData[]>([]);
  const [isAuthorizedInSnapshot, setIsAuthorizedInSnapshot] = useState<boolean>(true);
  const [, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadTenders = async () => {
      try {
        if (isDemoMode) {
          setTenders(MOCK_TENDERS);
          if (!initialTenderId && MOCK_TENDERS.length > 0) {
            setSelectedTenderId(MOCK_TENDERS[1].id);
          }
        } else {
          const loaded = await TenderService.getAllAppelsOffres();
          setTenders(loaded);
          if (!initialTenderId && loaded.length > 0) {
            setSelectedTenderId(loaded[0].id);
          }
        }
      } catch (err) {
        console.error('Erreur chargement tenders:', err);
      }
    };
    loadTenders();
  }, [isDemoMode, initialTenderId]);

  useEffect(() => {
    const loadOffers = async () => {
      if (!selectedTenderId) return;
      setIsLoading(true);
      try {
        if (isDemoMode) {
          setOffers(MOCK_OFFERS[selectedTenderId] || []);
          setIsAuthorizedInSnapshot(true);
        } else {
          const tender = tenders.find((t) => t.id === selectedTenderId);
          const [loaded, inSnapshot] = await Promise.all([
            tender && tender.nombreOffres > 0
              ? TenderService.getAllOffresForTender(tender.id, tender.nombreOffres)
              : Promise.resolve([]),
            account
              ? TenderService.isJuryAuthorizedForTender(selectedTenderId, account)
              : Promise.resolve(false),
          ]);
          setOffers(loaded);
          setIsAuthorizedInSnapshot(inSnapshot);
        }
      } catch (err) {
        console.error('Erreur chargement offres:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadOffers();
  }, [selectedTenderId, tenders, account, isDemoMode]);

  const currentTender = tenders.find((t) => t.id === selectedTenderId);
  const revealedOffers = offers.filter((o) => o.estRevelee);
  const unrevealedCount = offers.length - revealedOffers.length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Évaluation des Offres</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Examen approfondi des propositions techniques et financières révélées par les entreprises soumissionnaires.
          </p>
        </div>

        {currentTender && currentTender.etat === 2 && isAuthorizedInSnapshot && (
          <Button
            variant="purple"
            onClick={() => navigate(`/jury/votes?tenderId=${currentTender.id}`)}
            leftIcon={<Vote className="w-4 h-4" />}
          >
            Engager mon vote
          </Button>
        )}
        {currentTender && currentTender.etat === 3 && isAuthorizedInSnapshot && (
          <Button
            variant="amber"
            onClick={() => navigate(`/jury/votes?tenderId=${currentTender.id}`)}
            leftIcon={<Vote className="w-4 h-4" />}
          >
            Révéler mon vote
          </Button>
        )}
      </div>

      {currentTender && !isAuthorizedInSnapshot && (
        <div className="p-4 rounded-3xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Hors du snapshot du jury pour ce marché</p>
            <p className="text-amber-800 dark:text-amber-300 mt-0.5">
              Vous êtes bien enregistré dans <code className="font-mono font-semibold">Registry.sol</code>, mais votre adresse ne figurait pas dans le snapshot du jury au moment de la création de l'appel d'offres #{currentTender.id} (<code className="font-mono">juryAutorisePourAppel = false</code>). Vous ne pouvez pas voter sur ce scrutin.
            </p>
          </div>
        </div>
      )}

      {/* Tender Selector */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
            Sélectionner un marché à examiner :
          </span>
          <select
            value={selectedTenderId}
            onChange={(e) => setSelectedTenderId(Number(e.target.value))}
            className="bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-full px-4 py-2 text-sm font-medium text-slate-900 dark:text-white"
          >
            {tenders.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.id} - {t.title || `Marché n°${t.id}`}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Tender Overview Info */}
      {currentTender && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#121B24] border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="font-mono text-xs font-bold text-violet-800 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/12 px-3 py-0.5 rounded-full border border-violet-200 dark:border-violet-500/30">
                Marché #{currentTender.id}
              </span>
              <Badge phase={currentTender.etat} />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{currentTender.title || `Appel d'offres n°${currentTender.id}`}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">{currentTender.description}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {currentTender.cidCahierDesCharges && (
              <a
                href={IpfsService.getGatewayUrl(currentTender.cidCahierDesCharges)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-teal-50 dark:bg-teal-500/12 hover:bg-teal-100 dark:hover:bg-teal-500/22 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 transition-colors"
              >
                <span>Cahier des charges PDF</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Offers Evaluation Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Propositions Révélées ({revealedOffers.length} validée(s))
          </h2>
          {unrevealedCount > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
              {unrevealedCount} offre(s) scellée(s) non révélée(s)
            </span>
          )}
        </div>

        {revealedOffers.length === 0 ? (
          <Card className="text-center py-12">
            <Lock className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <h4 className="text-base font-bold text-slate-900 dark:text-white">Aucune offre révélée pour ce marché</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              Les offres sont encore sous scellé cryptographique ou la phase de révélation n'est pas encore terminée.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {revealedOffers.map((offer) => (
              <Card key={offer.id} hoverable className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800/80">
                    <span className="font-mono text-xs font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/12 px-3 py-1 rounded-full border border-teal-200 dark:border-teal-500/30">
                      Offre #{offer.id}
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                      {formatAddress(offer.entreprise, 6)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="p-3.5 bg-amber-50/60 dark:bg-amber-500/12 rounded-2xl border border-amber-200/80 dark:border-amber-500/30">
                      <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider block">
                        Montant Proposé
                      </span>
                      <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5 font-mono">
                        <Coins className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        {formatEth(offer.montant)}
                      </p>
                    </div>

                    <div className="p-3.5 bg-teal-50/60 dark:bg-teal-500/12 rounded-2xl border border-teal-200/80 dark:border-teal-500/30">
                      <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider block">
                        Délai Réalisation
                      </span>
                      <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5 font-mono">
                        <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        {offer.delai} jours
                      </p>
                    </div>
                  </div>

                  {/* Document & Hashes */}
                  <div className="space-y-2 text-xs font-mono bg-slate-50 dark:bg-[#0E161F] p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 mb-4">
                    <div className="text-slate-700 dark:text-slate-300 truncate">
                      <span className="text-slate-400">Hash vérifié : </span>
                      {offer.hashDocument}
                    </div>
                    {offer.cidDocument && (
                      <div className="text-slate-700 dark:text-slate-300 truncate">
                        <span className="text-slate-400">CID Document : </span>
                        {offer.cidDocument}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  {offer.cidDocument ? (
                    <a
                      href={IpfsService.getGatewayUrl(offer.cidDocument)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200 font-bold transition-colors"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      <span>Dossier Technique IPFS</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400 italic">Document hors ligne certifié</span>
                  )}

                  {currentTender && currentTender.etat === 2 && isAuthorizedInSnapshot && (
                    <Button
                      variant="purple"
                      size="sm"
                      onClick={() => navigate(`/jury/votes?tenderId=${currentTender.id}&voteOfferId=${offer.id}`)}
                      leftIcon={<Vote className="w-3.5 h-3.5" />}
                    >
                      Soutenir cette offre
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

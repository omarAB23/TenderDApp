import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { IpfsService } from '../../services/ipfs/ipfsService';
import { formatEth, formatAddress } from '../../utils/formatters';
import { TenderMetadataStore } from '../../utils/tenderMetadataStore';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  Trophy,
  ExternalLink,
  Coins,
  Clock,
  AlertCircle,
  Vote,
  XCircle,
} from 'lucide-react';
import { TenderPhase, type TenderData, type OfferData } from '../../types';
import { MOCK_TENDERS, MOCK_OFFERS } from '../../services/mock/mockData';

export const ResultsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTenderId = searchParams.get('tenderId');

  const { isDemoMode } = useWallet();
  const navigate = useNavigate();

  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<number>(initialTenderId ? Number(initialTenderId) : 0);
  const [offers, setOffers] = useState<OfferData[]>([]);
  const [txLinks, setTxLinks] = useState<{ creationTx?: string; closingTx?: string }>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const load = async () => {
      try {
        if (isDemoMode) {
          setTenders(MOCK_TENDERS);
          if (!initialTenderId) setSelectedTenderId(4);
        } else {
          const loaded = await TenderService.getAllAppelsOffres();
          setTenders(loaded);
          if (!initialTenderId && loaded.length > 0) {
            const closed = loaded.find((t) => t.estCloture);
            setSelectedTenderId(closed ? closed.id : loaded[0].id);
          }
        }
      } catch (err) {
        console.error('Erreur chargement tenders results:', err);
      }
    };
    load();
  }, [isDemoMode, initialTenderId]);

  useEffect(() => {
    const loadOffers = async () => {
      if (!selectedTenderId) return;
      setIsLoading(true);
      try {
        if (isDemoMode) {
          setOffers(MOCK_OFFERS[selectedTenderId] || []);
          setTxLinks({
            closingTx: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b',
          });
        } else {
          const tender = tenders.find((t) => t.id === selectedTenderId);
          const [loadedOffers, links] = await Promise.all([
            tender && tender.nombreOffres > 0
              ? TenderService.getAllOffresForTender(tender.id, tender.nombreOffres)
              : Promise.resolve([]),
            TenderService.getTenderTransactions(selectedTenderId),
          ]);
          setOffers(loadedOffers);
          setTxLinks(links);
        }
      } catch (err) {
        console.error('Erreur chargement offres results:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadOffers();
  }, [selectedTenderId, tenders, isDemoMode]);

  const currentTender = tenders.find((t) => t.id === selectedTenderId);
  const winningOffer = offers.find((o) => o.id === currentTender?.offreGagnanteId);
  const contractAddr = TenderService.getContractAddress();
  const majorityThreshold = currentTender ? Math.floor(currentTender.nombreVotesReveles / 2) + 1 : 1;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight flex items-center gap-3">
          <Trophy className="w-8 h-8 text-amber-400" />
          <span>Résultats Officiels & Palmarès des Marchés</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Attribution calculée automatiquement par <code className="font-mono text-slate-300">TenderManager._cloturerAppelOffre</code> à la majorité absolue des votes révélés.
        </p>
      </div>

      {tenders.length > 0 && (
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Sélectionner un appel d'offres :
            </span>
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(Number(e.target.value))}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.id} - {t.title || `Marché n°${t.id}`} {t.estCloture ? '(Clôturé)' : '(En cours)'}
                </option>
              ))}
            </select>
          </div>
        </Card>
      )}

      {currentTender && currentTender.estCloture && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-950 border border-amber-500/40 p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-wider mb-3">
                <Trophy className="w-3.5 h-3.5" />
                <span>Résultat Définitif Proclamé On-Chain</span>
              </div>

              <h2 className="text-2xl font-bold text-white">
                {currentTender.title || `Marché n°${currentTender.id}`}
              </h2>

              {winningOffer ? (
                <div className="mt-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-200">
                    <span className="text-slate-400">Entreprise Lauréate :</span>
                    <span className="font-mono font-bold text-emerald-400 text-base">
                      {TenderMetadataStore.getEntityName(winningOffer.entreprise)
                        ? `${TenderMetadataStore.getEntityName(winningOffer.entreprise)} (${formatAddress(winningOffer.entreprise, 6)})`
                        : winningOffer.entreprise}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300 pt-1">
                    <span className="flex items-center gap-1">
                      <Coins className="w-4 h-4 text-amber-400" />
                      Montant : <strong>{formatEth(winningOffer.montant)}</strong>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4 text-blue-400" />
                      Délai : <strong>{winningOffer.delai} jours</strong>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-purple-300">
                      <Vote className="w-4 h-4" />
                      Score : <strong>{winningOffer.nombreVotes} / {currentTender.nombreVotesReveles} voix</strong> (seuil majorité : {majorityThreshold})
                    </span>
                  </div>

                  {txLinks.closingTx && !isDemoMode && (
                    <div className="text-xs font-mono text-slate-400 pt-2">
                      Tx Clôture :{' '}
                      <a
                        href={`https://sepolia.etherscan.io/tx/${txLinks.closingTx}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                      >
                        <span>{formatAddress(txLinks.closingTx, 10)}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amber-200 text-sm mt-2">
                  Marché clôturé sans attribution (<code className="font-mono">offreGagnanteId = 0</code>) : aucune offre n'a obtenu la majorité absolue stricte ({majorityThreshold} voix sur {currentTender.nombreVotesReveles} révélées).
                </p>
              )}
            </div>

            <div className="shrink-0 flex flex-col gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate(`/tenders/${currentTender.id}`)}
              >
                Voir détails du marché
              </Button>
              <a
                href={
                  !isDemoMode && txLinks.closingTx
                    ? `https://sepolia.etherscan.io/tx/${txLinks.closingTx}`
                    : contractAddr
                    ? `https://sepolia.etherscan.io/address/${contractAddr}`
                    : 'https://sepolia.etherscan.io'
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors font-mono py-1"
              >
                <span>Consulter sur Sepolia Etherscan</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {currentTender && currentTender.etat === TenderPhase.QuorumNonAtteintFinal && (
        <div className="p-6 rounded-3xl bg-rose-950/40 border border-rose-500/40 flex items-start gap-4">
          <XCircle className="w-7 h-7 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-white">
              Appel d'offres non clôturé faute de quorum (Session 2 expirée)
            </h3>
            <p className="text-xs text-rose-200/85 mt-1 leading-relaxed">
              Le quorum minimal requis n'a pas été atteint à l'issue de la deuxième convocation ({currentTender.nombreVotesEngages} vote(s) engagé(s) sur {currentTender.quorumRequis} requis). Conformément au smart contract, aucun résultat n'a été calculé et aucun gagnant n'a été désigné.
            </p>
          </div>
        </div>
      )}

      {currentTender &&
        !currentTender.estCloture &&
        currentTender.etat !== TenderPhase.QuorumNonAtteintFinal && (
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-white">Ce marché est encore en cours d'instruction</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                L'attribution définitive sera calculée sur la blockchain lors de la clôture après la révélation des votes.
              </p>
            </div>
          </div>
          <Badge phase={currentTender.etat} />
        </div>
      )}

      <Card>
        <CardHeader
          title="Récapitulatif des Offres Validées"
          subtitle="Détails financiers, dossiers IPFS et suffrages exprimés"
        />

        {isLoading ? (
          <div className="py-10 text-center text-slate-400 text-xs">Chargement des résultats...</div>
        ) : offers.filter((o) => o.estRevelee).length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-xs">
            Aucune offre révélée n'est disponible pour cet appel d'offres.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-950/60 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">Offre</th>
                  <th className="py-3 px-4 font-semibold">Entreprise</th>
                  <th className="py-3 px-4 font-semibold">Montant</th>
                  <th className="py-3 px-4 font-semibold">Délai</th>
                  <th className="py-3 px-4 font-semibold">Dossier IPFS</th>
                  <th className="py-3 px-4 font-semibold">Suffrages</th>
                  <th className="py-3 px-4 font-semibold text-right">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {offers.filter((o) => o.estRevelee).map((off) => {
                  const isWinner = currentTender?.estCloture && currentTender.offreGagnanteId === off.id;
                  return (
                    <tr
                      key={off.id}
                      className={`transition-colors ${
                        isWinner ? 'bg-amber-950/20 font-semibold' : 'hover:bg-slate-800/20'
                      }`}
                    >
                      <td className="py-4 px-4 font-mono font-bold text-blue-400">
                        #{off.id}
                      </td>

                      <td className="py-4 px-4 font-mono text-xs text-slate-300" title={off.entreprise}>
                        {formatAddress(off.entreprise, 6)}
                      </td>

                      <td className="py-4 px-4 font-mono text-xs text-white">
                        {formatEth(off.montant)}
                      </td>

                      <td className="py-4 px-4 font-mono text-xs text-slate-300">
                        {off.delai} jours
                      </td>

                      <td className="py-4 px-4 text-xs">
                        {off.cidDocument ? (
                          <a
                            href={IpfsService.getGatewayUrl(off.cidDocument)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                          >
                            <span>PDF</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="py-4 px-4 font-mono text-xs text-purple-400 font-bold">
                        {off.nombreVotes} voix
                      </td>

                      <td className="py-4 px-4 text-right">
                        {isWinner ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            <Trophy className="w-3.5 h-3.5 text-amber-400" />
                            Lauréat
                          </span>
                        ) : currentTender?.estCloture ? (
                          <span className="text-xs text-slate-500">Non retenue</span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">En délibération</span>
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

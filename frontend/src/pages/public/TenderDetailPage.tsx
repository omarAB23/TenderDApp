import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { IpfsService } from '../../services/ipfs/ipfsService';
import {
  formatDateTime,
  formatRemainingTime,
  formatEth,
  formatAddress,
  getActivePhaseDeadline,
} from '../../utils/formatters';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  FileText,
  ExternalLink,
  Clock,
  Send,
  Eye,
  Vote,
  Trophy,
  ArrowLeft,
  CheckCircle2,
  HardDrive,
  Lock,
  AlertTriangle,
  Users2,
  XCircle,
  KeyRound,
} from 'lucide-react';
import { TenderPhase, type TenderData, type OfferData } from '../../types';
import { MOCK_TENDERS, MOCK_OFFERS } from '../../services/mock/mockData';

export const TenderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const tenderId = Number(id);

  const { account, isConnected, isDemoMode, demoRole } = useWallet();
  const { detectedRole } = useRole();
  const navigate = useNavigate();

  const [tender, setTender] = useState<TenderData | null>(null);
  const [offers, setOffers] = useState<OfferData[]>([]);
  const [hasCompanySubmitted, setHasCompanySubmitted] = useState<boolean>(false);
  const [myOfferRevealed, setMyOfferRevealed] = useState<boolean>(false);
  const [isJuryAuthorized, setIsJuryAuthorized] = useState<boolean>(false);
  const [hasJuryCommitted, setHasJuryCommitted] = useState<boolean>(false);
  const [hasJuryRevealed, setHasJuryRevealed] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [, setTick] = useState<number>(0);

  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  const loadTender = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        if (isDemoMode) {
          const found = MOCK_TENDERS.find((t) => t.id === tenderId);
          setTender(found || null);
          setOffers(MOCK_OFFERS[tenderId] || []);
          setHasCompanySubmitted(
            demoRole === 'company' && (tenderId === 1 || tenderId === 2)
          );
          setMyOfferRevealed(demoRole === 'company' && tenderId === 4);
          setIsJuryAuthorized(demoRole === 'jury');
          setHasJuryCommitted(demoRole === 'jury' && (tenderId === 4 || tenderId === 5));
          setHasJuryRevealed(demoRole === 'jury' && tenderId === 4);
        } else {
          const loadedTender = await TenderService.getAppelOffre(tenderId);
          setTender(loadedTender);

          let loadedOffers: OfferData[] = [];
          if (loadedTender.nombreOffres > 0) {
            loadedOffers = await TenderService.getAllOffresForTender(
              tenderId,
              loadedTender.nombreOffres
            );
            setOffers(loadedOffers);
          } else {
            setOffers([]);
          }

          if (account) {
            const [sub, juryAuth] = await Promise.all([
              TenderService.hasCompanySubmitted(tenderId, account),
              TenderService.isJuryAuthorizedForTender(tenderId, account),
            ]);
            setHasCompanySubmitted(sub);
            setIsJuryAuthorized(juryAuth);

            const mine = loadedOffers.find(
              (o) => o.entreprise.toLowerCase() === account.toLowerCase()
            );
            setMyOfferRevealed(Boolean(mine?.estRevelee));

            if (juryAuth) {
              const [jCommitted, jRevealed] = await Promise.all([
                TenderService.hasJuryCommittedVote(tenderId, account),
                TenderService.hasJuryRevealedVote(tenderId, account),
              ]);
              setHasJuryCommitted(jCommitted);
              setHasJuryRevealed(jRevealed);
            }
          }
        }
      } catch (err) {
        console.error('Erreur chargement tender detail:', err);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [account, demoRole, isDemoMode, tenderId]
  );

  useEffect(() => {
    if (tenderId) void loadTender(false);
  }, [loadTender, tenderId]);

  useEffect(() => {
    if (isDemoMode || !tenderId) return;
    return TenderService.subscribeToUpdates(() => {
      void loadTender(true);
    }, 10000);
  }, [isDemoMode, loadTender, tenderId]);

  if (isLoading) {
    return (
      <div className="py-20 text-center text-slate-400">
        <Clock className="w-8 h-8 animate-spin mx-auto text-blue-500 mb-2" />
        <p>Chargement des détails de l'appel d'offres...</p>
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="py-16 text-center text-slate-400">
        <FileText className="w-12 h-12 mx-auto text-slate-600 mb-3" />
        <h3 className="text-lg font-semibold text-white">Appel d'offres introuvable</h3>
        <Button variant="secondary" className="mt-4" onClick={() => navigate('/tenders')}>
          Retour à la liste des marchés
        </Button>
      </div>
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const currentDeadline = getActivePhaseDeadline(tender);
  const isPhaseDeadlineReached =
    currentDeadline > 0 && nowSec >= currentDeadline;

  const phases = [
    { num: 0, label: 'Soumission (Commit)', date: tender.dateFinSoumission },
    { num: 1, label: 'Révélation Offres (Reveal)', date: tender.dateFinRevelationOffres },
    {
      num: 2,
      label:
        tender.numeroSession === 2
          ? 'Vote Jury — Session 2'
          : 'Vote Jury — Session 1',
      date: tender.dateFinEngagementVotes,
    },
    { num: 3, label: 'Révélation Votes (Reveal)', date: tender.dateFinRevelationVotes },
    { num: 4, label: 'Clôturé / Résultat', date: 0 },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors mb-3 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950 px-2.5 py-0.5 rounded border border-blue-900/50">
                #{tender.id}
              </span>
              {tender.reference && (
                <span className="font-mono text-xs text-slate-400 uppercase tracking-wider">
                  Réf : {tender.reference}
                </span>
              )}
              <Badge phase={tender.etat} />
              {tender.numeroSession === 2 && (
                <Badge variant="amber">2e Convocation (Session 2)</Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {tender.title || `Appel d'offres n°${tender.id}`}
            </h1>
          </div>

          {currentDeadline > 0 && (
            <div className="text-xs bg-slate-900/80 border border-slate-800 px-4 py-2.5 rounded-xl font-mono text-slate-300">
              <span className="text-slate-500">Temps restant : </span>
              <strong className="text-blue-400">{formatRemainingTime(currentDeadline)}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Bannières spéciales Quorum Non Atteint / Échec Final */}
      {tender.etat === TenderPhase.QuorumNonAtteint && (
        <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm text-white">
              Quorum non atteint lors de la première session — Deuxième convocation prévue
            </p>
            <p className="text-amber-200/80 mt-1">
              Seulement {tender.nombreVotesEngages} vote(s) engagé(s) lors du premier tour. Une deuxième session de vote (quorum = 1, engagements précédents conservés) démarre automatiquement ou sur programmation de l'administrateur.
            </p>
          </div>
        </div>
      )}

      {tender.etat === TenderPhase.QuorumNonAtteintFinal && (
        <div className="p-5 rounded-2xl bg-rose-950/40 border border-rose-500/40 flex items-start gap-3 text-xs text-rose-200">
          <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm text-white">
              Appel d'offres non clôturé faute de quorum
            </p>
            <p className="text-rose-200/80 mt-1">
              Le quorum minimal requis n'a pas été atteint à l'issue de la deuxième session. Aucun résultat n'a été calculé et aucun gagnant n'a été désigné.
            </p>
          </div>
        </div>
      )}

      {/* Timeline Stepper */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Déroulement Automatisé des Phases & Quorum
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Jurés inscrits : <strong className="text-white">{tender.totalMembres}</strong> • Quorum :{' '}
            <strong className="text-amber-400">{tender.quorumRequis}</strong> • Votes engagés :{' '}
            <strong className="text-purple-400">{tender.nombreVotesEngages}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
          {phases.map((p) => {
            const effectiveEtat =
              tender.etat === TenderPhase.QuorumNonAtteint ? 2 : tender.etat;
            const isCompleted =
              tender.etat === TenderPhase.Cloture
                ? p.num <= 4
                : effectiveEtat > p.num && tender.etat !== TenderPhase.QuorumNonAtteintFinal;
            const isCurrent = effectiveEtat === p.num;

            return (
              <div
                key={p.num}
                className={`p-3.5 rounded-xl border relative transition-all ${
                  isCurrent
                    ? 'bg-blue-950/40 border-blue-500 shadow-md shadow-blue-900/20 ring-1 ring-blue-500/50'
                    : isCompleted
                    ? 'bg-slate-950/40 border-emerald-500/30'
                    : 'bg-slate-950/20 border-slate-800/80 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono font-bold text-slate-400">
                    Étape {p.num + 1}
                  </span>
                  {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {isCurrent && <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />}
                </div>

                <h4 className="text-xs font-semibold text-white mb-2 leading-tight">{p.label}</h4>

                {p.date > 0 && (
                  <div className="text-[11px] text-slate-400">
                    <p>{formatDateTime(p.date)}</p>
                    {isCurrent && (
                      <p className="text-blue-400 font-semibold mt-0.5">
                        {formatRemainingTime(p.date)}
                      </p>
                    )}
                  </div>
                )}
                {p.num === 4 && <p className="text-[11px] text-slate-400">Résultat immuable</p>}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Description + Panneau d'action contextuel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Description & Cahier des Charges Officiel" />
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p className="whitespace-pre-line">
              {tender.description ||
                "Consultez le cahier des charges officiel ci-dessous sur IPFS pour prendre connaissance des spécifications complètes de l'appel d'offres."}
            </p>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 mt-4">
              <h4 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-amber-400" />
                Cahier des Charges Décentralisé (IPFS Pinata)
              </h4>
              <p className="text-xs font-mono text-slate-400 break-all">
                CID : {tender.cidCahierDesCharges || 'Non renseigné'}
              </p>
              {tender.cidCahierDesCharges && (
                <a
                  href={IpfsService.getGatewayUrl(tender.cidCahierDesCharges)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-medium transition-colors pt-1"
                >
                  <span>Ouvrir le Cahier des Charges PDF sur IPFS</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-1 h-fit">
          <CardHeader title="Actions Disponibles" />
          <div className="space-y-4 text-xs">
            {tender.etat === TenderPhase.Soumission && (
              <div className="space-y-3">
                <p className="text-slate-300 leading-relaxed">
                  Phase de soumission scellée (<code className="font-mono">soumettreOffre</code>). Passage automatique à la révélation dès l'échéance atteinte.
                </p>
                {hasCompanySubmitted ? (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-emerald-300 font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Votre engagement scellé est enregistré on-chain.</span>
                  </div>
                ) : !isConnected && !isDemoMode ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    disabled={isPhaseDeadlineReached}
                    onClick={() => navigate('/connect')}
                    leftIcon={<Send className="w-4 h-4" />}
                  >
                    Connecter MetaMask pour soumettre
                  </Button>
                ) : detectedRole === 'company' ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    disabled={isPhaseDeadlineReached}
                    onClick={() => navigate(`/company/submit/${tender.id}`)}
                    leftIcon={<Send className="w-4 h-4" />}
                  >
                    Soumettre mon offre scellée
                  </Button>
                ) : (
                  <p className="text-slate-500 italic">
                    La soumission d'offres est réservée aux entreprises.
                  </p>
                )}
              </div>
            )}

            {tender.etat === TenderPhase.RevelationOffres && (
              <div className="space-y-3">
                <p className="text-slate-300 leading-relaxed">
                  Phase de révélation des offres (<code className="font-mono">revelerOffre</code>).
                </p>
                {myOfferRevealed ? (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-emerald-300 font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Votre offre a été révélée et vérifiée.</span>
                  </div>
                ) : hasCompanySubmitted ? (
                  <Button
                    variant="primary"
                    disabled={isPhaseDeadlineReached}
                    className="w-full bg-amber-600 hover:bg-amber-500 shadow-amber-600/20"
                    onClick={() => navigate('/company/submissions')}
                    leftIcon={<Eye className="w-4 h-4" />}
                  >
                    Révéler mon offre
                  </Button>
                ) : (
                  <p className="text-slate-500 italic">
                    En attente de révélation par les entreprises soumissionnaires.
                  </p>
                )}
              </div>
            )}

            {tender.etat === TenderPhase.EngagementVotes && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 text-purple-200 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Users2 className="w-4 h-4 text-purple-400" />
                    Quorum Session {tender.numeroSession}
                  </span>
                  <strong className="font-mono">
                    {tender.nombreVotesEngages} / {tender.quorumRequis}
                  </strong>
                </div>

                {isJuryAuthorized ? (
                  hasJuryCommitted ? (
                    <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-emerald-300 font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Vote déjà engagé.</span>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      disabled={isPhaseDeadlineReached}
                      className="w-full bg-purple-600 hover:bg-purple-500"
                      onClick={() => navigate(`/jury/votes?tenderId=${tender.id}`)}
                      leftIcon={<Vote className="w-4 h-4" />}
                    >
                      Engager mon vote
                    </Button>
                  )
                ) : (
                  <p className="text-slate-500 italic">
                    Scrutin réservé aux membres du snapshot du jury pour ce marché.
                  </p>
                )}
              </div>
            )}

            {tender.etat === TenderPhase.QuorumNonAtteint && (
              <div className="space-y-3">
                <p className="text-amber-200 leading-relaxed">
                  Quorum Session 1 non atteint ({tender.nombreVotesEngages}/{tender.totalMembres}). Ouverture de la 2e session (quorum = 1) en cours.
                </p>
                {detectedRole === 'admin' && (
                  <Button
                    variant="primary"
                    className="w-full bg-amber-600 hover:bg-amber-500"
                    onClick={() => navigate('/admin')}
                  >
                    Programmer la deuxième session
                  </Button>
                )}
              </div>
            )}

            {tender.etat === TenderPhase.RevelationVotes && (
              <div className="space-y-3">
                <p className="text-slate-300 leading-relaxed">
                  Quorum atteint — Révélation des votes du jury (<code className="font-mono">revelerVote</code>).
                </p>
                {isJuryAuthorized ? (
                  hasJuryRevealed ? (
                    <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-emerald-300 font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Vote révélé avec succès.</span>
                    </div>
                  ) : hasJuryCommitted ? (
                    <Button
                      variant="primary"
                      disabled={isPhaseDeadlineReached}
                      className="w-full bg-amber-600 hover:bg-amber-500"
                      onClick={() => navigate(`/jury/votes?tenderId=${tender.id}`)}
                      leftIcon={<KeyRound className="w-4 h-4" />}
                    >
                      Révéler mon vote
                    </Button>
                  ) : (
                    <p className="text-slate-500 italic">Aucun vote engagé par votre compte.</p>
                  )
                ) : (
                  <p className="text-slate-500 italic">Dépouillement par le jury en cours.</p>
                )}
              </div>
            )}

            {tender.etat === TenderPhase.Cloture && (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs">
                  <p className="font-semibold text-emerald-200">Marché clôturé sur la blockchain.</p>
                  <p className="mt-1">
                    {tender.offreGagnanteId > 0
                      ? `Offre lauréate : #${tender.offreGagnanteId}`
                      : 'Aucune majorité absolue atteinte'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate(`/results?tenderId=${tender.id}`)}
                  leftIcon={<Trophy className="w-4 h-4 text-amber-400" />}
                >
                  Consulter les résultats officiels
                </Button>
              </div>
            )}

            {tender.etat === TenderPhase.QuorumNonAtteintFinal && (
              <div className="p-3 bg-rose-950/40 border border-rose-500/30 rounded-xl text-rose-200 text-xs">
                <p className="font-semibold">Non clôturé faute de quorum</p>
                <p className="mt-1 text-rose-300/80">
                  Aucun résultat ni gagnant n'a été désigné après la 2e session.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Offers List */}
      <Card>
        <CardHeader
          title="Offres Soumises pour ce Marché"
          subtitle={`${offers.length} offre(s) reçue(s) • ${offers.filter((o) => o.estRevelee).length} révélée(s)`}
        />

        {offers.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <Send className="w-8 h-8 mx-auto text-slate-600 mb-2" />
            <p className="text-xs">Aucune offre n'a encore été soumise pour ce marché.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-950/60 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">N° Offre</th>
                  <th className="py-3 px-4 font-semibold">Entreprise</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold">Montant</th>
                  <th className="py-3 px-4 font-semibold">Délai</th>
                  <th className="py-3 px-4 font-semibold">Dossier PDF</th>
                  <th className="py-3 px-4 font-semibold text-right">Votes Jury</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {offers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-400">#{o.id}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300" title={o.entreprise}>
                      {formatAddress(o.entreprise, 6)}
                    </td>
                    <td className="py-3.5 px-4">
                      {o.estRevelee ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Révélée
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-medium">
                          <Lock className="w-3.5 h-3.5" />
                          Scellée
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">
                      {o.estRevelee ? (
                        <span className="text-white font-semibold">{formatEth(o.montant)}</span>
                      ) : (
                        <span className="text-slate-600 italic">Confidentiel</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">
                      {o.estRevelee ? (
                        <span className="text-slate-300">{o.delai} jours</span>
                      ) : (
                        <span className="text-slate-600 italic">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {o.estRevelee && o.cidDocument ? (
                        <a
                          href={IpfsService.getGatewayUrl(o.cidDocument)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                        >
                          <span>PDF IPFS</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-600 italic">Non publié</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-300">
                      {tender.etat === TenderPhase.RevelationVotes ||
                      tender.etat === TenderPhase.Cloture ? (
                        <span className="font-bold text-purple-400">{o.nombreVotes} voix</span>
                      ) : (
                        <span className="text-slate-600 italic">Scellé</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { MOCK_TENDERS } from '../../services/mock/mockData';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  formatRemainingTime,
  getActivePhaseDeadline,
} from '../../utils/formatters';
import {
  FileText,
  Search,
  Filter,
  ArrowRight,
  Clock,
  Send,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import type { TenderData } from '../../types';

export const TendersListPage: React.FC = () => {
  const { isDemoMode } = useWallet();
  const navigate = useNavigate();

  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPhase, setSelectedPhase] = useState<string>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadTenders = async () => {
    setIsLoading(true);
    try {
      if (isDemoMode) {
        setTenders(MOCK_TENDERS);
      } else {
        const loaded = await TenderService.getAllAppelsOffres();
        setTenders(loaded);
      }
    } catch (err) {
      console.error('Erreur chargement liste tenders:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTenders();
    if (isDemoMode) return;
    return TenderService.subscribeToUpdates(() => {
      void loadTenders();
    }, 12000);
  }, [isDemoMode]);

  const filteredTenders = tenders.filter((t) => {
    const matchesSearch =
      (t.title && t.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.reference && t.reference.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      String(t.id) === searchQuery;

    const matchesPhase =
      selectedPhase === 'all' || String(t.etat) === selectedPhase;

    return matchesSearch && matchesPhase;
  });

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Catalogue des Marchés Publics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Explorez l'ensemble des appels d'offres on-chain et suivez l'avancement des phases en temps réel.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={loadTenders}
          isLoading={isLoading}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Actualiser la liste
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Rechercher par mot-clé, référence (ex: AO-2026), titre..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-full pl-11 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={selectedPhase}
              onChange={(e) => setSelectedPhase(e.target.value)}
              className="w-full md:w-auto bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-full px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="all">Toutes les phases</option>
              <option value="0">Soumission ouverte (Commit)</option>
              <option value="1">Révélation des offres (Reveal)</option>
              <option value="2">Vote du jury (Commit)</option>
              <option value="5">Quorum non atteint (2e convocation)</option>
              <option value="3">Dépouillement des votes (Reveal)</option>
              <option value="4">Marchés clôturés</option>
              <option value="6">Non clôturés (Quorum final non atteint)</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Tenders Grid */}
      {filteredTenders.length === 0 ? (
        <Card className="text-center py-16">
          <FileText className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Aucun appel d'offres ne correspond à vos critères</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Essayez de modifier votre recherche ou sélectionnez « Toutes les phases ».
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredTenders.map((tender) => (
            <Card
              key={tender.id}
              hoverable
              className="flex flex-col justify-between group"
              onClick={() => navigate(`/tenders/${tender.id}`)}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-xs font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/12 px-3 py-0.5 rounded-full border border-teal-200 dark:border-teal-500/30">
                    Marché #{tender.id}
                  </span>
                  <Badge phase={tender.etat} />
                </div>

                {tender.reference && (
                  <p className="text-[11px] font-mono font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Réf : {tender.reference}
                  </p>
                )}

                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors mb-2 line-clamp-2">
                  {tender.title || `Appel d'offres #${tender.id}`}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 mb-4 leading-relaxed">
                  {tender.description || 'Consultez le cahier des charges officiel pour prendre connaissance du descriptif technique complet.'}
                </p>

                <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0E161F] border border-slate-200/70 dark:border-slate-800 text-xs mb-4">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      Échéance :
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">
                      {getActivePhaseDeadline(tender) > 0
                        ? formatRemainingTime(getActivePhaseDeadline(tender))
                        : tender.etat === 4
                        ? 'Clôturé'
                        : 'Sans quorum'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Send className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      Offres reçues :
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">{tender.nombreOffres}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                <span className="text-xs text-teal-700 dark:text-teal-300 font-bold group-hover:translate-x-1 transition-transform inline-flex items-center gap-1.5">
                  Consulter le dossier
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>

                {tender.estCloture && (
                  <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Attribué
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

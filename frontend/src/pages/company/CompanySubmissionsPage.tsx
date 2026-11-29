import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { IpfsService } from '../../services/ipfs/ipfsService';
import { BlockchainProvider } from '../../services/blockchain/provider';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../../config/contracts';
import { computeDocumentHash, computeOfferCommitment } from '../../utils/crypto';
import { readJsonFile, formatDateTime, formatRemainingTime, formatEth } from '../../utils/formatters';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { TransactionStatusModal, type TxState } from '../../components/ui/TransactionStatusModal';
import { useToast } from '../../contexts/ToastContext';
import {
  Send,
  Eye,
  KeyRound,
  FileCheck2,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Lock,
  UploadCloud,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { TenderData, SavedOfferCommitment, OfferData } from '../../types';
import { MOCK_TENDERS, MOCK_OFFERS } from '../../services/mock/mockData';

interface CompanySubmissionRow {
  tender: TenderData;
  offer: OfferData | null;
}

export const CompanySubmissionsPage: React.FC = () => {
  const { account, chainId, isDemoMode } = useWallet();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  const [rows, setRows] = useState<CompanySubmissionRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Reveal Modal State
  const [selectedRow, setSelectedRow] = useState<CompanySubmissionRow | null>(null);
  const [isRevealModalOpen, setIsRevealModalOpen] = useState<boolean>(false);
  const [manualMontantEth, setManualMontantEth] = useState<string>('');
  const [manualDelai, setManualDelai] = useState<string>('');
  const [manualSalt, setManualSalt] = useState<string>('');
  const [revealPdfFile, setRevealPdfFile] = useState<File | null>(null);
  const [isUploadingRevealPdf, setIsUploadingRevealPdf] = useState<boolean>(false);

  // Transaction Status
  const [txState, setTxState] = useState<TxState>('idle');
  const [txHash, setTxHash] = useState<string>('');
  const [txError, setTxError] = useState<string>('');
  const [isTxModalOpen, setIsTxModalOpen] = useState<boolean>(false);

  const loadSubmissions = async () => {
    setIsLoading(true);
    try {
      if (isDemoMode) {
        const demoRows: CompanySubmissionRow[] = MOCK_TENDERS.slice(0, 3).map((t) => {
          const off = (MOCK_OFFERS[t.id] || []).find(
            (o) => o.entreprise.toLowerCase() === (account || '').toLowerCase()
          ) || (MOCK_OFFERS[t.id] || [])[0] || null;
          // Pour tester la révélation sur le marché #2 en mode démo, simulons une offre non encore révélée si id === 2
          const adjustedOffer =
            t.id === 2 && off ? { ...off, estRevelee: false } : off;
          return { tender: t, offer: adjustedOffer };
        });
        setRows(demoRows);
      } else {
        const loaded = await TenderService.getAllAppelsOffres();
        if (account) {
          const userRows: CompanySubmissionRow[] = [];
          for (const t of loaded) {
            const hasSub = await TenderService.hasCompanySubmitted(t.id, account);
            if (hasSub) {
              const myOffer = await TenderService.getCompanyOfferForTender(t.id, t.nombreOffres, account);
              userRows.push({ tender: t, offer: myOffer });
            }
          }
          setRows(userRows);
        } else {
          setRows([]);
        }
      }
    } catch (err) {
      console.error('Erreur chargement soumissions:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
    if (isDemoMode) return;
    return TenderService.subscribeToUpdates(() => {
      void loadSubmissions();
    }, 10000);
  }, [account, isDemoMode]);

  const handleOpenReveal = (row: CompanySubmissionRow) => {
    setSelectedRow(row);
    setRevealPdfFile(null);

    if (account) {
      const storageKey = `tender_commitment_${row.tender.id}_${account.toLowerCase()}`;
      const savedStr = localStorage.getItem(storageKey);
      if (savedStr) {
        try {
          const parsed: SavedOfferCommitment = JSON.parse(savedStr);
          setManualMontantEth(ethers.formatEther(parsed.montant));
          setManualDelai(String(parsed.delai));
          setManualSalt(parsed.salt);
          info('Sauvegarde locale détectée', 'Vos paramètres financiers et votre salt ont été préremplis.');
        } catch {
          setManualMontantEth('');
          setManualDelai('');
          setManualSalt('');
        }
      } else {
        setManualMontantEth('');
        setManualDelai('');
        setManualSalt('');
      }
    }

    setIsRevealModalOpen(true);
  };

  const handleBackupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await readJsonFile<SavedOfferCommitment>(file);
      if (!data.salt || !data.montant || !data.delai) {
        error('Fichier invalide', "Le fichier JSON ne contient pas les champs d'engagement requis (montant, delai, salt).");
        return;
      }
      setManualMontantEth(ethers.formatEther(data.montant));
      setManualDelai(String(data.delai));
      setManualSalt(data.salt);
      success('Fichier de sauvegarde chargé', 'Données cryptographiques restaurées avec succès.');
    } catch (err: any) {
      error('Erreur de lecture', err.message);
    }
  };

  const handleRevealPdfChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const valid = IpfsService.validatePdf(file);
    if (!valid.valid) {
      error('PDF invalide', valid.error || 'Format PDF requis.');
      return;
    }

    // Vérifier immédiatement que le hash Keccak256 correspond à hashDocument enregistré au Commit !
    if (!isDemoMode && selectedRow?.offer) {
      const buf = await file.arrayBuffer();
      const computedHash = computeDocumentHash(buf);
      if (computedHash.toLowerCase() !== selectedRow.offer.hashDocument.toLowerCase()) {
        error(
          'Document PDF non conforme !',
          "L'empreinte Keccak256 de ce PDF ne correspond pas au fichier scellé lors de la soumission. Sélectionnez exactement le même fichier PDF."
        );
        setRevealPdfFile(null);
        return;
      }
    }

    setRevealPdfFile(file);
    success('Dossier PDF vérifié', "L'empreinte binaire correspond à l'engagement initial.");
  };

  const handleExecuteReveal = async () => {
    if (!selectedRow || !account) return;
    const { tender, offer } = selectedRow;

    if (!manualMontantEth || !manualDelai || !manualSalt) {
      error('Champs manquants', 'Veuillez renseigner le montant, le délai et le salt secret.');
      return;
    }
    if (!revealPdfFile) {
      error(
        'Dossier PDF requis pour publication IPFS',
        'Veuillez joindre votre dossier technique PDF afin de le publier sur Pinata IPFS (/api/ipfs/upload) pour les membres du jury.'
      );
      return;
    }

    if (isDemoMode) {
      setIsRevealModalOpen(false);
      setRows((prev) =>
        prev.map((r) =>
          r.tender.id === tender.id && r.offer
            ? {
                ...r,
                offer: {
                  ...r.offer,
                  estRevelee: true,
                  montant: ethers.parseEther(manualMontantEth),
                  delai: Number(manualDelai),
                },
              }
            : r
        )
      );
      setTxState('success');
      setIsTxModalOpen(true);
      success('Offre révélée avec succès', 'PDF publié et vérification du hash validée en mode démo.');
      return;
    }

    if (!offer) {
      error('Offre introuvable', "Impossible de retrouver l'identifiant de votre offre sur ce marché.");
      return;
    }

    try {
      const montantWei = ethers.parseEther(manualMontantEth);
      const delaiNum = Number(manualDelai);

      // 1. Pré-vérification locale du Commitment AVANT d'uploader ou d'envoyer une transaction payante !
      const recomputedCommitment = computeOfferCommitment(
        CONTRACTS_CONFIG.tenderManager.address,
        chainId || SEPOLIA_CHAIN_ID,
        tender.id,
        account,
        montantWei,
        delaiNum,
        offer.hashDocument,
        manualSalt
      );

      if (recomputedCommitment.toLowerCase() !== offer.commitment.toLowerCase()) {
        error(
          'Non-concordance du Commitment (Commitment mismatch)',
          "Le montant, le délai ou le salt saisis ne reproduisent pas le hash d'engagement enregistré sur la blockchain. Vérifiez votre fichier JSON de sauvegarde."
        );
        return;
      }

      // 2. Upload réel du PDF de l'offre sur Pinata IPFS via POST /api/ipfs/upload
      setIsUploadingRevealPdf(true);
      try {
        const uploadRes = await IpfsService.uploadPdf(revealPdfFile);
        if (uploadRes.cid !== offer.cidDocument) {
          error(
            'CID IPFS discordant',
            `Le CID retourné (${uploadRes.cid}) diffère du CID scellé (${offer.cidDocument}). Assurez-vous d'utiliser le fichier PDF exact.`
          );
          setIsUploadingRevealPdf(false);
          return;
        }
        success('Dossier PDF publié sur Pinata', `Accessible aux jurés via CID ${uploadRes.cid.substring(0, 10)}...`);
      } catch (ipfsErr: any) {
        setIsUploadingRevealPdf(false);
        error(
          "Échec de l'upload du PDF sur Pinata",
          "Vérifiez que le backend Express est démarré sur http://localhost:4000 avant de révéler l'offre."
        );
        return;
      }
      setIsUploadingRevealPdf(false);

      // 3. Révélation on-chain sur TenderManager.sol
      setIsRevealModalOpen(false);
      setTxError('');
      setTxHash('');
      setTxState('waiting_signature');
      setIsTxModalOpen(true);

      const receipt = await TenderService.revelerOffre(
        tender.id,
        offer.id,
        montantWei,
        delaiNum,
        manualSalt
      );

      setTxHash(receipt.hash);
      setTxState('success');
      success('Offre révélée et validée on-chain !', 'Le smart contract a authentifié votre offre pour le jury.');
      await loadSubmissions();
    } catch (err: any) {
      console.error('Erreur révélation offre:', err);
      setIsUploadingRevealPdf(false);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const nowSec = Math.floor(Date.now() / 1000);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Mes Soumissions d'Offres</h1>
          <p className="text-sm text-slate-400 mt-1">
            Suivez l'état réel on-chain de vos engagements scellés et procédez à leur révélation (Pinata + Smart Contract).
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadSubmissions} isLoading={isLoading} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
          Actualiser
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Historique de mes Engagements"
          subtitle={`${rows.length} marché(s) avec offre enregistrée`}
        />

        {rows.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <Send className="w-10 h-10 mx-auto text-slate-600 mb-3" />
            <p className="text-sm">Vous n'avez soumis aucune offre scellée pour le moment.</p>
            <Button
              variant="primary"
              size="sm"
              className="mt-4"
              onClick={() => navigate('/tenders')}
            >
              Consulter les marchés ouverts
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-950/60 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">Marché / Offre</th>
                  <th className="py-3 px-4 font-semibold">Phase du Marché</th>
                  <th className="py-3 px-4 font-semibold">Échéance</th>
                  <th className="py-3 px-4 font-semibold">Statut Réel de mon Offre</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {rows.map((row) => {
                  const { tender: t, offer } = row;
                  const isRevealed = Boolean(offer?.estRevelee);
                  const canRevealNow =
                    t.etat === 1 && !isRevealed && (isDemoMode || nowSec < t.dateFinRevelationOffres);

                  return (
                    <tr key={t.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="py-4 px-4 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-blue-400 bg-blue-950 px-2 py-0.5 rounded border border-blue-900/50">
                            AO #{t.id}
                          </span>
                          <div>
                            <span className="block truncate max-w-xs">{t.title || `Appel d'offres n°${t.id}`}</span>
                            {offer && (
                              <span className="block text-[11px] font-mono text-slate-500">
                                Offre #{offer.id} {isRevealed ? `• ${formatEth(offer.montant)} (${offer.delai}j)` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <Badge phase={t.etat} />
                      </td>

                      <td className="py-4 px-4 text-xs text-slate-400">
                        {t.etat === 0 && formatDateTime(t.dateFinSoumission)}
                        {t.etat === 1 && (
                          <div>
                            <span className="text-amber-400 font-semibold">{formatDateTime(t.dateFinRevelationOffres)}</span>
                            <div className="text-[11px] text-amber-300">{formatRemainingTime(t.dateFinRevelationOffres)}</div>
                          </div>
                        )}
                        {t.etat >= 2 && 'Révélation clôturée'}
                      </td>

                      <td className="py-4 px-4">
                        {isRevealed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Révélée & Vérifiée on-chain ✓
                          </span>
                        ) : t.etat === 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-blue-400">
                            <Lock className="w-3.5 h-3.5" />
                            Scellée (En attente phase révélation)
                          </span>
                        ) : canRevealNow ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-semibold animate-pulse">
                            <KeyRound className="w-3.5 h-3.5" />
                            À révéler maintenant !
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-rose-400">
                            <XCircle className="w-3.5 h-3.5" />
                            Non révélée dans les délais
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right space-x-2">
                        {canRevealNow && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleOpenReveal(row)}
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                            className="bg-amber-600 hover:bg-amber-500 shadow-amber-600/20"
                          >
                            Révéler mon offre
                          </Button>
                        )}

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

      {/* Reveal Modal */}
      <Modal
        isOpen={isRevealModalOpen}
        onClose={() => setIsRevealModalOpen(false)}
        title="Révéler mon Offre (Upload Pinata + Vérification On-Chain)"
        subtitle={`Marché #${selectedRow?.tender.id} • Offre #${selectedRow?.offer?.id ?? '?'}`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
            <strong>Double vérification automatique avant signature :</strong><br />
            1. Publication de votre PDF technique sur Pinata (<code className="font-mono bg-slate-900 px-1 rounded">/api/ipfs/upload</code>) et contrôle du CID (<code className="font-mono">{selectedRow?.offer?.cidDocument.substring(0, 14)}...</code>).<br />
            2. Vérification locale du hash <code className="font-mono bg-slate-900 px-1 rounded">keccak256</code> avant ouverture de MetaMask.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Import JSON Backup */}
            <div className="border border-dashed border-slate-800 hover:border-slate-700 rounded-xl p-3.5 text-center bg-slate-950/50">
              <input
                type="file"
                id="reveal-backup-input"
                accept=".json,application/json"
                onChange={handleBackupUpload}
                className="hidden"
              />
              <label htmlFor="reveal-backup-input" className="cursor-pointer block">
                <Upload className="w-5 h-5 text-blue-400 mx-auto mb-1" />
                <p className="text-xs font-semibold text-white">1. Sauvegarde JSON</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Charger montant, délai & salt</p>
              </label>
            </div>

            {/* Technical PDF for Pinata Upload */}
            <div className="border border-dashed border-slate-800 hover:border-slate-700 rounded-xl p-3.5 text-center bg-slate-950/50">
              <input
                type="file"
                id="reveal-pdf-input"
                accept="application/pdf"
                onChange={handleRevealPdfChange}
                className="hidden"
              />
              <label htmlFor="reveal-pdf-input" className="cursor-pointer block">
                <UploadCloud className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
                <p className="text-xs font-semibold text-white truncate">
                  {revealPdfFile ? revealPdfFile.name : '2. Dossier PDF original *'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Publié sur Pinata à la révélation</p>
              </label>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Montant exact (ETH) *
                </label>
                <input
                  type="number"
                  step="any"
                  value={manualMontantEth}
                  onChange={(e) => setManualMontantEth(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Délai exact (jours) *
                </label>
                <input
                  type="number"
                  value={manualDelai}
                  onChange={(e) => setManualDelai(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Sel Secret (Salt - bytes32 hex) *
              </label>
              <input
                type="text"
                placeholder="0x..."
                value={manualSalt}
                onChange={(e) => setManualSalt(e.target.value.trim())}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono focus:outline-none focus:border-amber-500"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setIsRevealModalOpen(false)} disabled={isUploadingRevealPdf}>
              Annuler
            </Button>
            <Button
              variant="primary"
              onClick={handleExecuteReveal}
              isLoading={isUploadingRevealPdf}
              leftIcon={<KeyRound className="w-4 h-4" />}
              className="bg-amber-600 hover:bg-amber-500 shadow-amber-600/20"
            >
              {isUploadingRevealPdf ? 'Upload Pinata IPFS...' : 'Publier PDF & Révéler on-chain'}
            </Button>
          </div>
        </div>
      </Modal>

      <TransactionStatusModal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        state={txState}
        txHash={txHash}
        errorMessage={txError}
        title="Révélation de l'Offre"
      />
    </div>
  );
};

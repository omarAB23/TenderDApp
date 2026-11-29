import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { ethers } from 'ethers';
import { useWallet } from '../../contexts/WalletContext';
import { TenderService } from '../../services/blockchain/tenderService';
import { IpfsService } from '../../services/ipfs/ipfsService';
import { BlockchainProvider } from '../../services/blockchain/provider';
import { CONTRACTS_CONFIG, SEPOLIA_CHAIN_ID } from '../../config/contracts';
import {
  generateSalt,
  computeDocumentHash,
  computeOfferCommitment,
} from '../../utils/crypto';
import { downloadJsonFile, formatRemainingTime } from '../../utils/formatters';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { TransactionStatusModal, type TxState } from '../../components/ui/TransactionStatusModal';
import { useToast } from '../../contexts/ToastContext';
import {
  Lock,
  UploadCloud,
  FileCheck,
  ShieldCheck,
  Download,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowLeft,
  Coins,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { TenderData, SavedOfferCommitment } from '../../types';
import { MOCK_TENDERS } from '../../services/mock/mockData';

const offerSchema = z.object({
  montantEth: z.coerce.number().positive('Le montant doit être supérieur à 0.'),
  delaiJours: z.coerce.number().int().positive('Le délai doit être un nombre entier de jours positif.'),
});

type OfferFormData = z.infer<typeof offerSchema>;

export const SubmitOfferPage: React.FC = () => {
  const { tenderId } = useParams<{ tenderId: string }>();
  const id = Number(tenderId);

  const { account, chainId, isSepolia, isDemoMode } = useWallet();
  const { success, error, warning, info } = useToast();
  const navigate = useNavigate();

  const [tender, setTender] = useState<TenderData | null>(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState<boolean>(false);
  const [isLoadingTender, setIsLoadingTender] = useState(true);

  // Fichier technique PDF
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>('');
  const [isComputingCid, setIsComputingCid] = useState<boolean>(false);
  const [computedCid, setComputedCid] = useState<string>('');
  const [docHash, setDocHash] = useState<string>('');

  // Données de scellement
  const [generatedSalt, setGeneratedSalt] = useState<string>('');
  const [showSalt, setShowSalt] = useState<boolean>(false);
  const [calculatedCommitment, setCalculatedCommitment] = useState<string>('');
  const [hasDownloadedBackup, setHasDownloadedBackup] = useState<boolean>(false);

  // Transaction
  const [txState, setTxState] = useState<TxState>('idle');
  const [txHash, setTxHash] = useState<string>('');
  const [txError, setTxError] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OfferFormData>({
    resolver: zodResolver(offerSchema) as any,
    defaultValues: {
      montantEth: 10,
      delaiJours: 30,
    },
  });

  const watchMontant = watch('montantEth');
  const watchDelai = watch('delaiJours');

  useEffect(() => {
    const load = async () => {
      setIsLoadingTender(true);
      try {
        if (isDemoMode) {
          const found = MOCK_TENDERS.find((t) => t.id === id);
          setTender(found || null);
          setAlreadySubmitted(false);
        } else {
          const loaded = await TenderService.getAppelOffre(id);
          setTender(loaded);
          if (account) {
            const sub = await TenderService.hasCompanySubmitted(id, account);
            setAlreadySubmitted(sub);
          }
        }
      } catch (err) {
        console.error('Erreur chargement tender:', err);
      } finally {
        setIsLoadingTender(false);
      }
    };
    if (id) load();
  }, [id, account, isDemoMode]);

  useEffect(() => {
    setGeneratedSalt(generateSalt());
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = IpfsService.validatePdf(file);
    if (!validation.valid) {
      setFileError(validation.error || 'Fichier PDF invalide.');
      setPdfFile(null);
      setDocHash('');
      setComputedCid('');
      return;
    }

    setFileError('');
    setPdfFile(file);
    setDocHash('');
    setComputedCid('');
    setHasDownloadedBackup(false);
    setIsComputingCid(true);

    try {
      // 1. Calcul du Hash Keccak256 du contenu binaire exact du PDF
      const arrayBuffer = await file.arrayBuffer();
      const hash = computeDocumentHash(arrayBuffer);

      // 2. Calcul du CID IPFS hors ligne via POST /api/ipfs/hash-only (SANS upload sur Pinata !)
      let offlineCid = '';
      if (isDemoMode) {
        offlineCid = `QmDemoOfflineCid${hash.substring(2, 34)}`;
      } else {
        offlineCid = await IpfsService.computeOfflineCid(file);
      }

      setDocHash(hash);
      setComputedCid(offlineCid);
      info('Empreinte calculée hors ligne', 'Aucun fichier envoyé sur IPFS public : la confidentialité de votre offre est totale.');
    } catch (err: any) {
      console.error('Erreur calcul CID hors ligne:', err);
      setPdfFile(null);
      setDocHash('');
      setComputedCid('');
      setFileError(
        `Impossible de calculer le CID hors ligne via le backend (${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'}/api/ipfs/hash-only). Vérifiez que le backend Express est démarré.`
      );
    } finally {
      setIsComputingCid(false);
    }
  };

  // Recalcul du commitment en direct (réinitialise le témoin de sauvegarde si les valeurs changent)
  useEffect(() => {
    setHasDownloadedBackup(false);

    if (!account || !docHash || !computedCid || !generatedSalt || !watchMontant || !watchDelai) {
      setCalculatedCommitment('');
      return;
    }

    try {
      const contractAddr = isDemoMode
        ? CONTRACTS_CONFIG.tenderManager.address || '0x1111111111111111111111111111111111111111'
        : CONTRACTS_CONFIG.tenderManager.address;

      if (!contractAddr || !ethers.isAddress(contractAddr)) {
        setCalculatedCommitment('');
        return;
      }

      const targetChainId = isDemoMode ? SEPOLIA_CHAIN_ID : (chainId || SEPOLIA_CHAIN_ID);
      const montantWei = ethers.parseEther(String(watchMontant));

      const commitment = computeOfferCommitment(
        contractAddr,
        targetChainId,
        id,
        account,
        montantWei,
        Number(watchDelai),
        docHash,
        generatedSalt
      );
      setCalculatedCommitment(commitment);
    } catch (err) {
      console.warn('Erreur calcul commitment:', err);
      setCalculatedCommitment('');
    }
  }, [account, chainId, isDemoMode, id, docHash, computedCid, generatedSalt, watchMontant, watchDelai]);

  const buildBackupObject = (): SavedOfferCommitment | null => {
    if (!account || !generatedSalt || !calculatedCommitment || !docHash || !computedCid) return null;
    const montantWei = ethers.parseEther(String(watchMontant)).toString();
    return {
      tenderId: id,
      companyAddress: account,
      montant: montantWei,
      delai: Number(watchDelai),
      hashDocument: docHash,
      cidDocument: computedCid,
      salt: generatedSalt,
      commitment: calculatedCommitment,
      createdAt: Date.now(),
    };
  };

  const handleDownloadBackup = () => {
    const backupData = buildBackupObject();
    if (!backupData || !account) return;

    try {
      localStorage.setItem(`tender_commitment_${id}_${account.toLowerCase()}`, JSON.stringify(backupData));
    } catch {}

    downloadJsonFile(`sauvegarde_offre_ao_${id}_${account.substring(0, 6)}.json`, backupData);
    setHasDownloadedBackup(true);
    success('Sauvegarde téléchargée !', 'Conservez ce fichier JSON ainsi que votre PDF exact pour la phase de révélation.');
  };

  const onSubmit = async (data: OfferFormData) => {
    if (!pdfFile || !docHash || !computedCid) {
      setFileError("L'offre technique PDF et le calcul du CID hors ligne sont requis.");
      return;
    }
    if (!account) {
      error('Wallet non connecté', 'Veuillez connecter votre portefeuille MetaMask.');
      return;
    }
    if (!isDemoMode && !isSepolia) {
      error('Réseau invalide', 'Veuillez basculer sur Ethereum Sepolia avant de soumettre votre engagement.');
      return;
    }
    if (!isDemoMode && !TenderService.isConfigured()) {
      error('Contrat non configuré', "L'adresse VITE_TENDER_MANAGER_ADDRESS est manquante.");
      return;
    }
    if (!hasDownloadedBackup) {
      error(
        'Téléchargement de la sauvegarde obligatoire',
        'Téléchargez d’abord le fichier JSON de sauvegarde contenant votre salt secret : sans lui, vous ne pourrez jamais révéler votre offre !'
      );
      return;
    }

    try {
      const montantWei = ethers.parseEther(String(data.montantEth));
      const contractAddr = isDemoMode
        ? CONTRACTS_CONFIG.tenderManager.address || '0x1111111111111111111111111111111111111111'
        : CONTRACTS_CONFIG.tenderManager.address;

      const targetChainId = isDemoMode ? SEPOLIA_CHAIN_ID : (chainId || SEPOLIA_CHAIN_ID);

      const finalCommitment = computeOfferCommitment(
        contractAddr,
        targetChainId,
        id,
        account,
        montantWei,
        data.delaiJours,
        docHash,
        generatedSalt
      );

      const backupData: SavedOfferCommitment = {
        tenderId: id,
        companyAddress: account,
        montant: montantWei.toString(),
        delai: Number(data.delaiJours),
        hashDocument: docHash,
        cidDocument: computedCid,
        salt: generatedSalt,
        commitment: finalCommitment,
        createdAt: Date.now(),
      };
      localStorage.setItem(`tender_commitment_${id}_${account.toLowerCase()}`, JSON.stringify(backupData));

      if (isDemoMode) {
        setTxState('success');
        setIsModalOpen(true);
        success('Offre scellée avec succès', 'Votre engagement cryptographique a été enregistré en mode démo.');
        return;
      }

      setTxError('');
      setTxHash('');
      setTxState('waiting_signature');
      setIsModalOpen(true);

      const receipt = await TenderService.soumettreOffre(
        id,
        finalCommitment,
        docHash,
        computedCid
      );

      setTxHash(receipt.hash);
      setTxState('success');
      success('Offre scellée sur Sepolia !', 'Seul le commitment keccak256 a été enregistré. Le PDF devra être uploadé lors de la révélation.');
    } catch (err: any) {
      console.error('Erreur soumission offre:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  if (isLoadingTender) {
    return (
      <div className="py-20 text-center text-slate-400">
        <Clock className="w-8 h-8 animate-spin mx-auto text-blue-500 mb-2" />
        <p>Chargement des détails de l'appel d'offres...</p>
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="py-12 text-center text-slate-400">
        <AlertTriangle className="w-10 h-10 mx-auto text-amber-400 mb-3" />
        <h3 className="text-lg font-semibold text-white">Appel d'offres introuvable</h3>
        <Button variant="secondary" className="mt-4" onClick={() => navigate('/company')}>
          Retour à l'espace entreprise
        </Button>
      </div>
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const isDeadlinePassed = !isDemoMode && nowSec >= tender.dateFinSoumission;
  const isSubmissionClosed = tender.etat !== 0 || isDeadlinePassed;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <button
          onClick={() => navigate('/company')}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à l'espace entreprise</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Soumission Scellée d'Offre (Commit)
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Marché #{tender.id} • {tender.title || `Appel d'offres n°${tender.id}`} • Temps restant : {formatRemainingTime(tender.dateFinSoumission)}
            </p>
          </div>
          <Badge phase={tender.etat} />
        </div>
      </div>

      {alreadySubmitted && (
        <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between gap-4 text-xs text-emerald-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Votre entreprise a déjà soumis une offre scellée pour cet appel d'offres (1 offre max par entreprise).</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/company/submissions')}>
            Mes soumissions
          </Button>
        </div>
      )}

      {isSubmissionClosed && !alreadySubmitted && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/30 flex items-center justify-between gap-4 text-xs text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>La période de soumission est clôturée pour cet appel d'offres.</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate(`/tenders/${tender.id}`)}>
            Voir le marché
          </Button>
        </div>
      )}

      {/* Protocol Reminder Box */}
      <div className="p-4 rounded-2xl bg-blue-950/40 border border-blue-500/30 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed space-y-1">
          <p className="font-semibold text-blue-300">Respect strict de la confidentialité Commit-Reveal :</p>
          <p>
            1) Le CID de votre PDF est calculé <strong>hors ligne</strong> (<code className="font-mono text-blue-300">/api/ipfs/hash-only</code>) : le document n'est <strong>pas publié sur Pinata</strong> durant la soumission.<br />
            2) Votre montant et votre délai restent secrets : seul <code className="font-mono text-blue-300">keccak256(abi.encode(contract, chainId, tenderId, sender, montant, delai, hashDoc, salt))</code> est inscrit on-chain.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader
            title="1. Proposition Financière & Calendrier"
            subtitle="Ces valeurs restent exclusivement locales jusqu'à l'ouverture de la phase de révélation."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Montant total de l'offre (en ETH) *
              </label>
              <div className="relative">
                <Coins className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  placeholder="Ex: 12.5"
                  disabled={alreadySubmitted || isSubmissionClosed}
                  {...register('montantEth')}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-12 py-2.5 text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
                <span className="text-xs font-bold text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2">
                  ETH
                </span>
              </div>
              {errors.montantEth && <p className="text-xs text-rose-400 mt-1">{errors.montantEth.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Délai d'exécution (en jours) *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="1"
                  min="1"
                  placeholder="Ex: 45"
                  disabled={alreadySubmitted || isSubmissionClosed}
                  {...register('delaiJours')}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-14 py-2.5 text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
                <span className="text-xs text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2">
                  jours
                </span>
              </div>
              {errors.delaiJours && <p className="text-xs text-rose-400 mt-1">{errors.delaiJours.message}</p>}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="2. Dossier Technique PDF (Empreinte & CID hors ligne)"
            subtitle="Conservez ce fichier PDF intact sans le modifier : il sera uploadé sur Pinata lors de la Révélation."
          />

          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-2xl p-6 text-center transition-colors bg-slate-950/40">
              <input
                type="file"
                id="technical-doc-upload"
                accept="application/pdf"
                disabled={alreadySubmitted || isSubmissionClosed}
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="technical-doc-upload" className="cursor-pointer block">
                <UploadCloud className="w-10 h-10 text-blue-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-white">
                  {pdfFile ? pdfFile.name : 'Sélectionner le dossier technique PDF'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Format PDF uniquement (max 10 Mo) • Calcul CID hors ligne via ipfs-only-hash
                </p>
              </label>
            </div>

            {fileError && <p className="text-xs text-rose-400">{fileError}</p>}

            {isComputingCid && (
              <div className="flex items-center gap-2 text-xs text-blue-400">
                <Clock className="w-3.5 h-3.5 animate-spin" />
                <span>Calcul de l'empreinte Keccak256 et du CID IPFS hors ligne...</span>
              </div>
            )}

            {pdfFile && docHash && computedCid && (
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-emerald-400" />
                    {pdfFile.name}
                  </span>
                  <span className="text-slate-500">{(pdfFile.size / 1024).toFixed(0)} Ko</span>
                </div>
                <div className="font-mono text-slate-400 break-all">
                  <span className="text-slate-500">Hash Document (bytes32) : </span>
                  {docHash}
                </div>
                <div className="font-mono text-slate-400 break-all">
                  <span className="text-slate-500">CID Pré-calculé (non publié) : </span>
                  {computedCid}
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card className="border-blue-900/40 bg-gradient-to-b from-slate-900 to-slate-950">
          <CardHeader
            title="3. Engagement Cryptographique & Fichier de Révélation"
            subtitle="Obligatoire avant signature : téléchargez votre fichier de sauvegarde JSON."
          />

          <div className="space-y-4">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Secret aléatoire (Salt 256 bits) :</span>
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 font-semibold truncate max-w-xs">
                    {showSalt ? generatedSalt : '••••••••••••••••••••••••••••••••••••••••••••••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSalt((v) => !v)}
                    className="text-slate-400 hover:text-white p-1"
                    title={showSalt ? 'Masquer le salt' : 'Afficher le salt'}
                  >
                    {showSalt ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Hash d'Engagement (Commitment) :</span>
                <span className="text-blue-400 font-semibold truncate max-w-xs">
                  {calculatedCommitment || 'Sélectionnez le PDF pour calculer...'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-blue-950/20 border border-blue-900/30">
              <div className="text-xs text-slate-300">
                <p className="font-semibold text-white">Étape requise : Télécharger la sauvegarde JSON</p>
                <p className="text-slate-400 mt-0.5">
                  Contient votre <code className="font-mono">salt</code>, le montant en Wei, le délai et l'empreinte du PDF pour révéler votre offre.
                </p>
              </div>

              <Button
                type="button"
                variant={hasDownloadedBackup ? 'outline' : 'primary'}
                size="sm"
                onClick={handleDownloadBackup}
                disabled={!calculatedCommitment || alreadySubmitted || isSubmissionClosed}
                leftIcon={hasDownloadedBackup ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4" />}
              >
                {hasDownloadedBackup ? 'Sauvegarde téléchargée ✓' : '1. Télécharger la sauvegarde JSON'}
              </Button>
            </div>
          </div>
        </Card>

        <div className="flex items-center justify-end gap-4 pt-2">
          <Button variant="secondary" type="button" onClick={() => navigate('/company')}>
            Annuler
          </Button>

          <Button
            variant="primary"
            type="submit"
            size="lg"
            isLoading={isSubmitting}
            disabled={!calculatedCommitment || !hasDownloadedBackup || alreadySubmitted || isSubmissionClosed}
            leftIcon={<Lock className="w-4 h-4" />}
          >
            2. Signer & Soumettre l'Engagement Scellé
          </Button>
        </div>
      </form>

      <TransactionStatusModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        state={txState}
        txHash={txHash}
        errorMessage={txError}
        title="Soumission de l'Offre Scellée"
        onSuccessAction={() => navigate('/company/submissions')}
        successActionLabel="Consulter mes soumissions"
      />
    </div>
  );
};

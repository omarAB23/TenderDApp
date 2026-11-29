import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useWallet } from '../../contexts/WalletContext';
import { IpfsService } from '../../services/ipfs/ipfsService';
import { TenderService } from '../../services/blockchain/tenderService';
import { RegistryService } from '../../services/blockchain/registryService';
import { BlockchainProvider } from '../../services/blockchain/provider';
import { TenderMetadataStore } from '../../utils/tenderMetadataStore';
import { formatDateTime } from '../../utils/formatters';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TransactionStatusModal, type TxState } from '../../components/ui/TransactionStatusModal';
import { useToast } from '../../contexts/ToastContext';
import {
  FilePlus2,
  UploadCloud,
  FileCheck,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  Calendar,
} from 'lucide-react';

const tenderSchema = z.object({
  title: z.string().min(5, 'Le titre doit comporter au moins 5 caractères.'),
  reference: z.string().min(3, 'La référence doit comporter au moins 3 caractères (ex: AO-2026-001).'),
  description: z.string().min(10, 'La description doit comporter au moins 10 caractères.'),
  durationUnit: z.enum(['minutes', 'hours', 'days']),
  submissionDuration: z.coerce.number().positive('La durée de soumission doit être supérieure à 0.'),
  revealDuration: z.coerce.number().positive('La durée de révélation doit être supérieure à 0.'),
  voteCommitDuration: z.coerce.number().positive("La durée d'engagement des votes doit être supérieure à 0."),
  voteRevealDuration: z.coerce.number().positive('La durée de révélation des votes doit être supérieure à 0.'),
});

type TenderFormData = z.infer<typeof tenderSchema>;

const UNIT_MULTIPLIER: Record<'minutes' | 'hours' | 'days', number> = {
  minutes: 60,
  hours: 3600,
  days: 86400,
};

export const CreateTenderPage: React.FC = () => {
  const { isDemoMode } = useWallet();
  const { success, error, warning } = useToast();
  const navigate = useNavigate();

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>('');
  const [isUploadingIpfs, setIsUploadingIpfs] = useState<boolean>(false);
  const [ipfsCid, setIpfsCid] = useState<string>('');
  const [ipfsGatewayUrl, setIpfsGatewayUrl] = useState<string>('');
  const [activeJuryCount, setActiveJuryCount] = useState<number | null>(null);

  const [txState, setTxState] = useState<TxState>('idle');
  const [txHash, setTxHash] = useState<string>('');
  const [txError, setTxError] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TenderFormData>({
    resolver: zodResolver(tenderSchema) as any,
    defaultValues: {
      title: '',
      reference: 'AO-2026-01',
      description: '',
      durationUnit: 'days',
      submissionDuration: 3,
      revealDuration: 2,
      voteCommitDuration: 2,
      voteRevealDuration: 2,
    },
  });

  const unit = watch('durationUnit') || 'days';
  const subDur = Number(watch('submissionDuration') || 0);
  const revDur = Number(watch('revealDuration') || 0);
  const vcDur = Number(watch('voteCommitDuration') || 0);
  const vrDur = Number(watch('voteRevealDuration') || 0);

  const mult = UNIT_MULTIPLIER[unit];
  const nowSec = Math.floor(Date.now() / 1000);
  const finSub = nowSec + Math.max(1, Math.round(subDur * mult));
  const finRev = finSub + Math.max(1, Math.round(revDur * mult));
  const finVc = finRev + Math.max(1, Math.round(vcDur * mult));
  const finVr = finVc + Math.max(1, Math.round(vrDur * mult));

  useEffect(() => {
    const checkJury = async () => {
      if (isDemoMode) {
        setActiveJuryCount(3);
        return;
      }
      const count = await RegistryService.getJuryMemberCount();
      setActiveJuryCount(count);
    };
    checkJury();
  }, [isDemoMode]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = IpfsService.validatePdf(file);
    if (!validation.valid) {
      setFileError(validation.error || 'Fichier PDF invalide.');
      setPdfFile(null);
    } else {
      setFileError('');
      setPdfFile(file);
      setIpfsCid('');
      setIpfsGatewayUrl('');
    }
  };

  const onSubmit = async (data: TenderFormData) => {
    if (!pdfFile && !ipfsCid) {
      setFileError('Le cahier des charges au format PDF est obligatoire.');
      return;
    }

    try {
      // 1. Pré-vérification du Jury actif dans Registry.sol avant tout upload IPFS !
      if (!isDemoMode) {
        const listCount = await RegistryService.getJuryMemberCount();
        if (listCount === 0) {
          error(
            'Aucun membre actif du jury dans Registry',
            "TenderManager exige au moins un membre actif dans Registry.sol pour créer le snapshot du jury. Ajoutez d'abord un juré dans « Gestion Jury »."
          );
          return;
        }
      }

      // 2. Upload réel du Cahier des Charges sur Pinata via Backend Express (/api/ipfs/upload)
      let finalCid = ipfsCid;
      if (!finalCid && pdfFile) {
        setIsUploadingIpfs(true);
        try {
          if (isDemoMode) {
            finalCid = 'QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx';
            setIpfsCid(finalCid);
            setIpfsGatewayUrl(IpfsService.getGatewayUrl(finalCid));
          } else {
            const ipfsResult = await IpfsService.uploadPdf(pdfFile);
            finalCid = ipfsResult.cid;
            setIpfsCid(finalCid);
            setIpfsGatewayUrl(ipfsResult.gatewayUrl || IpfsService.getGatewayUrl(finalCid));
            success('Cahier des charges publié sur IPFS', `CID Pinata : ${finalCid}`);
          }
        } catch (ipfsErr: any) {
          console.error('Erreur upload IPFS:', ipfsErr);
          const backendMsg = ipfsErr?.response?.data?.error || ipfsErr?.message || '';
          error(
            "Échec de l'upload IPFS",
            `Vérifiez que le backend Express tourne sur ${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'}. ${backendMsg}`
          );
          return;
        } finally {
          setIsUploadingIpfs(false);
        }
      }

      // Enregistrer les métadonnées descriptives indexées par CID
      TenderMetadataStore.saveByCid(finalCid, {
        title: data.title,
        reference: data.reference,
        description: data.description,
      });

      const multiplier = UNIT_MULTIPLIER[data.durationUnit];
      const secSubmission = Math.max(1, Math.round(data.submissionDuration * multiplier));
      const secReveal = Math.max(1, Math.round(data.revealDuration * multiplier));
      const secVoteCommit = Math.max(1, Math.round(data.voteCommitDuration * multiplier));
      const secVoteReveal = Math.max(1, Math.round(data.voteRevealDuration * multiplier));

      if (isDemoMode) {
        setTxState('success');
        setIsModalOpen(true);
        success("Appel d'offres publié", "L'appel d'offres a été créé en mode démonstration.");
        return;
      }

      // 3. Publication sur TenderManager.sol
      setTxError('');
      setTxHash('');
      setTxState('waiting_signature');
      setIsModalOpen(true);

      const receipt = await TenderService.creerAppelOffre(
        finalCid,
        secSubmission,
        secReveal,
        secVoteCommit,
        secVoteReveal
      );

      // Indexer précisément le titre sur (contrat + ID du marché créé) pour éviter toute collision si un même PDF est réutilisé
      const nextIdAfter = await TenderService.getProchainAppelOffreId();
      const createdTenderId = Math.max(1, nextIdAfter - 1);
      TenderMetadataStore.saveByTenderId(
        TenderService.getContractAddress(),
        createdTenderId,
        finalCid,
        {
          title: data.title,
          reference: data.reference,
          description: data.description,
        }
      );

      setTxHash(receipt.hash);
      setTxState('success');
      success("Appel d'offres publié sur Sepolia", 'Le smart contract a initialisé le marché et pris le snapshot du jury.');
    } catch (err: any) {
      console.error('Erreur création appel offres:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const unitLabel = unit === 'minutes' ? 'min' : unit === 'hours' ? 'h' : 'jours';

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Créer un Appel d'Offres</h1>
        <p className="text-sm text-slate-400 mt-1">
          Publiez le cahier des charges PDF sur IPFS (Pinata) et inscrivez les durées immuables des 4 phases sur <code className="font-mono text-slate-300">TenderManager.sol</code>.
        </p>
      </div>

      {activeJuryCount === 0 && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-xs text-rose-200">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Attention : Aucun membre actif du jury n'est enregistré dans Registry.sol !</p>
              <p className="text-rose-300/80 mt-0.5">
                La fonction <code className="font-mono">creerAppelOffre</code> échouera avec <code className="font-mono">"Empty jury"</code> tant qu'aucun juré actif ne figurera dans <code className="font-mono">Registry</code>.
              </p>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={() => navigate('/admin/jury')} className="shrink-0">
            Gérer le Jury
          </Button>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader
            title="1. Informations Générales"
            subtitle="Note : TenderManager.sol stocke uniquement le CID IPFS et les échéances on-chain ; le titre et la description sont indexés sur le CID."
          />

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Titre du marché *
                </label>
                <input
                  type="text"
                  placeholder="Ex: Rénovation de l'infrastructure réseau campus"
                  {...register('title')}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                />
                {errors.title && <p className="text-xs text-rose-400 mt-1">{errors.title.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Référence interne *
                </label>
                <input
                  type="text"
                  placeholder="AO-2026-001"
                  {...register('reference')}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-blue-500"
                />
                {errors.reference && <p className="text-xs text-rose-400 mt-1">{errors.reference.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Description synthétique & objectifs *
              </label>
              <textarea
                rows={3}
                placeholder="Décrivez les objectifs, le périmètre d'intervention et les exigences principales..."
                {...register('description')}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
              />
              {errors.description && <p className="text-xs text-rose-400 mt-1">{errors.description.message}</p>}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="2. Calendrier & Durée des 4 Phases (Commit-Reveal)"
            subtitle="Choisissez « Minutes » pour tester rapidement le cycle complet sur Sepolia, ou « Jours » pour un marché réel."
            action={
              <select
                {...register('durationUnit')}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-blue-400 focus:outline-none focus:border-blue-500"
              >
                <option value="minutes">Unité : Minutes (Test rapide)</option>
                <option value="hours">Unité : Heures</option>
                <option value="days">Unité : Jours</option>
              </select>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-950/60 p-4 rounded-xl border border-blue-900/30">
              <span className="text-[11px] font-semibold text-blue-400 uppercase tracking-wider block mb-1">
                1. Soumission (Commit)
              </span>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="number"
                  step="any"
                  min="0.5"
                  {...register('submissionDuration')}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-mono text-white text-right focus:outline-none focus:border-blue-500"
                />
                <span className="text-xs text-slate-400 font-medium">{unitLabel}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">Fin : {formatDateTime(finSub)}</p>
            </div>

            <div className="bg-slate-950/60 p-4 rounded-xl border border-amber-900/30">
              <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider block mb-1">
                2. Révélation Offres
              </span>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="number"
                  step="any"
                  min="0.5"
                  {...register('revealDuration')}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-mono text-white text-right focus:outline-none focus:border-amber-500"
                />
                <span className="text-xs text-slate-400 font-medium">{unitLabel}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">Fin : {formatDateTime(finRev)}</p>
            </div>

            <div className="bg-slate-950/60 p-4 rounded-xl border border-purple-900/30">
              <span className="text-[11px] font-semibold text-purple-400 uppercase tracking-wider block mb-1">
                3. Vote Jury (Commit)
              </span>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="number"
                  step="any"
                  min="0.5"
                  {...register('voteCommitDuration')}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-mono text-white text-right focus:outline-none focus:border-purple-500"
                />
                <span className="text-xs text-slate-400 font-medium">{unitLabel}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">Fin : {formatDateTime(finVc)}</p>
            </div>

            <div className="bg-slate-950/60 p-4 rounded-xl border border-emerald-900/30">
              <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider block mb-1">
                4. Révélation Votes
              </span>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="number"
                  step="any"
                  min="0.5"
                  {...register('voteRevealDuration')}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-mono text-white text-right focus:outline-none focus:border-emerald-500"
                />
                <span className="text-xs text-slate-400 font-medium">{unitLabel}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">Clôture : {formatDateTime(finVr)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="3. Cahier des Charges (PDF épinglé sur Pinata IPFS)"
            subtitle="Envoyé au backend Express POST /api/ipfs/upload (limite 10 Mo)."
          />

          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-2xl p-6 text-center transition-colors bg-slate-950/40">
              <input
                type="file"
                id="pdf-upload"
                accept="application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="pdf-upload" className="cursor-pointer block">
                <UploadCloud className="w-10 h-10 text-blue-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-white">
                  {pdfFile ? pdfFile.name : 'Sélectionner le cahier des charges PDF'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Format PDF uniquement • Taille maximale 10 Mo
                </p>
              </label>
            </div>

            {fileError && <p className="text-xs text-rose-400">{fileError}</p>}

            {pdfFile && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 bg-slate-950 border border-slate-800 rounded-xl">
                <div className="flex items-center gap-2.5">
                  <FileCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-medium text-slate-200 truncate max-w-sm">{pdfFile.name}</span>
                  <span className="text-[11px] text-slate-500">({(pdfFile.size / 1024 / 1024).toFixed(2)} Mo)</span>
                </div>
                {ipfsCid && (
                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      CID: {ipfsCid.substring(0, 12)}...
                    </span>
                    {ipfsGatewayUrl && (
                      <a
                        href={ipfsGatewayUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                      >
                        <span>Voir PDF</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        <div className="flex items-center justify-end gap-4 pt-2">
          <Button variant="secondary" type="button" onClick={() => navigate('/admin')}>
            Annuler
          </Button>

          <Button
            variant="primary"
            type="submit"
            size="lg"
            isLoading={isSubmitting || isUploadingIpfs}
            leftIcon={<FilePlus2 className="w-4 h-4" />}
          >
            {isUploadingIpfs ? 'Upload Pinata IPFS en cours...' : "Publier l'Appel d'Offres on-chain"}
          </Button>
        </div>
      </form>

      <TransactionStatusModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        state={txState}
        txHash={txHash}
        errorMessage={txError}
        title="Création de l'Appel d'Offres"
        onSuccessAction={() => navigate('/admin')}
        successActionLabel="Voir le tableau de bord"
      />
    </div>
  );
};

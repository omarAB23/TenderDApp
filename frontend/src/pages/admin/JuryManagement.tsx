import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { RegistryService } from '../../services/blockchain/registryService';
import { BlockchainProvider } from '../../services/blockchain/provider';
import { isValidEthereumAddress } from '../../utils/crypto';
import { formatAddress } from '../../utils/formatters';
import { TenderMetadataStore } from '../../utils/tenderMetadataStore';
import { MOCK_JURY_MEMBERS } from '../../services/mock/mockData';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TransactionStatusModal, type TxState } from '../../components/ui/TransactionStatusModal';
import { Users2, UserPlus, CheckCircle2, XCircle, Search, Award, RefreshCw, Info } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';

interface JuryItem {
  address: string;
  name?: string;
  isAuthorized: boolean;
}

export const JuryManagement: React.FC = () => {
  const { isDemoMode } = useWallet();
  const { refreshRoles } = useRole();
  const { success, error } = useToast();

  const [juryMembers, setJuryMembers] = useState<JuryItem[]>([]);
  const [newAddress, setNewAddress] = useState<string>('');
  const [newName, setNewName] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [txState, setTxState] = useState<TxState>('idle');
  const [txHash, setTxHash] = useState<string>('');
  const [txError, setTxError] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalTitle, setModalTitle] = useState<string>('Gestion du Jury (Registry)');

  const loadJury = async () => {
    setIsLoading(true);
    try {
      if (isDemoMode) {
        setJuryMembers(MOCK_JURY_MEMBERS);
      } else {
        const loaded = await RegistryService.getAllJuryMembersWithStatus();
        setJuryMembers(loaded);
      }
    } catch (err) {
      console.error('Erreur chargement membres du jury:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadJury();
  }, [isDemoMode]);

  const handleRegisterJury = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEthereumAddress(newAddress) || newAddress === ethers.ZeroAddress) {
      error(
        'Adresse invalide',
        'Veuillez renseigner une adresse Ethereum valide et non nulle (ex: 0x71C...897).'
      );
      return;
    }

    const normalizedNew = ethers.getAddress(newAddress);

    if (newName.trim()) {
      TenderMetadataStore.saveEntityName(normalizedNew, newName.trim());
    }

    if (isDemoMode) {
      setJuryMembers((prev) => [
        ...prev.filter((j) => j.address.toLowerCase() !== normalizedNew.toLowerCase()),
        { address: normalizedNew, name: newName || 'Membre Évaluateur', isAuthorized: true },
      ]);
      setNewAddress('');
      setNewName('');
      success('Membre du jury enregistré', 'Le membre a été ajouté au jury simulé en mode démo.');
      return;
    }

    try {
      setTxError('');
      setTxHash('');
      setModalTitle('Ajout du membre du jury dans Registry.sol');
      setTxState('waiting_signature');
      setIsModalOpen(true);

      const receipt = await RegistryService.registerJuryMember(normalizedNew);

      setTxHash(receipt.hash);
      setTxState('success');
      setNewAddress('');
      setNewName('');
      await Promise.all([loadJury(), refreshRoles()]);
    } catch (err: any) {
      console.error('Erreur enregistrement membre jury:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const handleToggleAuthorization = async (member: JuryItem) => {
    const shouldAuthorize = !member.isAuthorized;

    if (isDemoMode) {
      setJuryMembers((prev) =>
        prev.map((j) =>
          j.address.toLowerCase() === member.address.toLowerCase()
            ? { ...j, isAuthorized: shouldAuthorize }
            : j
        )
      );
      success(
        shouldAuthorize ? 'Membre réactivé' : 'Membre révoqué',
        `Statut simulé mis à jour pour ${formatAddress(member.address)}.`
      );
      return;
    }

    try {
      setTxError('');
      setTxHash('');
      setModalTitle(
        shouldAuthorize
          ? 'Réinscription du membre dans Registry.sol'
          : 'Révocation du membre dans Registry.sol'
      );
      setTxState('waiting_signature');
      setIsModalOpen(true);

      const receipt = shouldAuthorize
        ? await RegistryService.registerJuryMember(member.address)
        : await RegistryService.revokeJuryMember(member.address);

      setTxHash(receipt.hash);
      setTxState('success');
      await Promise.all([loadJury(), refreshRoles()]);
    } catch (err: any) {
      console.error('Erreur bascule statut jury:', err);
      setTxError(BlockchainProvider.humanizeError(err));
      setTxState('error');
    }
  };

  const activeCount = juryMembers.filter((j) => j.isAuthorized).length;

  const filteredJury = juryMembers.filter(
    (j) =>
      j.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (j.name && j.name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Commission d'Appel d'Offres (Jury)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Source unique de vérité : <code className="font-mono text-violet-800 dark:text-violet-300 font-semibold">Registry.sol</code> (membres prédéfinis au déploiement et gestion exceptionnelle par l'administrateur).
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={loadJury}
          isLoading={isLoading}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Actualiser
        </Button>
      </div>

      {/* Info Registry + Snapshot Contrat */}
      <div className="p-4 rounded-3xl bg-violet-50 dark:bg-violet-500/12 border border-violet-200 dark:border-violet-500/30 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-violet-700 dark:text-violet-300 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-violet-900 dark:text-violet-200">
            Fonctionnement de Registry.sol & Snapshot TenderManager :{' '}
          </span>
          Les membres du jury sont enregistrés au déploiement dans{' '}
          <code className="font-mono text-violet-800 dark:text-violet-300 font-semibold">Registry.sol</code> (actuellement{' '}
          <strong>{activeCount}</strong> membre(s) actif(s)). Lors de chaque création d'appel d'offres,{' '}
          <code className="font-mono text-violet-800 dark:text-violet-300 font-semibold">TenderManager</code> fige un snapshot immuable des membres actifs : une révocation ou un ajout ultérieur n'altère jamais rétroactivement les scrutins déjà créés.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-1 h-fit">
          <CardHeader
            title="Ajouter un Membre du Jury"
            subtitle="Transaction exceptionnelle registerJuryMember(address) sur Registry"
          />

          <form onSubmit={handleRegisterJury} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Adresse Ethereum du juré *
              </label>
              <input
                type="text"
                placeholder="0x..."
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value.trim())}
                className="w-full bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-4 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Identité / Fonction (Optionnel)
              </label>
              <input
                type="text"
                placeholder="Ex: Dr. Martin - DSI Université"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-4 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <Button
              type="submit"
              variant="purple"
              className="w-full mt-2"
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              Ajouter dans Registry
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Membres Enregistrés dans Registry"
            subtitle={`${activeCount} juré(s) actif(s) / ${juryMembers.length} référencé(s)`}
            action={
              <div className="relative w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Rechercher juré ou adresse..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0E161F] border border-slate-200 dark:border-slate-700/80 rounded-full pl-9 pr-3.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            }
          />

          {filteredJury.length === 0 ? (
            <div className="text-center py-12 text-slate-500 dark:text-slate-400">
              <Users2 className="w-10 h-10 mx-auto text-slate-300 mb-3" />
              <p className="text-sm">Aucun membre du jury n'est actuellement enregistré dans Registry.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase bg-slate-50 dark:bg-[#0E161F] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700/80">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">Membre du Jury</th>
                    <th className="py-3.5 px-4 font-bold">Adresse Blockchain</th>
                    <th className="py-3.5 px-4 font-bold">Statut Registry</th>
                    <th className="py-3.5 px-4 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-[#121B24]">
                  {filteredJury.map((j) => (
                    <tr key={j.address} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Award className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                        <span>{j.name || 'Membre Évaluateur'}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-violet-700 dark:text-violet-300" title={j.address}>
                        {formatAddress(j.address, 6)}
                      </td>
                      <td className="py-3.5 px-4">
                        {j.isAuthorized ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Actif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-500/12 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                            <XCircle className="w-3.5 h-3.5" />
                            Révoqué
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant={j.isAuthorized ? 'danger' : 'outline'}
                          size="sm"
                          onClick={() => handleToggleAuthorization(j)}
                        >
                          {j.isAuthorized ? 'Révoquer' : 'Réinscrire'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <TransactionStatusModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        state={txState}
        txHash={txHash}
        errorMessage={txError}
        title={modalTitle}
      />
    </div>
  );
};

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../contexts/WalletContext';
import { useRole } from '../../contexts/RoleContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  ShieldCheck,
  Lock,
  Eye,
  FileCheck2,
  Users2,
  Trophy,
  ArrowRight,
  Sparkles,
  Layers,
  FileText,
  KeyRound,
  CheckCircle,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { isConnected, connectWallet, isConnecting, toggleDemoMode, isDemoMode } = useWallet();
  const { detectedRole } = useRole();
  const navigate = useNavigate();

  const handleAccessPlatform = () => {
    if (!isConnected) {
      connectWallet();
    } else {
      if (detectedRole === 'admin') navigate('/admin');
      else if (detectedRole === 'company') navigate('/company');
      else if (detectedRole === 'jury') navigate('/jury');
      else navigate('/tenders');
    }
  };

  const steps = [
    {
      num: '01',
      title: "Publication de l'Appel d'Offres",
      desc: "L'administrateur publie le cahier des charges au format PDF sur IPFS (Pinata) et définit les échéances calendaires immuables sur Ethereum Sepolia.",
      icon: <FilePlusIcon />,
    },
    {
      num: '02',
      title: 'Soumission Scellée (Commit)',
      desc: 'Les entreprises préparent leur offre financière et technique. Un engagement cryptographique keccak256 est calculé avec un sel secret (salt). Seul le hash est stocké on-chain.',
      icon: <Lock className="w-5 h-5 text-blue-400" />,
    },
    {
      num: '03',
      title: 'Révélation des Offres (Reveal)',
      desc: "À l'échéance de soumission, chaque entreprise soumet ses données en clair et son salt. Le smart contract vérifie l'authenticité exacte du hash scellé.",
      icon: <Eye className="w-5 h-5 text-amber-400" />,
    },
    {
      num: '04',
      title: 'Évaluation & Vote Scellé du Jury',
      desc: "Les membres du jury autorisés examinent les offres révélées et votent également par Commit-Reveal afin d'éviter tout biais ou collusion.",
      icon: <Users2 className="w-5 h-5 text-purple-400" />,
    },
    {
      num: '05',
      title: 'Attribution & Résultats Immuables',
      desc: "Dépouillement des votes vérifiés, attribution de l'offre gagnante selon la majorité stricte et enregistrement définitif de la transaction sur la blockchain.",
      icon: <Trophy className="w-5 h-5 text-emerald-400" />,
    },
  ];

  function FilePlusIcon() {
    return <FileText className="w-5 h-5 text-indigo-400" />;
  }

  return (
    <div className="space-y-20 py-8">
      {/* Hero Section */}
      <section className="relative text-center max-w-4xl mx-auto pt-6 pb-12">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-blue-400 mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Plateforme Décentralisée B2B sur Ethereum Sepolia & IPFS</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.15]">
          Gestion Intègre & Décentralisée des{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-blue-500">
            Appels d'Offres
          </span>
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed font-normal">
          Éliminez la corruption et garantissez l'impartialité absolue des marchés publics grâce au protocole
          cryptographique <strong className="text-white font-semibold">Commit-Reveal</strong> et au stockage décentralisé sur IPFS.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button
            size="lg"
            variant="primary"
            onClick={handleAccessPlatform}
            isLoading={isConnecting}
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            {isConnected ? 'Accéder à mon espace' : 'Connecter MetaMask'}
          </Button>

          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate('/tenders')}
            leftIcon={<Layers className="w-4 h-4 text-slate-400" />}
          >
            Consulter les marchés ouverts
          </Button>
        </div>

        {/* Feature Badges */}
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left border-t border-slate-800/80 pt-8">
          <div className="p-3">
            <h4 className="text-xs font-semibold uppercase text-slate-400 tracking-wider">Confidentialité</h4>
            <p className="text-sm font-medium text-slate-200 mt-1">Chiffrement scellé pré-dépouillement</p>
          </div>
          <div className="p-3">
            <h4 className="text-xs font-semibold uppercase text-slate-400 tracking-wider">Immuabilité</h4>
            <p className="text-sm font-medium text-slate-200 mt-1">Smart Contracts Solidity audités</p>
          </div>
          <div className="p-3">
            <h4 className="text-xs font-semibold uppercase text-slate-400 tracking-wider">Auditabilité</h4>
            <p className="text-sm font-medium text-slate-200 mt-1">Preuves horodatées sur Sepolia</p>
          </div>
          <div className="p-3">
            <h4 className="text-xs font-semibold uppercase text-slate-400 tracking-wider">Stockage IPFS</h4>
            <p className="text-sm font-medium text-slate-200 mt-1">Cahiers des charges sur Pinata</p>
          </div>
        </div>
      </section>

      {/* Commit-Reveal Deep Dive */}
      <section className="bg-gradient-to-b from-slate-900/80 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-semibold text-indigo-400 mb-4">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Focus Sécurité Mathématique</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Comment fonctionne le protocole Commit-Reveal ?
          </h2>
          <p className="text-slate-300 mt-3 leading-relaxed">
            Dans un appel d'offres classique, révéler son offre avant la fin de la période de soumission expose au risque
            de fuite ou de collusion. Sur la blockchain publique, chaque transaction est visible.
          </p>
          <p className="text-slate-300 mt-2 leading-relaxed">
            Pour garantir une concurrence loyale, le système impose deux étapes distinctes :
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-950/70 border border-blue-900/30 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm">1</span>
              <h3 className="text-base font-semibold text-white">Phase de Commit (Engagement)</h3>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed mb-4">
              L'entreprise génère un sel aléatoire secret de 256 bits (<code className="text-blue-300 bg-slate-900 px-1 py-0.5 rounded">salt</code>) et calcule localement :
            </p>
            <div className="bg-slate-900/90 rounded-xl p-3 font-mono text-xs text-blue-300 border border-slate-800 overflow-x-auto">
              keccak256(abi.encode(contract, chainId, tenderId, sender, montant, delai, hashDoc, salt))
            </div>
            <p className="text-xs text-slate-400 mt-3">
              Seul ce hash d'engagement est transmis à la blockchain. Le montant et les conditions demeurent totalement secrets.
            </p>
          </div>

          <div className="bg-slate-950/70 border border-amber-900/30 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm">2</span>
              <h3 className="text-base font-semibold text-white">Phase de Reveal (Révélation)</h3>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed mb-4">
              Après clôture de la soumission, l'entreprise révèle son montant, son délai et son <code className="text-amber-300 bg-slate-900 px-1 py-0.5 rounded">salt</code>.
            </p>
            <div className="bg-slate-900/90 rounded-xl p-3 font-mono text-xs text-amber-300 border border-slate-800 overflow-x-auto">
              require(hashCalcule == commitment, "Commitment mismatch");
            </div>
            <p className="text-xs text-slate-400 mt-3">
              Le smart contract recalcule instantanément le hash. S'il correspond au hash initial, l'offre est officiellement validée.
            </p>
          </div>
        </div>
      </section>

      {/* 5-Step Process */}
      <section className="space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-white tracking-tight">Le cycle de vie d'un appel d'offres</h2>
          <p className="text-slate-400 mt-2 text-sm">
            Une gouvernance rigoureuse orchestrée par les smart contracts Solidity déployés sur Ethereum Sepolia.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {steps.map((st) => (
            <Card key={st.num} className="flex flex-col justify-between hover:border-slate-700">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-2xl font-black text-slate-700 font-mono">{st.num}</span>
                  <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/50">{st.icon}</div>
                </div>
                <h3 className="text-sm font-semibold text-white mb-2 leading-snug">{st.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{st.desc}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Call to action */}
      <section className="text-center py-10 bg-blue-950/20 border border-blue-900/30 rounded-3xl p-8 max-w-4xl mx-auto">
        <ShieldCheck className="w-12 h-12 text-blue-400 mx-auto mb-4" />
        <h3 className="text-2xl font-bold text-white">Prêt à tester la transparence Web3 ?</h3>
        <p className="text-slate-300 text-sm max-w-xl mx-auto mt-2 mb-6">
          Connectez votre portefeuille MetaMask ou explorez la plateforme en mode démonstration interactive.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Button variant="primary" size="lg" onClick={handleAccessPlatform}>
            Lancer l'application
          </Button>
          {!isDemoMode && (
            <Button variant="secondary" size="lg" onClick={toggleDemoMode} leftIcon={<Sparkles className="w-4 h-4 text-amber-400" />}>
              Activer le Mode Démo
            </Button>
          )}
        </div>
      </section>
    </div>
  );
};

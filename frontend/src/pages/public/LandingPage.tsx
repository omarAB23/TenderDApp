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
  Users2,
  Trophy,
  ArrowRight,
  Sparkles,
  Layers,
  FileText,
  KeyRound,
  Cpu,
  CheckCircle2,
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
      title: 'Publication & Snapshot Jury',
      desc: "L'administrateur épingle le cahier des charges sur IPFS et fige le snapshot immuable du jury depuis Registry.sol.",
      icon: <FileText className="w-5 h-5 text-teal-700 dark:text-teal-300" />,
      iconBg: 'bg-teal-50 dark:bg-teal-500/12 border-teal-200 dark:border-teal-500/30',
    },
    {
      num: '02',
      title: 'Soumission Scellée (Commit)',
      desc: 'Toute entreprise soumet son engagement keccak256 et son CID pré-calculé hors ligne. Montant et dossier restent secrets.',
      icon: <Lock className="w-5 h-5 text-cyan-700 dark:text-cyan-300" />,
      iconBg: 'bg-cyan-50 dark:bg-cyan-500/12 border-cyan-200 dark:border-cyan-500/30',
    },
    {
      num: '03',
      title: 'Révélation Vérifiée (Reveal)',
      desc: "À l'échéance, le backend bascule automatiquement la phase : les entreprises publient leur PDF et révèlent leur offre.",
      icon: <Eye className="w-5 h-5 text-amber-700 dark:text-amber-300" />,
      iconBg: 'bg-amber-50 dark:bg-amber-500/12 border-amber-200 dark:border-amber-500/30',
    },
    {
      num: '04',
      title: 'Vote Scellé & Quorum',
      desc: 'Les jurés votent par Commit-Reveal. Gestion intelligente du quorum avec 2e convocation automatique si nécessaire.',
      icon: <Users2 className="w-5 h-5 text-violet-700 dark:text-violet-300" />,
      iconBg: 'bg-violet-50 dark:bg-violet-500/12 border-violet-200 dark:border-violet-500/30',
    },
    {
      num: '05',
      title: 'Attribution Immuable',
      desc: 'Après dépouillement des votes, le Smart Contract proclame automatiquement le lauréat à la majorité absolue.',
      icon: <Trophy className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />,
      iconBg: 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/30',
    },
  ];

  return (
    <div className="space-y-20 py-4 sm:py-8">
      {/* Hero Section */}
      <section className="relative rounded-[2.25rem] bg-white dark:bg-[#121B24] border border-slate-200/90 dark:border-slate-800 px-6 py-12 sm:px-12 sm:py-16 shadow-[0_2px_6px_rgba(15,23,42,0.03),0_20px_50px_-18px_rgba(15,23,42,0.08)] overflow-hidden text-center">
        <div className="pointer-events-none absolute -top-28 -left-28 w-96 h-96 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -right-28 w-96 h-96 rounded-full bg-amber-400/15 blur-3xl" />

        <div className="relative max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 dark:bg-teal-500/12 border border-teal-200 dark:border-teal-500/30 text-xs font-bold text-teal-800 dark:text-teal-300 mb-6 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Infrastructure Souveraine des Marchés Publics • Ethereum Sepolia & IPFS</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.08]">
            L'intégrité mathématique au service de vos{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-700 dark:from-teal-300 via-emerald-600 dark:via-emerald-400 to-cyan-700 dark:to-cyan-300">
              Appels d'Offres
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Éliminez toute asymétrie d'information grâce au double protocole cryptographique{' '}
            <strong className="text-slate-900 dark:text-white font-bold">Commit-Reveal</strong>, au contrôle de{' '}
            <strong className="text-slate-900 dark:text-white font-bold">quorum on-chain</strong> et à l'automatisation intégrale des échéances.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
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
              variant="secondary"
              onClick={() => navigate('/tenders')}
              leftIcon={<Layers className="w-4 h-4 text-teal-700 dark:text-teal-300" />}
            >
              Explorer les marchés ouverts
            </Button>
          </div>

          {/* 4 Bento Pillars */}
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
            {[
              {
                label: 'Confidentialité Totale',
                value: 'Keccak-256',
                sub: 'Offres & votes scellés par sel 256 bits',
                icon: <Lock className="w-4 h-4 text-teal-700 dark:text-teal-300" />,
                bg: 'bg-teal-50/60 dark:bg-teal-500/12 border-teal-200/80 dark:border-teal-500/30',
              },
              {
                label: 'Transitions Autonomes',
                value: 'Auto-Phase',
                sub: 'Synchronisation on-chain sans clic manuel',
                icon: <Cpu className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />,
                bg: 'bg-emerald-50/60 dark:bg-emerald-500/12 border-emerald-200/80 dark:border-emerald-500/30',
              },
              {
                label: 'Gouvernance Jury',
                value: 'Quorum S1 / S2',
                sub: 'Snapshot immuable & 2e convocation',
                icon: <Users2 className="w-4 h-4 text-violet-700 dark:text-violet-300" />,
                bg: 'bg-violet-50/60 dark:bg-violet-500/12 border-violet-200/80 dark:border-violet-500/30',
              },
              {
                label: 'Intégrité Documentaire',
                value: 'IPFS Pinata',
                sub: 'CID hors ligne puis publication certifiée',
                icon: <CheckCircle2 className="w-4 h-4 text-amber-700 dark:text-amber-300" />,
                bg: 'bg-amber-50/60 dark:bg-amber-500/12 border-amber-200/80 dark:border-amber-500/30',
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`p-4 rounded-2xl border ${item.bg} transition-transform hover:-translate-y-0.5`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    {item.label}
                  </span>
                  {item.icon}
                </div>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white font-mono">{item.value}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Focus Protocole Commit-Reveal (Contraste Éditorial Sombre Émeraude/Obsidienne) */}
      <section className="relative rounded-[2.25rem] bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white p-8 sm:p-12 overflow-hidden shadow-xl">
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-teal-400/20 blur-3xl" />

        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-xs font-bold text-teal-200 mb-4">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Architecture Cryptographique</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Pourquoi le protocole Commit-Reveal garantit une équité absolue ?
          </h2>
          <p className="text-teal-100/85 mt-3 text-sm sm:text-base leading-relaxed">
            Sur une blockchain publique, envoyer un prix en clair permettrait aux concurrents de le lire avant la clôture. TenderChain sépare mathématiquement le dépôt de la preuve et la révélation des valeurs :
          </p>
        </div>

        <div className="relative mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-teal-400 text-slate-950 flex items-center justify-center font-extrabold text-sm font-mono">
                01
              </span>
              <h3 className="text-base font-bold text-white">Phase Commit (Scellement Secret)</h3>
            </div>
            <p className="text-xs sm:text-sm text-teal-100/85 leading-relaxed">
              Le navigateur génère un secret aléatoire 256 bits (<code className="text-amber-300 font-semibold">salt</code>) et pré-calcule le CID du PDF en RAM sans rien publier sur IPFS :
            </p>
            <div className="rounded-2xl bg-slate-950/80 p-3.5 font-mono text-xs text-teal-300 border border-white/10 overflow-x-auto">
              keccak256(abi.encode(contract, chainId, tenderId, sender, montant, delai, hashDoc, salt))
            </div>
          </div>

          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold text-sm font-mono">
                02
              </span>
              <h3 className="text-base font-bold text-white">Phase Reveal (Preuve d'Authenticité)</h3>
            </div>
            <p className="text-xs sm:text-sm text-teal-100/85 leading-relaxed">
              Une fois la soumission fermée pour tous, l'entreprise révèle ses données et son PDF. Le Smart Contract recalcule et vérifie l'empreinte à l'octet près :
            </p>
            <div className="rounded-2xl bg-slate-950/80 p-3.5 font-mono text-xs text-amber-300 border border-white/10 overflow-x-auto">
              require(hashCalcule == o.commitment, "Commitment mismatch");
            </div>
          </div>
        </div>
      </section>

      {/* 5-Step Lifecycle */}
      <section className="space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Cycle de vie automatisé de bout en bout
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mt-2 text-sm">
            Chaque transition est surveillée et validée sur Ethereum Sepolia par <code className="text-teal-800 dark:text-teal-300 font-semibold">Registry.sol</code> et <code className="text-teal-800 dark:text-teal-300 font-semibold">TenderManager.sol</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {steps.map((st) => (
            <Card key={st.num} hoverable className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80">
                    Étape {st.num}
                  </span>
                  <div className={`p-2.5 rounded-2xl border ${st.iconBg}`}>
                    {st.icon}
                  </div>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2 leading-snug">{st.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{st.desc}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="text-center rounded-[2.25rem] bg-gradient-to-br from-teal-50 dark:from-teal-950/40 via-white dark:via-[#121B24] to-amber-50/60 dark:to-amber-950/20 border border-teal-200/80 dark:border-teal-500/30 p-8 sm:p-12 max-w-4xl mx-auto shadow-sm">
        <div className="w-14 h-14 rounded-full bg-teal-600 flex items-center justify-center mx-auto mb-5 text-white shadow-md">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Prêt à expérimenter TenderChain ?
        </h3>
        <p className="text-slate-600 dark:text-slate-400 text-sm max-w-xl mx-auto mt-2.5 mb-7 leading-relaxed">
          Connectez votre portefeuille MetaMask (détection automatique Admin / Jury / Entreprise) ou testez instantanément les 3 rôles en Mode Démonstration.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <Button variant="primary" size="lg" onClick={handleAccessPlatform}>
            Lancer l'application
          </Button>
          {!isDemoMode && (
            <Button
              variant="secondary"
              size="lg"
              onClick={toggleDemoMode}
              leftIcon={<Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
            >
              Explorer en Mode Démo
            </Button>
          )}
        </div>
      </section>
    </div>
  );
};

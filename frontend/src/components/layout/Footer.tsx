import React from 'react';
import { ShieldCheck, ExternalLink, HardDrive, Cpu } from 'lucide-react';
import { CONTRACTS_CONFIG } from '../../config/contracts';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950/80 py-8 px-4 sm:px-6 lg:px-8 mt-auto text-slate-400 text-xs">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-500" />
          <span className="font-semibold text-slate-300">TenderChain DApp</span>
          <span className="text-slate-600">|</span>
          <span>Plateforme Décentralisée de Gestion des Appels d'Offres</span>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            <span>Ethereum Sepolia (ChainId: 11155111)</span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-400">
            <HardDrive className="w-3.5 h-3.5 text-amber-400" />
            <span>IPFS & Pinata Gateway</span>
          </div>

          <a
            href="https://sepolia.etherscan.io"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 hover:text-slate-200 transition-colors"
          >
            <span>Etherscan</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </footer>
  );
};

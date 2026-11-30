import React from 'react';
import { ShieldCheck, ExternalLink, HardDrive, Cpu } from 'lucide-react';
import { SEPOLIA_CHAIN_ID } from '../../config/contracts';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0E151C]/85 backdrop-blur-md py-6 px-4 sm:px-6 lg:px-8 mt-auto text-slate-500 dark:text-slate-400 text-xs transition-colors duration-200">
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-full bg-teal-600 flex items-center justify-center text-white">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-slate-900 dark:text-slate-100 tracking-tight">TenderChain</span>
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <span>Gouvernance Décentralisée des Marchés Publics</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium">
            <Cpu className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Ethereum Sepolia ({SEPOLIA_CHAIN_ID})</span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium">
            <HardDrive className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>IPFS Pinata</span>
          </div>

          <a
            href="https://sepolia.etherscan.io"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-400/30 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-500/25 transition-colors font-semibold"
          >
            <span>Etherscan</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </footer>
  );
};

import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Loader2, CheckCircle2, XCircle, ExternalLink, ShieldCheck } from 'lucide-react';

export type TxState = 'idle' | 'preparing' | 'waiting_signature' | 'confirming' | 'success' | 'error';

interface TransactionStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: TxState;
  title?: string;
  txHash?: string;
  errorMessage?: string;
  onSuccessAction?: () => void;
  successActionLabel?: string;
}

export const TransactionStatusModal: React.FC<TransactionStatusModalProps> = ({
  isOpen,
  onClose,
  state,
  title = 'Transaction Blockchain',
  txHash,
  errorMessage,
  onSuccessAction,
  successActionLabel = 'Continuer',
}) => {
  const stepIndex =
    state === 'waiting_signature'
      ? 1
      : state === 'confirming'
      ? 2
      : state === 'success'
      ? 3
      : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={state === 'confirming' || state === 'waiting_signature' ? () => {} : onClose}
      title={title}
      subtitle="Protocole sécurisé sur Ethereum Sepolia"
    >
      <div className="flex flex-col items-center text-center py-2">
        {state !== 'error' && (
          <div className="w-full grid grid-cols-3 gap-2 mb-6 text-[11px] font-bold">
            {[
              { idx: 1, label: '1. Signature' },
              { idx: 2, label: '2. Minage' },
              { idx: 3, label: '3. Confirmé' },
            ].map((s) => {
              const active = stepIndex >= s.idx;
              return (
                <div
                  key={s.idx}
                  className={`py-2 px-2 rounded-full border transition-colors ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-500/15 border-teal-300 dark:border-teal-400/35 text-teal-800 dark:text-teal-300'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>
        )}

        {state === 'waiting_signature' && (
          <>
            <div className="relative w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-400/30 flex items-center justify-center mb-4 text-teal-600 dark:text-teal-400">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
              Signature attendue dans MetaMask
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-4 max-w-sm leading-relaxed">
              Vérifiez les détails dans la fenêtre MetaMask puis confirmez la signature cryptographique.
            </p>
          </>
        )}

        {state === 'confirming' && (
          <>
            <div className="w-16 h-16 rounded-2xl bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 flex items-center justify-center mb-4 text-violet-600 dark:text-violet-400">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
              Validation sur Ethereum Sepolia
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-4 max-w-sm leading-relaxed">
              Transaction diffusée au réseau. Inclusion dans le prochain bloc en cours...
            </p>
            {txHash && (
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-slate-700 transition-colors mb-4 font-mono font-semibold"
              >
                <span>Suivre sur Etherscan</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </>
        )}

        {state === 'success' && (
          <>
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
              Transaction confirmée on-chain !
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-4 max-w-sm leading-relaxed">
              L'opération est inscrite de manière immuable et vérifiable sur Ethereum Sepolia.
            </p>
            {txHash && (
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-xs text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors mb-6 font-mono font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Preuve Etherscan Sepolia</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <Button
              variant="emerald"
              onClick={() => {
                if (onSuccessAction) onSuccessAction();
                onClose();
              }}
              className="w-full"
            >
              {successActionLabel}
            </Button>
          </>
        )}

        {state === 'error' && (
          <>
            <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 flex items-center justify-center mb-4 text-rose-600 dark:text-rose-400">
              <XCircle className="w-9 h-9" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white mb-2">Transaction interrompue</h4>
            <div className="w-full text-xs text-rose-900 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 rounded-2xl p-4 mb-6 text-left break-words leading-relaxed">
              {errorMessage || "Une erreur inattendue est survenue lors de l'exécution."}
            </div>
            <Button variant="secondary" onClick={onClose} className="w-full">
              Fermer
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
};

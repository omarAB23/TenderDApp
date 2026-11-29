import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Loader2, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';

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
  title = 'Opération Blockchain',
  txHash,
  errorMessage,
  onSuccessAction,
  successActionLabel = 'Terminer',
}) => {
  return (
    <Modal isOpen={isOpen} onClose={state === 'confirming' || state === 'waiting_signature' ? () => {} : onClose} title={title}>
      <div className="flex flex-col items-center text-center py-4">
        {state === 'waiting_signature' && (
          <>
            <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center mb-4 text-blue-400 animate-pulse">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <h4 className="text-base font-semibold text-white mb-2">Signature requise dans MetaMask</h4>
            <p className="text-sm text-slate-400 mb-6 max-w-sm">
              Veuillez confirmer la transaction dans votre extension MetaMask pour poursuivre.
            </p>
          </>
        )}

        {state === 'confirming' && (
          <>
            <div className="w-16 h-16 rounded-full bg-purple-500/10 border border-purple-500/30 flex items-center justify-center mb-4 text-purple-400 animate-pulse">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <h4 className="text-base font-semibold text-white mb-2">Validation sur le réseau Sepolia</h4>
            <p className="text-sm text-slate-400 mb-4 max-w-sm">
              Votre transaction a été diffusée. En attente de minage dans le prochain bloc Ethereum...
            </p>
            {txHash && (
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors mb-6 font-mono"
              >
                <span>Voir sur Etherscan Sepolia</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </>
        )}

        {state === 'success' && (
          <>
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-4 text-emerald-400">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h4 className="text-base font-semibold text-white mb-2">Transaction confirmée avec succès !</h4>
            <p className="text-sm text-slate-400 mb-4 max-w-sm">
              L'opération a été enregistrée de manière immuable sur la blockchain Ethereum Sepolia.
            </p>
            {txHash && (
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors mb-6 font-mono"
              >
                <span>Consulter la transaction</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <div className="w-full flex gap-3 justify-center">
              <Button
                variant="primary"
                onClick={() => {
                  if (onSuccessAction) onSuccessAction();
                  onClose();
                }}
                className="w-full"
              >
                {successActionLabel}
              </Button>
            </div>
          </>
        )}

        {state === 'error' && (
          <>
            <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mb-4 text-rose-400">
              <XCircle className="w-9 h-9" />
            </div>
            <h4 className="text-base font-semibold text-white mb-2">Échec de la transaction</h4>
            <p className="text-sm text-rose-300/90 bg-rose-950/40 border border-rose-900/50 rounded-xl p-3 mb-6 max-w-sm text-left break-words">
              {errorMessage || 'Une erreur inattendue est survenue lors de l\'exécution.'}
            </p>
            <div className="w-full flex gap-3 justify-center">
              <Button variant="secondary" onClick={onClose} className="w-full">
                Fermer
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

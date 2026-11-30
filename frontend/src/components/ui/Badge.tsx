import React from 'react';
import { TenderPhase, TENDER_PHASE_BADGE_VARIANTS } from '../../types';
import { cn } from '../../lib/utils';

interface BadgeProps {
  children?: React.ReactNode;
  variant?: 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'slate';
  size?: 'sm' | 'md';
  phase?: TenderPhase;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'md',
  phase,
  className = '',
}) => {
  if (phase !== undefined && TENDER_PHASE_BADGE_VARIANTS[phase]) {
    const config = TENDER_PHASE_BADGE_VARIANTS[phase];
    const isFinal =
      phase === TenderPhase.Cloture || phase === TenderPhase.QuorumNonAtteintFinal;

    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide border shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
          config.bg,
          config.color,
          config.border,
          className
        )}
      >
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full bg-current',
            !isFinal && 'animate-pulse'
          )}
        />
        <span>{children || config.label}</span>
      </span>
    );
  }

  const variants = {
    blue: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-400/30',
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
    amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
    rose: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30',
    purple: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/30',
    slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  const sizes = {
    sm: 'text-[11px] px-2.5 py-0.5',
    md: 'text-xs px-3 py-1',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-bold border',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </span>
  );
};

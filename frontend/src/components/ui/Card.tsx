import React from 'react';
import { cn } from '../../lib/utils';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  onClick,
  hoverable = false,
}) => {
  const isInteractive = hoverable || Boolean(onClick);

  return (
    <div
      onClick={onClick}
      className={cn(
        'relative rounded-3xl bg-white dark:bg-[#121B24] border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7',
        'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(15,23,42,0.07)] dark:shadow-[0_14px_38px_-14px_rgba(0,0,0,0.65)]',
        'transition-all duration-200 ease-out',
        isInteractive &&
          'cursor-pointer hover:-translate-y-1 hover:border-teal-400/90 dark:hover:border-teal-500/60 hover:shadow-[0_20px_42px_-14px_rgba(13,148,136,0.16)] dark:hover:shadow-[0_20px_44px_-14px_rgba(20,184,166,0.2)]',
        className
      )}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, icon, className = '' }) => {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800/80',
        className
      )}
    >
      <div className="flex items-start gap-3">
        {icon && (
          <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200/80 dark:border-teal-400/30 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0 mt-0.5">
            {icon}
          </div>
        )}
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">{title}</h3>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  tone?: 'blue' | 'amber' | 'emerald' | 'purple' | 'rose';
  hint?: string;
  onClick?: () => void;
}> = ({ label, value, icon, tone = 'blue', hint, onClick }) => {
  const toneStyles = {
    blue: {
      bar: 'bg-teal-600 dark:bg-teal-400',
      iconBox: 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-400/30 text-teal-700 dark:text-teal-300',
      tint: 'from-teal-50/70 via-white to-white dark:from-teal-500/10 dark:via-[#121B24] dark:to-[#121B24]',
    },
    amber: {
      bar: 'bg-amber-500 dark:bg-amber-400',
      iconBox: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300',
      tint: 'from-amber-50/70 via-white to-white dark:from-amber-500/10 dark:via-[#121B24] dark:to-[#121B24]',
    },
    emerald: {
      bar: 'bg-emerald-600 dark:bg-emerald-400',
      iconBox: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300',
      tint: 'from-emerald-50/70 via-white to-white dark:from-emerald-500/10 dark:via-[#121B24] dark:to-[#121B24]',
    },
    purple: {
      bar: 'bg-violet-600 dark:bg-violet-400',
      iconBox: 'bg-violet-50 dark:bg-violet-500/15 border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300',
      tint: 'from-violet-50/70 via-white to-white dark:from-violet-500/10 dark:via-[#121B24] dark:to-[#121B24]',
    },
    rose: {
      bar: 'bg-rose-500 dark:bg-rose-400',
      iconBox: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300',
      tint: 'from-rose-50/70 via-white to-white dark:from-rose-500/10 dark:via-[#121B24] dark:to-[#121B24]',
    },
  }[tone];

  return (
    <Card
      onClick={onClick}
      hoverable={Boolean(onClick)}
      className={cn('p-5 sm:p-6 overflow-hidden group bg-gradient-to-br', toneStyles.tint)}
    >
      <span className={cn('absolute top-0 left-6 right-6 h-1 rounded-b-full', toneStyles.bar)} />
      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {label}
          </p>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5 font-mono tracking-tight">
            {value}
          </p>
          {hint && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1 truncate group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
              {hint}
            </p>
          )}
        </div>
        <div
          className={cn(
            'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs',
            toneStyles.iconBox
          )}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
};

import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center whitespace-nowrap rounded-full transition-all duration-200 ease-out cursor-pointer select-none',
    'hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.98]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F5F8] dark:focus-visible:ring-offset-[#0B1117]',
    'disabled:opacity-45 disabled:pointer-events-none disabled:hover:translate-y-0 disabled:shadow-none',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-gradient-to-b from-teal-600 to-teal-700 hover:from-teal-500 hover:to-teal-600 text-white border border-teal-800/30 dark:border-teal-400/30 shadow-[0_6px_18px_-4px_rgba(13,148,136,0.45),inset_0_1px_0_rgba(255,255,255,0.25)]',
        purple:
          'bg-gradient-to-b from-violet-600 to-purple-700 hover:from-violet-500 hover:to-purple-600 text-white border border-violet-800/30 dark:border-violet-400/30 shadow-[0_6px_18px_-4px_rgba(124,58,237,0.4),inset_0_1px_0_rgba(255,255,255,0.25)]',
        amber:
          'bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white border border-amber-700/25 dark:border-amber-300/30 shadow-[0_6px_18px_-4px_rgba(217,119,6,0.4),inset_0_1px_0_rgba(255,255,255,0.28)]',
        emerald:
          'bg-gradient-to-b from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white border border-emerald-800/30 dark:border-emerald-400/30 shadow-[0_6px_18px_-4px_rgba(5,150,105,0.4),inset_0_1px_0_rgba(255,255,255,0.25)]',
        secondary:
          'bg-white dark:bg-[#172330] hover:bg-slate-50 dark:hover:bg-[#1E2D3D] text-slate-800 dark:text-slate-100 border border-slate-300/90 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-[0_1px_3px_rgba(15,23,42,0.06)]',
        outline:
          'bg-teal-50/80 dark:bg-teal-500/12 hover:bg-teal-100/80 dark:hover:bg-teal-500/22 text-teal-800 dark:text-teal-300 border border-teal-300/90 dark:border-teal-400/35 hover:border-teal-400',
        danger:
          'bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-600 dark:hover:bg-rose-600 text-rose-700 dark:text-rose-300 hover:text-white dark:hover:text-white border border-rose-200 dark:border-rose-400/35 hover:border-rose-600 shadow-[0_1px_2px_rgba(225,29,72,0.08)]',
        ghost:
          'bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent',
      },
      size: {
        sm: 'h-8.5 text-xs px-4 gap-1.5 font-semibold',
        md: 'h-10 text-sm px-5 gap-2 font-semibold',
        lg: 'h-12 text-sm sm:text-base px-7 gap-2.5 font-bold tracking-tight',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}) => {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0 flex items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && (
        <span className="shrink-0 flex items-center">{rightIcon}</span>
      )}
    </button>
  );
};

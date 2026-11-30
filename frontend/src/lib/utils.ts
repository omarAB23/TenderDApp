import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utilitaire standard shadcn/ui pour fusionner proprement les classes Tailwind conditionnelles
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

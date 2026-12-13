import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white hover:from-indigo-500 hover:via-violet-500 hover:to-fuchsia-500 active:scale-[0.98] focus-visible:ring-indigo-500 shadow-md shadow-indigo-500/20 disabled:from-slate-200 disabled:via-slate-200 disabled:to-slate-200 disabled:text-slate-400 dark:disabled:from-slate-800 dark:disabled:via-slate-800 dark:disabled:to-slate-800 dark:disabled:text-slate-500 disabled:shadow-none disabled:active:scale-100',
  secondary:
    'bg-gradient-to-r from-slate-900 to-indigo-950 text-white hover:from-slate-800 hover:to-indigo-900 dark:from-indigo-500 dark:to-violet-600 dark:hover:from-indigo-400 dark:hover:to-violet-500 active:scale-[0.98] focus-visible:ring-slate-900 shadow-md shadow-slate-900/15 disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500',
  outline:
    'bg-white/85 backdrop-blur-sm text-slate-700 border border-slate-200 hover:bg-white hover:border-indigo-300 hover:text-indigo-700 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300 active:scale-[0.98] focus-visible:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200 dark:disabled:bg-slate-900 dark:disabled:text-slate-600 dark:disabled:border-slate-800',
  danger:
    'bg-gradient-to-r from-rose-600 to-pink-600 text-white hover:from-rose-500 hover:to-pink-500 active:scale-[0.98] focus-visible:ring-rose-500 shadow-md shadow-rose-500/20 disabled:from-rose-300 disabled:to-rose-300',
  ghost:
    'bg-transparent text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-indigo-300 focus-visible:ring-indigo-400',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs font-semibold rounded-xl gap-1.5',
  md: 'px-4 py-2 text-sm font-semibold rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-sm font-semibold rounded-xl gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      leftIcon,
      className = '',
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={`inline-flex items-center justify-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leftIcon}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';

import React from 'react';
import { cn } from '../../lib/utils.js';

export const Button = React.forwardRef(function Button(
  { className, variant = 'primary', size = 'md', type = 'button', ...props },
  ref
) {
  const variants = {
    primary:
      'bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900 border border-teal-700 shadow-xs dark:bg-teal-600 dark:border-teal-600 dark:hover:bg-teal-500 dark:active:bg-teal-700 disabled:bg-slate-300 disabled:border-slate-300 disabled:text-slate-600 dark:disabled:bg-slate-800 dark:disabled:border-slate-700 dark:disabled:text-slate-500',
    secondary:
      'bg-white text-slate-900 hover:bg-slate-50 active:bg-slate-100 border border-slate-300 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 dark:active:bg-slate-700 disabled:opacity-50',
    subtle:
      'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800 dark:hover:bg-teal-900/60 disabled:opacity-50',
    danger:
      'bg-red-700 text-white hover:bg-red-800 active:bg-red-900 border border-red-700 dark:bg-red-600 dark:border-red-600 dark:hover:bg-red-500 disabled:opacity-50',
    ghost:
      'bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-transparent dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white disabled:opacity-50',
  };

  const sizes = {
    sm: 'min-h-10 px-3.5 py-2 text-sm',
    md: 'min-h-11 px-5 py-2.5 text-sm',
    patient: 'min-h-12 px-6 py-3 text-lg',
    lg: 'min-h-14 px-6 py-3.5 text-lg',
  };

  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold sm:whitespace-nowrap sm:shrink-0 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:active:scale-100',
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    />
  );
});

export function Card({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 transition-colors duration-200 motion-reduce:transition-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export const Input = React.forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-all duration-150 ease-out focus:border-teal-400 focus:bg-teal-50/50 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-teal-500 dark:focus:bg-teal-950/50 dark:focus:ring-teal-400/25 disabled:bg-slate-100 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500',
        className
      )}
      {...props}
    />
  );
});

export function Label({ className, children, ...props }) {
  return (
    <label
      className={cn('block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5', className)}
      {...props}
    >
      {children}
    </label>
  );
}

export const Select = React.forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 transition-all duration-150 ease-out focus:border-teal-400 focus:bg-teal-50/50 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50 dark:focus:border-teal-500 dark:focus:bg-teal-950/50 dark:focus:ring-teal-400/25 disabled:bg-slate-100 dark:disabled:bg-slate-800',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

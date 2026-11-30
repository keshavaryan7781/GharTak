import React from 'react';
import { cn } from '../../lib/utils.js';

export const Button = React.forwardRef(function Button(
  { className, variant = 'primary', size = 'md', type = 'button', ...props },
  ref
) {
  const variants = {
    primary:
      'bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900 border border-teal-700 shadow-xs disabled:bg-slate-300 disabled:border-slate-300 disabled:text-slate-600',
    secondary:
      'bg-white text-slate-900 hover:bg-slate-50 active:bg-slate-100 border border-slate-300 disabled:opacity-50',
    subtle:
      'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200 disabled:opacity-50',
    danger:
      'bg-red-700 text-white hover:bg-red-800 active:bg-red-900 border border-red-700 disabled:opacity-50',
    ghost:
      'bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-transparent disabled:opacity-50',
  };

  const sizes = {
    sm: 'min-h-10 px-3.5 py-2 text-sm',
    md: 'min-h-11 px-5 py-2.5 text-sm',
    patient: 'min-h-12 px-6 py-3 text-lg',
    lg: 'min-h-13 px-6 py-3.5 text-lg',
  };

  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed',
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
      className={cn('rounded-2xl border border-slate-200 bg-white', className)}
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
        'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:border-teal-700 focus:bg-teal-50/40 focus:outline-none focus:ring-2 focus:ring-teal-700/20 disabled:bg-slate-100 disabled:text-slate-500',
        className
      )}
      {...props}
    />
  );
});

export function Label({ className, children, ...props }) {
  return (
    <label
      className={cn('block text-sm font-semibold text-slate-800 mb-1.5', className)}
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
        'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 transition-colors duration-150 focus:border-teal-700 focus:bg-teal-50/40 focus:outline-none focus:ring-2 focus:ring-teal-700/20 disabled:bg-slate-100',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

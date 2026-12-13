import React from 'react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/80 bg-white/85 backdrop-blur-md shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-slate-900/75 dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-colors duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

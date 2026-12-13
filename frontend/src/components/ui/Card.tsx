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
      className={`rounded-2xl border border-stone-200/90 bg-white shadow-[0_1px_3px_rgba(20,20,19,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

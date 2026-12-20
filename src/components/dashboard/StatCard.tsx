import React from 'react';
import { cn } from '../../utils/cn';

interface StatCardProps {
  label: string;
  value: number | string;
  helper: string;
  icon: React.ReactNode;
  iconBgClass: string;
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  helper,
  icon,
  iconBgClass,
  onClick,
}: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex w-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-xs transition-all duration-150 hover:border-indigo-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40',
        onClick && 'cursor-pointer'
      )}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105',
            iconBgClass
          )}
        >
          {icon}
        </div>
      </div>
      <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        {value}
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{helper}</p>
    </button>
  );
}

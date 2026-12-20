import { FlaskConical } from 'lucide-react';
import { cn } from '../../utils/cn';

interface MockModeBannerProps {
  label?: string;
  description: string;
  className?: string;
}

export function MockModeBanner({
  label = 'Simulated Mode',
  description,
  className,
}: MockModeBannerProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200/70 bg-indigo-50/70 px-3.5 py-2 text-xs text-indigo-800 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-200',
        className
      )}
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600/10 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
        <FlaskConical className="h-3.5 w-3.5" />
        {label}
      </span>
      <span className="text-indigo-700/90 dark:text-indigo-200/85">{description}</span>
    </div>
  );
}

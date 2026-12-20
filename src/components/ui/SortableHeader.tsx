import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { SortDirection } from '../../types';

interface SortableHeaderProps {
  label: string;
  sortDirection: SortDirection;
  onSort: () => void;
  className?: string;
}

export function SortableHeader({
  label,
  sortDirection,
  onSort,
  className,
}: SortableHeaderProps) {
  return (
    <button
      onClick={onSort}
      className={cn(
        'flex items-center gap-1 font-medium text-xs uppercase tracking-wider',
        'text-text-dim hover:text-text',
        'transition-smooth cursor-pointer select-none whitespace-nowrap outline-none focus:outline-none focus:ring-0',
        className,
      )}
    >
      {label}
      {sortDirection === 'asc' && <ArrowUp size={14} className="text-gold" />}
      {sortDirection === 'desc' && <ArrowDown size={14} className="text-gold" />}
      {!sortDirection && <ArrowUpDown size={14} className="opacity-40" />}
    </button>
  );
}

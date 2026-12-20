import { Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className,
  id = 'search-input',
}: SearchInputProps) {
  return (
    <div className={cn('relative w-full min-w-0', className)}>
      <Search
        size={15}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-text-dim pointer-events-none"
      />
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'w-full h-9 sm:h-10 pl-9 pr-8 rounded-lg border text-xs sm:text-sm transition-smooth',
          'bg-surface',
          'border-border',
          'text-text',
          'placeholder:text-text-dim',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus:border-transparent',
        )}
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-dim hover:text-text-dim dark:hover:text-text-dim cursor-pointer"
          aria-label="Clear search"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

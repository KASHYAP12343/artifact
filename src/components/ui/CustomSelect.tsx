import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  buttonLabel?: string;
  color?: string; // Hex code or CSS class for the dot
}

interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select...',
  className,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full min-w-0 text-left', className)}
      id={id}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'w-full h-9 sm:h-10 flex items-center justify-between gap-1.5 px-2.5 sm:px-3 text-xs sm:text-sm font-medium rounded-lg border transition-all cursor-pointer select-none overflow-hidden',
          'bg-surface text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
          isOpen
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-border hover:bg-surface-2'
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          {/* Status Dot */}
          <span
            className={cn(
              'w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0',
              selectedOption?.color || 'bg-text-dim'
            )}
          />
          <span className="truncate">{selectedOption?.buttonLabel || selectedOption?.label || placeholder}</span>
        </div>
        <ChevronDown
          size={14}
          className={cn(
            'text-text-dim transition-transform duration-200 shrink-0 ml-1',
            isOpen && 'transform rotate-180'
          )}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={cn(
            'absolute left-0 z-50 mt-1.5 w-full min-w-[130px] origin-top-left rounded-lg border bg-surface shadow-lg dark:shadow-black/40 border-border focus:outline-none overflow-hidden animate-in fade-in slide-in-from-top-1 duration-100'
          )}
          role="listbox"
        >
          <div className="max-h-60 overflow-y-auto">
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors text-left cursor-pointer',
                    isSelected
                      ? 'bg-surface-2 text-text font-semibold'
                      : 'text-text-dim hover:bg-surface-2'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'w-2.5 h-2.5 rounded-full shrink-0',
                        option.color || 'bg-text-dim'
                      )}
                    />
                    <span className="truncate">{option.label}</span>
                  </div>
                  {isSelected && (
                    <Check size={16} className="text-text shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

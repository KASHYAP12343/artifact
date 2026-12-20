import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelClassName?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, labelClassName, error, helperText, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className={cn('text-sm font-medium text-text-dim', labelClassName)}
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'w-full px-3 py-2 rounded-lg border text-sm transition-smooth',
            'bg-surface',
            'border-border',
            'text-text',
            'placeholder:text-text-dim',
            'focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            error && 'border-loss focus:ring-loss',
            className,
          )}
          {...props}
        />
        {error && (
          <p className="text-xs text-loss">{error}</p>
        )}
        {helperText && !error && (
          <p className="text-xs text-text-dim">{helperText}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';

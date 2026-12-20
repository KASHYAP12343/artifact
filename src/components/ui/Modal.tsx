import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: ReactNode;
}

export function Modal({ isOpen, onClose, title, children, size = 'md', footer }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleEscape);
    }
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-4 modal-overlay-enter"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Overlay backdrop */}
      <div
        className="absolute inset-0 bg-[#16231B]/40 dark:bg-[#050B08]/80 cursor-pointer"
        onClick={onClose}
      />

      {/* Modal content — full-width sheet on mobile, centered card on desktop */}
      <div
        className={cn(
          'relative w-full bg-surface shadow-2xl modal-content-enter',
          'flex flex-col',
          // Mobile: bottom sheet style, max ~90dvh to keep footer above nav
          'rounded-t-2xl max-h-[90dvh]',
          // Desktop: centered card with rounded corners everywhere
          'sm:rounded-2xl mx-0 sm:mx-4',
          sizes[size],
        )}
        style={{ backgroundColor: 'var(--surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — always visible */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 className="text-lg font-semibold text-text">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-dim hover:text-text-dim hover:bg-surface-2 dark:hover:text-text-dim dark:hover:bg-surface transition-smooth cursor-pointer"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4">
          {children}
        </div>

        {/* Footer — always visible, safe-area aware */}
        {footer && (
          <div
            className="px-6 pt-4 border-t border-border flex items-center justify-end gap-3 shrink-0"
            style={{
              backgroundColor: 'var(--surface)',
              paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

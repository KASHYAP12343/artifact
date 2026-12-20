/**
 * PortalSelect — A portal-based dropdown that:
 *  • Renders in a fixed-position portal so no ancestor overflow can clip it
 *  • Sized from trigger: minWidth = rect.width, width = max-content, maxWidth = min(320px, viewport - 16px)
 *  • Shifts left if overflowing viewport right edge
 *  • Supports single-open via external isOpen / onOpenChange props
 *  • Closes on outside click, Escape, scroll, blur, and option select
 *  • Flips upward when not enough space below; scrolls internally (maxHeight ~280px)
 *  • Full keyboard navigation (ArrowUp/Down, Enter, Escape)
 *  • ARIA listbox semantics
 */

import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface PortalSelectOption {
  value: string;
  label: string;
  /** Extra CSS class on this option row */
  className?: string;
}

interface PortalSelectProps {
  /** Currently selected value (pass empty string / null for "none") */
  value: string | null;
  /** Display label for the trigger button */
  displayLabel: string;
  options: PortalSelectOption[];
  onChange: (value: string | null, option: PortalSelectOption | null) => void;
  /** Externally controlled open state */
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** If true, render as a static non-interactive label */
  locked?: boolean;
  lockedLabel?: string;
  /** Extra class on the trigger button */
  triggerClassName?: string;
  /** Optional minimum width for the dropdown menu */
  menuMinWidth?: number;
  /** Whether to show the "— None —" option at the top */
  showNone?: boolean;
}

const MAX_MENU_HEIGHT = 280;
const FLIP_MARGIN = 16;
const GAP = 4;

export function PortalSelect({
  value,
  displayLabel,
  options,
  onChange,
  isOpen,
  onOpenChange,
  locked = false,
  lockedLabel,
  triggerClassName,
  menuMinWidth,
  showNone = false,
}: PortalSelectProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    minWidth: number;
    maxWidth: number;
    maxHeight: number;
    flipped: boolean;
  } | null>(null);
  const [focusIdx, setFocusIdx] = useState(-1);

  // All selectable items (including "None" if enabled)
  const allOptions: (PortalSelectOption & { isNone?: boolean })[] = [];
  if (showNone) {
    allOptions.push({ value: '__none__', label: '— None —', isNone: true, className: 'text-text-dim' });
  }
  allOptions.push(...options);

  // ── Layout & Positioning (compute before browser paint) ────────────────────
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const maxWidth = Math.min(320, Math.max(120, viewportWidth - 16));
    const effectiveMinWidth = menuMinWidth ? Math.max(rect.width, menuMinWidth) : rect.width;
    const minWidth = Math.min(effectiveMinWidth, maxWidth);

    const spaceBelow = viewportHeight - rect.bottom - FLIP_MARGIN;
    const spaceAbove = rect.top - FLIP_MARGIN;
    const flipped = spaceBelow < 160 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(MAX_MENU_HEIGHT, Math.max(100, flipped ? spaceAbove : spaceBelow));

    // Measure existing menu width if already rendered, or estimate
    const currentMenuWidth = menuRef.current
      ? Math.min(maxWidth, Math.max(minWidth, menuRef.current.offsetWidth))
      : minWidth;

    let left = rect.left;
    if (left + currentMenuWidth > viewportWidth - 8) {
      left = Math.max(8, viewportWidth - currentMenuWidth - 8);
    }
    if (left < 8) {
      left = 8;
    }

    setPos({
      top: flipped ? undefined : rect.bottom + GAP,
      bottom: flipped ? viewportHeight - rect.top + GAP : undefined,
      left,
      minWidth,
      maxWidth,
      maxHeight,
      flipped,
    });
  }, [menuMinWidth]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setPos(null);
      setFocusIdx(-1);
      return;
    }

    updatePosition();
    // Re-verify position once menuRef attaches and renders
    const rafId = requestAnimationFrame(updatePosition);

    const onResize = () => updatePosition();
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen, updatePosition]);

  // ── Effects for Dismissal & Keyboard (only when open) ─────────────────────
  useEffect(() => {
    if (!isOpen) return;

    // Close on Escape
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        triggerRef.current?.focus();
      }
    };

    // Close on outside click (pointerdown captures both mouse and touch)
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return; // click inside trigger or menu — don't close
      }
      onOpenChange(false);
    };

    // Close on scroll of any container outside the menu (reposition if scrolling inside table)
    const onScroll = (e: Event) => {
      if (menuRef.current && (menuRef.current === e.target || menuRef.current.contains(e.target as Node))) {
        return; // internal scrolling inside the options list
      }
      // If scroll is inside the table or trigger's container, reposition instead of closing
      if (triggerRef.current && (e.target as Node)?.contains?.(triggerRef.current)) {
        updatePosition();
        return;
      }
      onOpenChange(false);
    };

    // Close on window blur (switching tabs)
    const onBlur = () => {
      onOpenChange(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('blur', onBlur);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [isOpen, onOpenChange]);

  // ── Keyboard navigation inside menu ───────────────────────────────────────
  const handleTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        onOpenChange(true);
      }
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenChange(!isOpen);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusIdx((prev) => Math.min(prev + 1, allOptions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && focusIdx >= 0 && focusIdx < allOptions.length) {
      e.preventDefault();
      const opt = allOptions[focusIdx];
      if (opt) {
        if (opt.isNone) {
          onChange(null, null);
        } else {
          onChange(opt.value, opt);
        }
        onOpenChange(false);
        triggerRef.current?.focus();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onOpenChange(false);
      triggerRef.current?.focus();
    }
  };

  // ── Locked (read-only) state ──────────────────────────────────────────────
  if (locked) {
    return (
      <span
        className="text-xs text-text-dim px-2 py-1 rounded bg-base/50 border border-border/50 truncate max-w-[130px] block"
        title="Locked after listing date"
      >
        {lockedLabel || displayLabel}
      </span>
    );
  }

  // ── Trigger ───────────────────────────────────────────────────────────────
  const handleTriggerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenChange(!isOpen);
  };

  return (
    <>
      <button
        ref={triggerRef}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={cn(
          'flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-base text-xs text-text hover:border-gold/40 transition truncate',
          triggerClassName,
        )}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          size={11}
          className={cn('text-text-dim shrink-0 transition-transform', isOpen && 'rotate-180')}
        />
      </button>

      {/* Portal menu */}
      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            tabIndex={-1}
            onKeyDown={handleMenuKeyDown}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[9999] bg-surface border border-border rounded-xl shadow-2xl p-1 overflow-y-auto overscroll-contain"
            style={{
              position: 'fixed',
              zIndex: 9999,
              backgroundColor: 'var(--surface)',
              width: 'max-content',
              minWidth: pos ? `${pos.minWidth}px` : undefined,
              maxWidth: pos ? `${pos.maxWidth}px` : '320px',
              maxHeight: pos ? `${pos.maxHeight}px` : `${MAX_MENU_HEIGHT}px`,
              top: pos?.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos?.bottom !== undefined ? `${pos.bottom}px` : undefined,
              left: pos ? `${pos.left}px` : '-9999px',
              visibility: pos ? 'visible' : 'hidden',
              boxSizing: 'border-box',
            }}
          >
            {allOptions.map((opt, idx) => {
              const isSelected = opt.isNone ? value === null : opt.value === value;
              const isFocused = idx === focusIdx;
              return (
                <button
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  className={cn(
                    'text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-base transition block truncate',
                    isSelected && 'text-gold font-semibold',
                    isFocused && 'bg-base ring-1 ring-gold/30',
                    opt.className,
                  )}
                  style={{
                    width: '100%',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    boxSizing: 'border-box',
                  }}
                  onMouseEnter={() => setFocusIdx(idx)}
                  onClick={() => {
                    if (opt.isNone) {
                      onChange(null, null);
                    } else {
                      onChange(opt.value, opt);
                    }
                    onOpenChange(false);
                    triggerRef.current?.focus();
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}
            {allOptions.length === 0 && (
              <p className="text-center text-text-dim text-xs py-3">No options</p>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

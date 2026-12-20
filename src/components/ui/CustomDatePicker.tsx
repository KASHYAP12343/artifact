import { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CustomDatePickerProps {
  id?: string;
  value: string; // Format: YYYY-MM-DD
  onChange: (value: string) => void;
  label?: string;
  className?: string;
  align?: 'left' | 'right';
}

const CALENDAR_WIDTH = 290;
const CALENDAR_HEIGHT = 285;
const GAP = 6;
const MARGIN = 12;

export function CustomDatePicker({ id, value, onChange, label, className, align }: CustomDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months'>('days');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const [pos, setPos] = useState<{
    top: number;
    left: number;
    flipped: boolean;
  } | null>(null);

  // Parse selected date or null
  const selectedDate = useMemo(() => {
    if (value) {
      const parts = value.split('-');
      if (parts.length === 3) {
        return new Date(parseInt(parts[0]!, 10), parseInt(parts[1]!, 10) - 1, parseInt(parts[2]!, 10));
      }
    }
    return null;
  }, [value]);

  const today = useMemo(() => new Date(), []);

  // Calendar navigation state
  const [currentYear, setCurrentYear] = useState(() => (selectedDate ?? today).getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => (selectedDate ?? today).getMonth()); // 0-indexed

  // Check available vertical and horizontal space in the viewport
  const updatePlacement = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const spaceBelow = viewportHeight - rect.bottom - MARGIN;
    const spaceAbove = rect.top - MARGIN;

    let top = rect.bottom + GAP;
    let flipped = false;

    if (spaceBelow < CALENDAR_HEIGHT && spaceAbove > spaceBelow) {
      top = rect.top - CALENDAR_HEIGHT - GAP;
      flipped = true;
      if (top < MARGIN) top = MARGIN;
    } else {
      if (top + CALENDAR_HEIGHT > viewportHeight - MARGIN) {
        top = Math.max(MARGIN, viewportHeight - CALENDAR_HEIGHT - MARGIN);
      }
    }

    let left = rect.left;
    if (align === 'right') {
      left = rect.right - CALENDAR_WIDTH;
    }

    // Keep within horizontal bounds of viewport
    if (left + CALENDAR_WIDTH > viewportWidth - MARGIN) {
      left = viewportWidth - CALENDAR_WIDTH - MARGIN;
    }
    if (left < MARGIN) {
      left = MARGIN;
    }

    setPos({ top, left, flipped });
  }, [align]);

  // Sync calendar navigation and placement when opened
  useEffect(() => {
    if (isOpen) {
      const target = selectedDate ?? today;
      setCurrentYear(target.getFullYear());
      setCurrentMonth(target.getMonth());
      setViewMode('days');
    }
  }, [isOpen, selectedDate, today]);

  useLayoutEffect(() => {
    if (isOpen) {
      updatePlacement();
    }
  }, [isOpen, updatePlacement]);

  // Outside click, Escape, and scroll/resize listeners
  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(e: PointerEvent | MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePlacement);
    window.addEventListener('scroll', updatePlacement, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePlacement);
      window.removeEventListener('scroll', updatePlacement, true);
    };
  }, [isOpen, updatePlacement]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const shortMonthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  // Helper to format date object to YYYY-MM-DD
  const formatDateString = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  // Generate calendar days grid (Monday to Friday only, only weeks needed for this month)
  const calendarCells = useMemo(() => {
    const cells = [];
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
    const firstDayIndex = (firstDayOfMonth.getDay() + 6) % 7;
    const startDate = new Date(currentYear, currentMonth, 1 - firstDayIndex);
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);

    let currentDate = new Date(startDate);
    while (true) {
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const d = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + dayOffset);
        const dayOfWeek = d.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Mon-Fri
          cells.push({
            day: d.getDate(),
            month: d.getMonth(),
            year: d.getFullYear(),
            isCurrentMonth: d.getMonth() === currentMonth,
          });
        }
      }

      currentDate.setDate(currentDate.getDate() + 7);
      if (currentDate > lastDayOfMonth) {
        break;
      }
    }

    return cells;
  }, [currentYear, currentMonth]);

  const handlePrev = () => {
    if (viewMode === 'days') {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(prev => prev - 1);
      } else {
        setCurrentMonth(prev => prev - 1);
      }
    } else {
      setCurrentYear(prev => prev - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'days') {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(prev => prev + 1);
      } else {
        setCurrentMonth(prev => prev + 1);
      }
    } else {
      setCurrentYear(prev => prev + 1);
    }
  };

  const handleSelectMonth = (monthIdx: number) => {
    setCurrentMonth(monthIdx);
    setViewMode('days');
  };

  const handleSelectDate = (year: number, month: number, day: number) => {
    const d = new Date(year, month, day);
    onChange(formatDateString(d));
    setIsOpen(false);
  };

  return (
    <div className={cn("relative w-full", className)}>
      {label && (
        <label className="block text-xs font-bold text-text-dim mb-1.5 uppercase tracking-wide">
          {label}
        </label>
      )}
      <div className="relative">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "w-full flex items-center justify-between px-4 py-2.5 bg-surface border border-border rounded-xl text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-gold cursor-pointer",
            isOpen && "border-gold ring-2 ring-gold/30"
          )}
        >
          <span
            className={cn(
              value
                ? "text-text"
                : "text-text-dim font-normal"
            )}
          >
            {value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Select Date'}
          </span>
          <Calendar size={16} className="text-text-dim" />
        </button>
      </div>

      {/* Portaled Date Picker Popup */}
      {isOpen && pos && createPortal(
        <div
          ref={popupRef}
          className={cn(
            "fixed z-[99999] w-[290px] bg-surface text-text border border-border rounded-xl shadow-2xl p-3 animate-in fade-in duration-150",
            pos.flipped ? "slide-in-from-bottom-2" : "slide-in-from-top-2"
          )}
          style={{
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            backgroundColor: 'var(--surface)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            {/* Left arrow */}
            <button
              type="button"
              onClick={handlePrev}
              className="p-1 rounded-lg text-text-dim hover:text-text hover:bg-base transition-smooth cursor-pointer"
              title={viewMode === 'days' ? "Previous Month" : "Previous Year"}
            >
              <ChevronLeft size={16} />
            </button>
            
            {/* Clickable Month/Year Header */}
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'days' ? 'months' : 'days')}
              className="font-bold text-xs select-none tracking-wide text-text hover:text-gold transition-colors px-2 py-0.5 rounded-lg hover:bg-base cursor-pointer"
            >
              {viewMode === 'days' ? `${monthNames[currentMonth]} ${currentYear}` : `${currentYear}`}
            </button>

            {/* Right arrow */}
            <button
              type="button"
              onClick={handleNext}
              className="p-1 rounded-lg text-text-dim hover:text-text hover:bg-base transition-smooth cursor-pointer"
              title={viewMode === 'days' ? "Next Month" : "Next Year"}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {viewMode === 'days' ? (
            <>
              {/* Weekday Labels Header (Mon-Fri only) */}
              <div className="grid grid-cols-5 gap-1 text-center mb-1">
                {['MO', 'TU', 'WE', 'TH', 'FR'].map((day) => (
                  <span 
                    key={day} 
                    className="text-[9px] font-bold tracking-wider text-text-dim py-0.5"
                  >
                    {day}
                  </span>
                ))}
              </div>

              {/* Days Grid (Mon-Fri only) */}
              <div className="grid grid-cols-5 gap-1 text-center">
                {calendarCells.map((cell, idx) => {
                  const isSelected = selectedDate !== null &&
                                    selectedDate.getDate() === cell.day &&
                                    selectedDate.getMonth() === cell.month &&
                                    selectedDate.getFullYear() === cell.year;

                  const isToday = today.getDate() === cell.day &&
                                  today.getMonth() === cell.month &&
                                  today.getFullYear() === cell.year;

                  return (
                    <button
                      key={`${cell.year}-${cell.month}-${cell.day}-${idx}`}
                      type="button"
                      onClick={() => handleSelectDate(cell.year, cell.month, cell.day)}
                      className={cn(
                        "h-[30px] w-full rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer",
                        cell.isCurrentMonth 
                          ? "text-text hover:bg-base"
                          : "text-text-dim/60 hover:bg-base",
                        isToday && !isSelected && "ring-2 ring-gold/50 ring-inset",
                        isSelected && "bg-gold text-surface ring-2 ring-gold shadow-[0_0_12px_rgba(232,197,107,0.4)] font-bold hover:bg-gold hover:text-surface"
                      )}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Month Picker Grid View (12 Months of selected year) */
            <div className="grid grid-cols-3 gap-2 py-1">
              {shortMonthNames.map((name, idx) => {
                const isSelectedMonth = currentMonth === idx;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleSelectMonth(idx)}
                    className={cn(
                      "py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border",
                      isSelectedMonth
                        ? "bg-gold border-gold text-surface font-bold shadow-md shadow-gold/20"
                        : "bg-base border-border text-text-dim hover:bg-gold/15 hover:text-gold hover:border-gold/50"
                    )}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}

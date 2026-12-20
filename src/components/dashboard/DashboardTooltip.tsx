import React, {
  useRef,
  useLayoutEffect,
  useEffect,
  useCallback,
  useSyncExternalStore,
} from 'react';
import { cn } from '../../lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// 1. Global Single-Tooltip Store (at most ONE tooltip open across dashboard)
// ─────────────────────────────────────────────────────────────────────────────

interface GlobalTooltipState {
  ownerId: string | null;
  targetKey: string | null;
  isOpen: boolean;
  pointerType: string;
  lastClientX: number | null;
  lastClientY: number | null;
}

let globalState: GlobalTooltipState = {
  ownerId: null,
  targetKey: null,
  isOpen: false,
  pointerType: 'mouse',
  lastClientX: null,
  lastClientY: null,
};

const listeners = new Set<() => void>();
const triggerElements = new Map<string, HTMLElement>();
let activeTooltipElement: HTMLElement | null = null;
let openingEventRef: Event | null = null;

function emitChange() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): GlobalTooltipState {
  return globalState;
}

/**
 * Dispatches synthetic mouseout/mouseleave events to a Recharts wrapper
 * so Recharts clears its internal activeTooltipIndex and activeDot state.
 */
function resetRechartsWrapper(triggerEl: HTMLElement | undefined) {
  if (!triggerEl || typeof window === 'undefined') return;
  const wrappers = triggerEl.classList.contains('recharts-wrapper')
    ? [triggerEl]
    : Array.from(triggerEl.querySelectorAll('.recharts-wrapper'));

  wrappers.forEach((wrapper) => {
    wrapper.dispatchEvent(
      new MouseEvent('mouseout', {
        bubbles: true,
        cancelable: true,
        view: window,
        relatedTarget: document.body,
      }),
    );
    wrapper.dispatchEvent(
      new MouseEvent('mouseleave', {
        bubbles: false,
        cancelable: false,
        view: window,
      }),
    );
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Dynamic Document Listeners (attached ONLY while a tooltip is open)
// ─────────────────────────────────────────────────────────────────────────────

let documentListenersAttached = false;

function handleDocumentPointerDown(e: PointerEvent) {
  if (!globalState.isOpen) return;
  // Avoid "open then instantly close" if the same event that opened the tooltip bubbles up
  if (openingEventRef === e) return;

  const target = e.target as Node | null;
  if (!target) {
    closeAllTooltips();
    return;
  }

  // Requirement 6: Tapping the tooltip itself or its trigger element must NOT trigger outside-close
  if (activeTooltipElement && activeTooltipElement.contains(target)) {
    return;
  }

  const currentTriggerEl = globalState.ownerId
    ? triggerElements.get(globalState.ownerId)
    : null;

  if (currentTriggerEl && currentTriggerEl.contains(target)) {
    // For PieChart, only pie sectors are triggers; tapping the center donut hole or corners should close
    if (globalState.ownerId === 'category-pie' && target instanceof Element) {
      const inSector = target.closest('.recharts-pie-sector, .recharts-sector');
      if (!inSector) {
        closeAllTooltips();
      }
    }
    // For DailyProfitCalendar, only day cells with [data-tooltip-trigger] are triggers
    if (globalState.ownerId === 'daily-calendar' && target instanceof Element) {
      const inDayCell = target.closest('[data-tooltip-trigger]');
      if (!inDayCell) {
        closeAllTooltips();
      }
    }
    return;
  }

  closeAllTooltips();
}

function handleDocumentKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && globalState.isOpen) {
    closeAllTooltips();
  }
}

function handleWindowResizeOrRotate() {
  if (globalState.isOpen) {
    closeAllTooltips();
  }
}

function handleVisibilityOrRouteChange() {
  if (globalState.isOpen) {
    closeAllTooltips();
  }
}

function attachDocumentListeners() {
  if (documentListenersAttached || typeof window === 'undefined') return;
  documentListenersAttached = true;

  document.addEventListener('pointerdown', handleDocumentPointerDown, { passive: true });
  document.addEventListener('keydown', handleDocumentKeyDown);
  window.addEventListener('resize', handleWindowResizeOrRotate, { passive: true });
  window.addEventListener('orientationchange', handleWindowResizeOrRotate, { passive: true });
  window.addEventListener('popstate', handleVisibilityOrRouteChange, { passive: true });
  document.addEventListener('visibilitychange', handleVisibilityOrRouteChange);
}

function detachDocumentListeners() {
  if (!documentListenersAttached || typeof window === 'undefined') return;
  documentListenersAttached = false;

  document.removeEventListener('pointerdown', handleDocumentPointerDown);
  document.removeEventListener('keydown', handleDocumentKeyDown);
  window.removeEventListener('resize', handleWindowResizeOrRotate);
  window.removeEventListener('orientationchange', handleWindowResizeOrRotate);
  window.removeEventListener('popstate', handleVisibilityOrRouteChange);
  document.removeEventListener('visibilitychange', handleVisibilityOrRouteChange);
}

export function closeAllTooltips() {
  const prevOwnerId = globalState.ownerId;
  const wasOpen = globalState.isOpen;

  globalState = {
    ...globalState,
    ownerId: null,
    targetKey: null,
    isOpen: false,
  };
  activeTooltipElement = null;
  openingEventRef = null;

  detachDocumentListeners();

  if (prevOwnerId) {
    resetRechartsWrapper(triggerElements.get(prevOwnerId));
  }
  if (wasOpen || prevOwnerId !== null) {
    emitChange();
  }
}

export function openTooltipForOwner(
  ownerId: string,
  targetKey: string | null = null,
  pointerType: string = globalState.pointerType,
  nativeEvent?: Event,
  clientX?: number,
  clientY?: number,
) {
  if (nativeEvent) {
    openingEventRef = nativeEvent;
  }

  const prevOwnerId = globalState.ownerId;
  const changedOwner = prevOwnerId !== null && prevOwnerId !== ownerId;

  globalState = {
    ownerId,
    targetKey: targetKey ?? (changedOwner ? null : globalState.targetKey),
    isOpen: true,
    pointerType,
    lastClientX: clientX !== undefined ? clientX : globalState.lastClientX,
    lastClientY: clientY !== undefined ? clientY : globalState.lastClientY,
  };

  attachDocumentListeners();

  if (changedOwner && prevOwnerId) {
    resetRechartsWrapper(triggerElements.get(prevOwnerId));
  }
  emitChange();
}

export function setActiveTargetKey(ownerId: string, targetKey: string) {
  if (globalState.ownerId !== ownerId || !globalState.isOpen) return;
  if (globalState.targetKey === targetKey) return;
  globalState = {
    ...globalState,
    targetKey,
  };
  emitChange();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Shared Positioning Engine (Auto-flip above/below, section & viewport clamp)
// ─────────────────────────────────────────────────────────────────────────────

const VIEWPORT_MARGIN = 8;
const SECTION_PADDING = 8;
const VERTICAL_GAP = 10;
const ARROW_EDGE_PADDING = 14;

export interface TooltipPlacementResult {
  left: number;
  top: number;
  arrowLeft: number;
  placement: 'top' | 'bottom';
  showArrow: boolean;
  isTargetVisible: boolean;
}

export function computeTooltipPlacement(
  targetRect: DOMRect,
  originRect: DOMRect,
  tooltipWidth: number,
  tooltipHeight: number,
  boundaryRect: DOMRect | null,
  sectionRect: DOMRect | null = null,
  constrainVerticalToSection: boolean = false,
): TooltipPlacementResult {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = document.documentElement.clientHeight || window.innerHeight;

  // Close if the target element itself has scrolled off-screen or out of its scroll container
  const outOfViewport =
    targetRect.bottom < 0 ||
    targetRect.top > vh ||
    targetRect.right < 0 ||
    targetRect.left > vw;

  const outOfBoundary = boundaryRect
    ? targetRect.right < boundaryRect.left ||
      targetRect.left > boundaryRect.right ||
      targetRect.bottom < boundaryRect.top ||
      targetRect.top > boundaryRect.bottom
    : false;

  if (outOfViewport || outOfBoundary) {
    return {
      left: 0,
      top: 0,
      arrowLeft: Math.round(tooltipWidth / 2),
      placement: 'top',
      showArrow: true,
      isTargetVisible: false,
    };
  }

  const targetCenterX = targetRect.left + targetRect.width / 2;

  // Horizontal bounds: stay within both viewport [8px, vw - 8px] AND section card [section.left + 8, section.right - 8]
  let minViewportLeft = VIEWPORT_MARGIN;
  let maxViewportLeft = Math.max(VIEWPORT_MARGIN, vw - VIEWPORT_MARGIN - tooltipWidth);

  if (sectionRect && sectionRect.width >= tooltipWidth + SECTION_PADDING * 2) {
    minViewportLeft = Math.max(minViewportLeft, sectionRect.left + SECTION_PADDING);
    maxViewportLeft = Math.min(maxViewportLeft, sectionRect.right - SECTION_PADDING - tooltipWidth);
  }
  maxViewportLeft = Math.max(minViewportLeft, maxViewportLeft);

  const idealViewportLeft = targetCenterX - tooltipWidth / 2;
  const clampedViewportLeft = Math.max(
    minViewportLeft,
    Math.min(idealViewportLeft, maxViewportLeft),
  );

  const left = Math.round(clampedViewportLeft - originRect.left);

  // Arrow X relative to tooltip card left edge, pointing directly at targetCenterX
  const maxArrowX = Math.max(ARROW_EDGE_PADDING, tooltipWidth - ARROW_EDGE_PADDING);
  const arrowLeft = Math.max(
    ARROW_EDGE_PADDING,
    Math.min(maxArrowX, Math.round(targetCenterX - clampedViewportLeft)),
  );

  // Vertical bounds: prefer ABOVE the target; flip BELOW if not enough space above
  let minViewportTop = VIEWPORT_MARGIN;
  let maxViewportBottom = vh - VIEWPORT_MARGIN;

  if (
    constrainVerticalToSection &&
    sectionRect &&
    sectionRect.height >= tooltipHeight + SECTION_PADDING * 2
  ) {
    minViewportTop = Math.max(minViewportTop, sectionRect.top + SECTION_PADDING);
    maxViewportBottom = Math.min(maxViewportBottom, sectionRect.bottom - SECTION_PADDING);
  }
  const maxViewportTop = Math.max(minViewportTop, maxViewportBottom - tooltipHeight);

  const aboveViewportTop = targetRect.top - tooltipHeight - VERTICAL_GAP;
  const belowViewportTop = targetRect.bottom + VERTICAL_GAP;

  let placement: 'top' | 'bottom' = 'top';
  let chosenViewportTop = aboveViewportTop;

  if (aboveViewportTop >= minViewportTop) {
    placement = 'top';
    chosenViewportTop = Math.min(aboveViewportTop, maxViewportTop);
  } else if (belowViewportTop <= maxViewportTop) {
    placement = 'bottom';
    chosenViewportTop = Math.max(minViewportTop, belowViewportTop);
  } else {
    const roomAbove = targetRect.top - minViewportTop;
    const roomBelow = maxViewportBottom - targetRect.bottom;
    if (roomBelow > roomAbove) {
      placement = 'bottom';
      chosenViewportTop = Math.max(minViewportTop, Math.min(belowViewportTop, maxViewportTop));
    } else {
      placement = 'top';
      chosenViewportTop = Math.max(minViewportTop, Math.min(aboveViewportTop, maxViewportTop));
    }
  }

  // Hide arrow only if vertical clamping caused the tooltip card to overlap the target point
  const showArrow =
    placement === 'top'
      ? chosenViewportTop + tooltipHeight <= targetRect.top + 2
      : chosenViewportTop >= targetRect.bottom - 2;

  // Anchor relative to originRect so scrolling moves the tooltip WITH the target
  const top = Math.round(chosenViewportTop - originRect.top);

  return {
    left,
    top,
    arrowLeft,
    placement,
    showArrow,
    isTargetVisible: true,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Reusable Hook: useTooltipOwner(ownerId)
// ─────────────────────────────────────────────────────────────────────────────

export function useTooltipOwner(ownerId: string) {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const preTapKeyRef = useRef<string | null>(null);
  const wasOpenBeforeTapRef = useRef<boolean>(false);
  const tapTimerRef = useRef<number | null>(null);

  const isOwnerActive = state.isOpen && state.ownerId === ownerId;

  const setTriggerRef = useCallback(
    (node: HTMLDivElement | null) => {
      triggerRef.current = node;
      if (node) {
        triggerElements.set(ownerId, node);
      } else {
        triggerElements.delete(ownerId);
      }
    },
    [ownerId],
  );

  // Clean up on unmount (e.g. route change / tab switch between UPI IDs, Dashboard, IPOs, TPINs)
  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
      triggerElements.delete(ownerId);
      if (globalState.ownerId === ownerId) {
        closeAllTooltips();
      }
    };
  }, [ownerId]);

  const handlePointerDownCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pType = e.pointerType || 'mouse';
      const target = e.target as Element | null;

      // For PieChart, ignore/close if tapping outside a pie sector (e.g. center donut hole)
      if (ownerId === 'category-pie' && target) {
        const inSector = target.closest('.recharts-pie-sector, .recharts-sector');
        if (!inSector) {
          closeAllTooltips();
          return;
        }
      }

      const currentlyOpenOnThis =
        globalState.isOpen && globalState.ownerId === ownerId;

      wasOpenBeforeTapRef.current = currentlyOpenOnThis;
      preTapKeyRef.current = currentlyOpenOnThis ? globalState.targetKey : null;

      openTooltipForOwner(
        ownerId,
        currentlyOpenOnThis ? globalState.targetKey : null,
        pType,
        e.nativeEvent,
        e.clientX,
        e.clientY,
      );
    },
    [ownerId],
  );

  const handlePointerUpCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pType = e.pointerType || 'mouse';
      if (pType === 'mouse') return;

      // On touch/pen: if this chart already had a tooltip open before this tap,
      // wait briefly for Recharts' click/touch handler to update targetKey.
      // If targetKey did NOT change (user tapped the exact same bar/point or empty chart background),
      // toggle the tooltip closed!
      if (wasOpenBeforeTapRef.current) {
        const keyBeforeTap = preTapKeyRef.current;
        if (tapTimerRef.current !== null) {
          window.clearTimeout(tapTimerRef.current);
        }
        tapTimerRef.current = window.setTimeout(() => {
          if (
            globalState.isOpen &&
            globalState.ownerId === ownerId &&
            globalState.targetKey === keyBeforeTap
          ) {
            closeAllTooltips();
          }
          wasOpenBeforeTapRef.current = false;
          preTapKeyRef.current = null;
        }, 65);
      }
    },
    [ownerId],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      globalState.lastClientX = e.clientX;
      globalState.lastClientY = e.clientY;
      if (e.pointerType === 'mouse') {
        if (!globalState.isOpen || globalState.ownerId !== ownerId) {
          openTooltipForOwner(ownerId, null, 'mouse', undefined, e.clientX, e.clientY);
        }
      }
    },
    [ownerId],
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && globalState.ownerId === ownerId) {
        closeAllTooltips();
      }
    },
    [ownerId],
  );

  /**
   * Optional callback for Recharts <BarChart onClick={handleChartClick}> / <AreaChart onClick={handleChartClick}>
   * so clicking/tapping empty chart background (axes/margins where activePayload is empty) immediately closes the tooltip.
   */
  const handleRechartsClick = useCallback(
    (chartState: any) => {
      if (!chartState || !chartState.activePayload || chartState.activePayload.length === 0) {
        closeAllTooltips();
      }
    },
    [],
  );

  const triggerProps = {
    ref: setTriggerRef,
    'data-tooltip-owner': ownerId,
    onPointerDownCapture: handlePointerDownCapture,
    onPointerUpCapture: handlePointerUpCapture,
    onPointerMove: handlePointerMove,
    onPointerLeave: handlePointerLeave,
    className: cn('relative', isOwnerActive ? 'z-30' : 'z-0'),
  };

  return {
    isOwnerActive,
    activeTargetKey: isOwnerActive ? state.targetKey : null,
    pointerType: state.pointerType,
    /** Attach to the chart wrapper around ResponsiveContainer */
    triggerProps,
    /** Alias for backwards compatibility */
    containerProps: triggerProps,
    /** Pass to Recharts <Tooltip active={rechartsActiveProp} /> so closed tooltips are hidden in Recharts too */
    rechartsActiveProp: isOwnerActive ? undefined : (false as const),
    handleRechartsClick,
    openTooltip: (targetKey: string, pointerType = 'mouse', nativeEvent?: Event) =>
      openTooltipForOwner(ownerId, targetKey, pointerType, nativeEvent),
    closeTooltip: closeAllTooltips,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Shared Visual Components (<DashboardTooltipCard>, <AnchoredTooltip>, etc.)
// ─────────────────────────────────────────────────────────────────────────────

interface DashboardTooltipCardProps {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  ownerId?: string;
  targetKey?: string;
  coordinate?: { x?: number; y?: number };
  disableAutoPosition?: boolean;
}

export function DashboardTooltipCard({
  className,
  style,
  children,
  ownerId,
  targetKey,
  coordinate,
  disableAutoPosition = false,
}: DashboardTooltipCardProps) {
  const globalTooltip = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const anchorRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const isAllowedToShow =
    disableAutoPosition ||
    !ownerId ||
    (globalTooltip.isOpen && globalTooltip.ownerId === ownerId);

  const setCardRef = useCallback((node: HTMLDivElement | null) => {
    cardRef.current = node;
    if (node) {
      activeTooltipElement = node;
    } else if (activeTooltipElement === cardRef.current) {
      activeTooltipElement = null;
    }
  }, []);

  // Sync current targetKey with global store when open
  useLayoutEffect(() => {
    if (isAllowedToShow && ownerId && targetKey !== undefined) {
      setActiveTargetKey(ownerId, targetKey);
    }
  }, [isAllowedToShow, ownerId, targetKey]);

  const coordX = coordinate?.x;
  const coordY = coordinate?.y;

  const updatePosition = useCallback(() => {
    if (disableAutoPosition || !isAllowedToShow) return;
    const anchorEl = anchorRef.current;
    const cardEl = cardRef.current;
    const arrowEl = arrowRef.current;
    if (!anchorEl || !cardEl) return;

    const anchorRect = anchorEl.getBoundingClientRect();
    const width = cardEl.offsetWidth;
    const height = cardEl.offsetHeight;
    if (width === 0 || height === 0) return;

    const chartWrapper = anchorEl.closest('.recharts-wrapper') as HTMLElement | null;
    const sectionCard = anchorEl.closest('.bg-surface') as HTMLElement | null;
    const chartRect = chartWrapper ? chartWrapper.getBoundingClientRect() : anchorRect;
    const sectionRect = sectionCard ? sectionCard.getBoundingClientRect() : chartRect;

    let targetRect: DOMRect | null = null;

    // 1. For CumulativeChart, if an active dot circle is rendered on the curve, anchor directly to it
    if (ownerId === 'cumulative-profit' && chartWrapper) {
      const activeDot = chartWrapper.querySelector('.recharts-active-dot circle');
      if (activeDot) {
        const dotRect = activeDot.getBoundingClientRect();
        if (dotRect.width > 0 && dotRect.height > 0) {
          targetRect = dotRect;
        }
      }
    }

    // 2. Use Recharts' dynamic active coordinate (for BarChart, AreaChart, PieChart)
    if (
      !targetRect &&
      typeof coordX === 'number' &&
      typeof coordY === 'number' &&
      (coordX > 0 || coordY > 0)
    ) {
      const targetX = chartRect.left + coordX;
      const targetY = chartRect.top + coordY;
      targetRect = new DOMRect(targetX - 6, targetY - 6, 12, 12);
    }

    // 3. Fallback to latest pointer coordinates inside the chart
    if (
      !targetRect &&
      globalState.lastClientX !== null &&
      globalState.lastClientY !== null
    ) {
      const clampedX = Math.max(chartRect.left, Math.min(globalState.lastClientX, chartRect.right));
      const clampedY = Math.max(chartRect.top, Math.min(globalState.lastClientY, chartRect.bottom));
      targetRect = new DOMRect(clampedX - 6, clampedY - 6, 12, 12);
    }

    // 4. Final fallback to chart center
    if (!targetRect) {
      targetRect = new DOMRect(
        chartRect.left + chartRect.width / 2 - 6,
        chartRect.top + chartRect.height / 2 - 6,
        12,
        12,
      );
    }

    const result = computeTooltipPlacement(
      targetRect,
      anchorRect,
      width,
      height,
      chartRect,
      sectionRect,
      true,
    );

    if (!result.isTargetVisible) {
      closeAllTooltips();
      return;
    }

    cardEl.style.left = `${result.left}px`;
    cardEl.style.top = `${result.top}px`;

    if (arrowEl) {
      arrowEl.style.left = `${result.arrowLeft}px`;
      arrowEl.style.display = result.showArrow ? 'block' : 'none';
      arrowEl.setAttribute('data-placement', result.placement);
    }
  }, [disableAutoPosition, isAllowedToShow, ownerId, coordX, coordY]);

  const scheduleUpdate = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      updatePosition();
    });
  }, [updatePosition]);

  useLayoutEffect(() => {
    if (disableAutoPosition || !isAllowedToShow) return;
    updatePosition();

    const anchorEl = anchorRef.current;
    const cardEl = cardRef.current;
    if (!anchorEl || !cardEl) return;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updatePosition);
      ro.observe(cardEl);
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true, capture: true });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      ro?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate, true);
    };
  }, [
    disableAutoPosition,
    isAllowedToShow,
    updatePosition,
    scheduleUpdate,
    children,
    targetKey,
    coordX,
    coordY,
  ]);

  if (!isAllowedToShow) return null;

  if (disableAutoPosition) {
    return (
      <div
        ref={setCardRef}
        className={cn(
          'dashboard-tooltip-card p-3 rounded-xl border border-slate-200/90 shadow-lg text-left pointer-events-none',
          className,
        )}
        style={{
          backgroundColor: '#FFFFFF',
          ...style,
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={anchorRef}
      className="relative w-0 h-0 overflow-visible pointer-events-none z-[100]"
    >
      <div
        ref={setCardRef}
        role="tooltip"
        className={cn(
          'dashboard-tooltip-card p-3 rounded-xl border border-slate-200/90 shadow-lg text-left pointer-events-none',
          className,
        )}
        style={{
          backgroundColor: '#FFFFFF',
          position: 'absolute',
          left: 0,
          top: 0,
          ...style,
        }}
      >
        {children}
        <div
          ref={arrowRef}
          data-placement="top"
          className="dashboard-tooltip-arrow"
        />
      </div>
    </div>
  );
}

/**
 * Element-anchored tooltip for DOM elements (e.g. DailyProfitCalendar day cells).
 * Renders inside a `position: relative` container and anchors directly to `targetEl`
 * so it scrolls naturally with the card and never floats at fixed screen coordinates.
 */
interface AnchoredTooltipProps {
  ownerId: string;
  targetEl: HTMLElement | null;
  targetKey: string | null;
  scrollContainerEl?: HTMLElement | null;
  children: React.ReactNode;
  className?: string;
}

export function AnchoredTooltip({
  ownerId,
  targetEl,
  targetKey,
  scrollContainerEl,
  children,
  className,
}: AnchoredTooltipProps) {
  const globalTooltip = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const originRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const isVisible =
    Boolean(targetEl) &&
    Boolean(targetKey) &&
    globalTooltip.isOpen &&
    globalTooltip.ownerId === ownerId &&
    globalTooltip.targetKey === targetKey;

  const setCardRef = useCallback((node: HTMLDivElement | null) => {
    cardRef.current = node;
    if (node) {
      activeTooltipElement = node;
    } else if (activeTooltipElement === cardRef.current) {
      activeTooltipElement = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    if (!isVisible || !targetEl) return;
    const originEl = originRef.current;
    const cardEl = cardRef.current;
    const arrowEl = arrowRef.current;
    if (!originEl || !cardEl) return;

    const targetRect = targetEl.getBoundingClientRect();
    const originRect = originEl.getBoundingClientRect();
    const width = cardEl.offsetWidth;
    const height = cardEl.offsetHeight;
    if (width === 0 || height === 0) return;

    const boundaryRect = scrollContainerEl
      ? scrollContainerEl.getBoundingClientRect()
      : null;
    const sectionCard = originEl.closest('.bg-surface') as HTMLElement | null;
    const sectionRect = sectionCard ? sectionCard.getBoundingClientRect() : null;

    const result = computeTooltipPlacement(
      targetRect,
      originRect,
      width,
      height,
      boundaryRect,
      sectionRect,
      false,
    );

    if (!result.isTargetVisible) {
      closeAllTooltips();
      return;
    }

    cardEl.style.left = `${result.left}px`;
    cardEl.style.top = `${result.top}px`;

    if (arrowEl) {
      arrowEl.style.left = `${result.arrowLeft}px`;
      arrowEl.style.display = result.showArrow ? 'block' : 'none';
      arrowEl.setAttribute('data-placement', result.placement);
    }
  }, [isVisible, targetEl, scrollContainerEl]);

  const scheduleUpdate = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      updatePosition();
    });
  }, [updatePosition]);

  useLayoutEffect(() => {
    if (!isVisible) return;
    updatePosition();

    const cardEl = cardRef.current;
    let ro: ResizeObserver | null = null;
    if (cardEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updatePosition);
      ro.observe(cardEl);
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true, capture: true });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      ro?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate, true);
    };
  }, [isVisible, updatePosition, scheduleUpdate, targetEl, targetKey, children]);

  if (!isVisible) return null;

  return (
    <div
      ref={originRef}
      className="absolute top-0 left-0 w-0 h-0 overflow-visible pointer-events-none z-[100]"
    >
      <div
        ref={setCardRef}
        role="tooltip"
        className={cn(
          'dashboard-tooltip-card p-3 rounded-xl border border-slate-200/90 shadow-lg text-left pointer-events-none',
          className,
        )}
        style={{
          backgroundColor: '#FFFFFF',
          position: 'absolute',
          left: 0,
          top: 0,
        }}
      >
        {children}
        <div
          ref={arrowRef}
          data-placement="top"
          className="dashboard-tooltip-arrow"
        />
      </div>
    </div>
  );
}

interface DashboardTooltipTitleProps {
  children: React.ReactNode;
  className?: string;
}

export function DashboardTooltipTitle({ children, className }: DashboardTooltipTitleProps) {
  return (
    <p
      className={cn('text-xs font-bold uppercase tracking-wider mb-1 leading-tight break-words', className)}
      style={{ color: '#0F172A' }}
    >
      {children}
    </p>
  );
}

interface DashboardTooltipValueProps {
  label: string;
  valueStr: string;
  isProfit?: boolean | null;
  className?: string;
}

export function DashboardTooltipValue({
  label,
  valueStr,
  isProfit = null,
  className,
}: DashboardTooltipValueProps) {
  const textColor =
    isProfit === null
      ? '#0F172A'
      : isProfit
        ? '#15803D'
        : '#DC2626';

  return (
    <p className={cn('text-sm font-semibold leading-tight', className)} style={{ color: textColor }}>
      {label ? `${label}: ` : ''}
      <span className="whitespace-nowrap">{valueStr}</span>
    </p>
  );
}

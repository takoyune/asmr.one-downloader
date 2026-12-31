import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/contexts/LocaleContext";
import { getTagShortHint } from "@/lib/tagDescriptions";

export { getTagShortHint };

interface TagTooltipProps {
  hint: string;
  children: ReactNode;
  delayMs?: number;
  className?: string;
}

export function TagTooltip({ hint, children, delayMs = 600, className = "" }: TagTooltipProps) {
  const { locale } = useI18n();
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const timerRef = useRef<number | null>(null);
  const anchorRef = useRef<HTMLSpanElement | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const handleEnter = () => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      const el = anchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const clampedLeft = Math.min(
        window.innerWidth - 130,
        Math.max(130, rect.left + rect.width / 2),
      );
      setCoords({ left: clampedLeft, top: Math.max(8, rect.top - 8) });
    }, delayMs);
  };

  const handleLeave = () => {
    clearTimer();
    setCoords(null);
  };

  return (
    <span
      ref={anchorRef}
      data-locale={locale}
      className={`inline-flex min-w-0 max-w-full ${className}`}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onMouseDown={handleLeave}
      onBlur={handleLeave}
    >
      {children}
      {coords &&
        createPortal(
          <span
            role="tooltip"
            style={{ left: coords.left, top: coords.top }}
            className="studio-tooltip-enter pointer-events-none fixed -translate-x-1/2 -translate-y-full z-[9999] whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-medium tracking-tight text-[var(--text)] shadow-lg"
          >
            {hint}
          </span>,
          document.body,
        )}
    </span>
  );
}

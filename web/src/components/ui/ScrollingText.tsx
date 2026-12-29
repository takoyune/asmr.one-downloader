import { useEffect, useRef, useState, type CSSProperties } from "react";

interface ScrollingTextProps {
  text: string;
  trigger?: "always" | "hover";
  className?: string;
  title?: string;
  lang?: string;
}

/**
 * Single-line label that stays static when it fits and smoothly "walks"
 * horizontally when overflowing so clipped text remains readable.
 */
export function ScrollingText({
  text,
  trigger = "hover",
  className = "",
  title,
  lang,
}: ScrollingTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    const label = textRef.current;
    if (!container || !label) return;

    const measure = () => {
      const diff = Math.ceil(label.scrollWidth - container.clientWidth);
      setOverflowPx(diff > 2 ? diff + 8 : 0);
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [text]);

  const isOverflowing = overflowPx > 0;
  const durationSec = Math.max(4.5, Math.min(20, overflowPx / 28 + 3));
  const walkStyle = isOverflowing
    ? ({
        "--walk-distance": `-${overflowPx}px`,
        "--walk-duration": `${durationSec.toFixed(2)}s`,
      } as CSSProperties)
    : undefined;

  return (
    <span
      ref={containerRef}
      lang={lang}
      title={title ?? (isOverflowing ? text : undefined)}
      className="studio-walk-host relative block overflow-hidden whitespace-nowrap min-w-0"
    >
      <span
        ref={textRef}
        style={walkStyle}
        className={
          isOverflowing
            ? trigger === "always"
              ? `inline-block whitespace-nowrap studio-walk-always ${className}`
              : `block truncate studio-walk-hover ${className}`
            : `block truncate ${className}`
        }
      >
        {text}
      </span>
    </span>
  );
}

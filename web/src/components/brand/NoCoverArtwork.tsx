interface NoCoverArtworkProps {
  className?: string;
  label?: string;
}

export function NoCoverArtwork({ className = "", label = "NO ARTWORK" }: NoCoverArtworkProps) {
  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-[var(--bg)] text-[var(--text-muted)] select-none ${className}`}
    >
      <svg
        viewBox="0 0 160 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-3/5 h-3/5 max-w-[112px] max-h-[112px]"
        aria-hidden="true"
      >
        <rect
          x="10"
          y="10"
          width="140"
          height="140"
          rx="10"
          stroke="var(--border)"
          strokeWidth="1.25"
          fill="var(--surface)"
        />
        <circle cx="80" cy="80" r="46" stroke="var(--border)" strokeWidth="1.25" />
        <circle cx="80" cy="80" r="34" stroke="var(--border)" strokeWidth="0.85" strokeDasharray="3 4" />
        <circle cx="80" cy="80" r="22" stroke="var(--border)" strokeWidth="0.85" />
        <circle cx="80" cy="80" r="10" stroke="var(--accent)" strokeWidth="1.5" fill="var(--bg)" />
        <circle cx="80" cy="80" r="2.5" fill="var(--accent)" />
        <path
          d="M126 28V68L108 92"
          stroke="var(--accent-cool)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="126" cy="28" r="4" fill="var(--bg)" stroke="var(--border)" strokeWidth="1.25" />
        <rect x="20" y="20" width="12" height="3" rx="1.5" fill="var(--border)" />
        <rect x="20" y="26" width="8" height="3" rx="1.5" fill="var(--accent)" opacity="0.7" />
      </svg>
      {label ? (
        <span className="mt-2 font-mono text-[10px] tracking-[0.18em] uppercase text-[var(--text-muted)]">
          {label}
        </span>
      ) : null}
    </div>
  );
}

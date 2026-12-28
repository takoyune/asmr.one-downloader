export { NoCoverArtwork } from "./NoCoverArtwork";

interface StudioBrandMarkProps {
  size?: number;
  className?: string;
}

export function StudioBrandMark({ size = 34, className = "" }: StudioBrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ASMR.ONE Studio Mark"
    >
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="7"
        fill="var(--bg)"
        stroke="var(--border)"
        strokeWidth="1.25"
      />
      <line x1="6" y1="8.5" x2="30" y2="8.5" stroke="var(--border)" strokeWidth="0.9" />
      <circle cx="8.5" cy="5.5" r="1.25" fill="var(--accent)" />
      <circle cx="12.5" cy="5.5" r="1.25" fill="var(--accent-cool)" />
      <path
        d="M6.5 20.5H10.5L13 14.5L16.5 26.5L20 13L23.5 24.5L25.5 20.5H29.5"
        stroke="var(--accent)"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="6" y1="29.5" x2="18" y2="29.5" stroke="var(--border)" strokeWidth="1" strokeLinecap="round" />
      <line x1="21" y1="29.5" x2="30" y2="29.5" stroke="var(--accent-cool)" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

import { useEffect, useState } from "react";
import { ArrowSquareOut, ArrowsInSimple, ArrowsOutSimple, DownloadSimple, X } from "@phosphor-icons/react";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";

export interface CoverPreviewTarget {
  rjId?: string;
  title: string;
  coverUrl: string;
}

export function CoverPreviewModal({
  target,
  onClose,
}: {
  target: CoverPreviewTarget | null;
  onClose: () => void;
}) {
  const [actualSize, setActualSize] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setActualSize(false);
    setDimensions(null);
    setImgError(false);
  }, [target?.coverUrl, target?.rjId]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey, { capture: true });
    return () => window.removeEventListener("keydown", handleKey, { capture: true });
  }, [target, onClose]);

  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Cover preview: ${target.title}`}
      className="fixed inset-0 z-[80] flex flex-col bg-[#14171C]/95 backdrop-blur-md text-[#E8E6E1]"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="shrink-0 flex items-center justify-between gap-4 px-5 py-3 border-b border-white/10 bg-[#1C2028]/90"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-3">
          {target.rjId ? (
            <span className="font-mono text-xs tabular-nums px-2 py-0.5 rounded border border-white/15 bg-[#14171C] text-[var(--accent)] shrink-0">
              {target.rjId}
            </span>
          ) : null}
          <span className="text-sm font-medium truncate" title={target.title}>
            {target.title}
          </span>
          {dimensions ? (
            <span className="hidden sm:inline font-mono text-xs tabular-nums text-[#8B8F98] shrink-0">
              {dimensions.width} × {dimensions.height}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!imgError && target.coverUrl ? (
            <>
              <button
                type="button"
                onClick={() => setActualSize((prev) => !prev)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded border border-white/15 bg-[#14171C] text-xs font-medium hover:border-[var(--accent)] cursor-pointer transition-colors"
                title={actualSize ? "Fit to screen" : "View full size"}
              >
                {actualSize ? <ArrowsInSimple size={14} /> : <ArrowsOutSimple size={14} />}
                <span>{actualSize ? "Fit" : "100%"}</span>
              </button>
              <a
                href={target.coverUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center w-8 h-8 rounded border border-white/15 bg-[#14171C] hover:border-[var(--accent)] transition-colors"
                title="Open image in new tab"
                aria-label="Open image in new tab"
              >
                <ArrowSquareOut size={15} />
              </a>
              <a
                href={target.coverUrl}
                download={`${target.rjId || "cover"}.jpg`}
                className="inline-flex items-center justify-center w-8 h-8 rounded border border-white/15 bg-[#14171C] hover:border-[var(--accent)] transition-colors"
                title="Download cover"
                aria-label="Download cover"
              >
                <DownloadSimple size={15} />
              </a>
            </>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cover preview"
            title="Close (Esc)"
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-white/15 bg-[#14171C] hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Image Viewport */}
      <div
        className={`relative flex-1 min-h-0 flex p-6 ${
          actualSize ? "overflow-auto items-start justify-start" : "overflow-hidden items-center justify-center"
        }`}
      >
        {target.coverUrl && !imgError ? (
          <img
            src={target.coverUrl}
            alt={target.title}
            onClick={(e) => {
              e.stopPropagation();
              setActualSize((prev) => !prev);
            }}
            onLoad={(e) => {
              const el = e.currentTarget;
              setDimensions({ width: el.naturalWidth, height: el.naturalHeight });
            }}
            onError={() => setImgError(true)}
            className={
              actualSize
                ? "max-w-none max-h-none cursor-zoom-out select-none m-auto rounded border border-white/10 shadow-2xl"
                : "max-w-full max-h-full object-contain cursor-zoom-in select-none rounded border border-white/10 shadow-2xl"
            }
          />
        ) : (
          <NoCoverArtwork className="w-64 h-64 rounded-lg border border-white/10" label="NO COVER" />
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  CircleNotch,
  DownloadSimple,
  MagnifyingGlassPlus,
  MicrophoneStage,
  Star,
  Translate,
} from "@phosphor-icons/react";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { CoverPreviewModal } from "@/components/media/CoverPreviewModal";
import { DLsiteInfoPanel } from "@/components/media/DLsiteInfoPanel";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/contexts/LocaleContext";
import { useTranslation } from "@/contexts/TranslationContext";
import type { WorkMetadata } from "@/lib/api";
import { resolveWorkTagLabel } from "@/lib/asmrQuery";
import { formatWorkCode } from "@/lib/format";
import { loadCachedTagTranslations } from "@/lib/sessionMemory";

export type { WorkMetadata };

interface WorkMetadataCardProps {
  metadata: WorkMetadata;
}

function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function WorkMetadataCard({ metadata }: WorkMetadataCardProps) {
  const [imgError, setImgError] = useState(false);
  const [coverPreviewOpen, setCoverPreviewOpen] = useState(false);
  const {
    isWorkTranslated,
    isWorkTranslating,
    toggleWorkTranslation,
    ensureWorkTranslated,
    getFieldText,
  } = useTranslation();

  useEffect(() => {
    setImgError(false);
    setCoverPreviewOpen(false);
  }, [metadata.cover_url, metadata.rj_id]);

  const showCover = Boolean(metadata.cover_url) && !imgError;
  const visibleTags = (metadata.tags ?? []).slice(0, 6);
  const extraTagsCount = Math.max(0, (metadata.tags?.length ?? 0) - visibleTags.length);
  const { locale } = useI18n();
  const cachedTagTranslations = useMemo(() => loadCachedTagTranslations(locale), [locale]);
  const workCode = formatWorkCode(metadata.rj_id);
  const translatablePayload = useMemo(
    () => ({
      rj_id: workCode,
      title: metadata.title,
      circle: metadata.circle,
      tags: metadata.tags,
      cv: metadata.cv,
    }),
    [workCode, metadata.title, metadata.circle, metadata.tags, metadata.cv],
  );

  useEffect(() => {
    if (isWorkTranslated(workCode)) {
      void ensureWorkTranslated(translatablePayload);
    }
  }, [workCode, translatablePayload, isWorkTranslated, ensureWorkTranslated]);

  const translated = isWorkTranslated(workCode);
  const translating = isWorkTranslating(workCode);
  const displayTitle = getFieldText(workCode, "title", metadata.title);
  const displayCircle = metadata.circle
    ? getFieldText(workCode, "circle", metadata.circle)
    : "Unknown Circle";
  const displayCv =
    metadata.cv && metadata.cv.length > 0
      ? metadata.cv.map((cvName) => getFieldText(workCode, "cv", cvName)).join(", ")
      : "";

  return (
    <>
      <Card className="w-full bg-[var(--surface)] border border-[var(--border)] overflow-hidden rounded-lg">
        <CardContent className="p-0 flex flex-col sm:flex-row">
          <div className="w-full sm:w-36 h-40 sm:h-auto shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            {showCover ? (
              <button
                type="button"
                onClick={() => setCoverPreviewOpen(true)}
                aria-label={`Preview large cover for ${metadata.rj_id}`}
                title="Click to enlarge cover image"
                className="relative group w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <img
                  src={metadata.cover_url}
                  alt={metadata.title}
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105 motion-reduce:group-hover:scale-100"
                  loading="lazy"
                />
                <span className="absolute bottom-2 right-2 w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                  <MagnifyingGlassPlus size={14} />
                </span>
              </button>
            ) : (
              <NoCoverArtwork className="h-full w-full min-h-[144px]" label="NO COVER" />
            )}
          </div>

        <div className="flex flex-col flex-1 p-4 justify-between gap-3 min-w-0">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-[var(--bg)] px-2 py-0.5 rounded border border-[var(--border)] text-xs font-mono tabular-nums text-[var(--accent)] font-semibold">
                {metadata.rj_id}
              </span>
              {metadata.in_library && (
                <span className="px-2 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 text-[var(--accent-cool)] text-[11px] font-mono uppercase tracking-wider">
                  In Library
                </span>
              )}
              <span className="text-xs text-[var(--text-muted)] truncate">
                {displayCircle}
              </span>
              <button
                type="button"
                onClick={() => void toggleWorkTranslation(translatablePayload)}
                disabled={translating}
                aria-pressed={translated}
                aria-label={
                  translated ? `Show original text for ${workCode}` : `Translate ${workCode}`
                }
                title={translated ? "Show original text" : "Translate title & metadata"}
                className={`ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono uppercase tracking-wider shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                  translated
                    ? "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)] font-semibold"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
                }`}
              >
                {translating ? (
                  <CircleNotch size={11} className="animate-spin motion-reduce:animate-none" />
                ) : (
                  <Translate size={11} weight={translated ? "fill" : "regular"} />
                )}
                <span>{translating ? "..." : translated ? "Orig" : "Translate"}</span>
              </button>
            </div>

            <h2
              className="font-display font-semibold text-[var(--text)] text-base leading-snug line-clamp-2"
              title={displayTitle}
            >
              {displayTitle}
            </h2>
          </div>

          {visibleTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {visibleTags.map((tag, idx) => {
                const { displayLabel } = resolveWorkTagLabel(
                  tag,
                  metadata.tag_items?.[idx],
                  getFieldText(workCode, "tags", tag),
                  cachedTagTranslations,
                  undefined,
                  locale,
                );
                return (
                  <span
                    key={`${tag}-${idx}`}
                    className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--text-muted)]"
                  >
                    {displayLabel}
                  </span>
                );
              })}
              {extraTagsCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] px-1">
                  +{extraTagsCount}
                </span>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--border)] text-xs text-[var(--text-muted)] flex items-center gap-x-4 gap-y-1.5 flex-wrap font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-[var(--text)]">
              <Star size={13} weight="fill" className="text-[var(--accent)] shrink-0" />
              <span>{Number(metadata.rating ?? 0).toFixed(2)}</span>
            </span>

            <span className="inline-flex items-center gap-1">
              <DownloadSimple size={13} className="text-[var(--text-muted)] shrink-0" />
              <span>{Number(metadata.dl_count ?? 0).toLocaleString()}</span>
            </span>

            <span>
              {metadata.price === 0 ? "Free" : `¥${Number(metadata.price ?? 0).toLocaleString()}`}
            </span>

            {metadata.release_date && <span>{metadata.release_date}</span>}

            {metadata.total_size !== undefined && metadata.total_size > 0 && (
              <span className="text-[var(--accent-cool)]">{formatBytes(metadata.total_size)}</span>
            )}

            {metadata.cv && metadata.cv.length > 0 && (
              <span
                className="inline-flex items-center gap-1 font-sans text-[var(--text-muted)] truncate max-w-[260px]"
                title={displayCv}
              >
                <MicrophoneStage size={13} className="shrink-0" />
                <span className="truncate">{displayCv}</span>
              </span>
            )}
          </div>

          <DLsiteInfoPanel workCode={workCode} compact />
        </div>
      </CardContent>
    </Card>
    {coverPreviewOpen && showCover ? (
      <CoverPreviewModal
        target={{ rjId: metadata.rj_id, title: metadata.title, coverUrl: metadata.cover_url }}
        onClose={() => setCoverPreviewOpen(false)}
      />
    ) : null}
  </>
  );
}

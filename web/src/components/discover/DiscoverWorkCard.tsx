import { useEffect, useState } from "react";
import {
  Check,
  CircleNotch,
  DownloadSimple,
  FolderOpen,
  Headphones,
  ListChecks,
  MagnifyingGlassPlus,
  MicrophoneStage,
  Play,
  Star,
  Subtitles,
  Translate,
} from "@phosphor-icons/react";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import type { CoverPreviewTarget } from "@/components/media/CoverPreviewModal";
import { TagTooltip, getTagShortHint } from "@/components/ui/TagTooltip";
import { useI18n } from "@/contexts/LocaleContext";
import { useTranslation } from "@/contexts/TranslationContext";
import type { PlayHistoryItem, SearchWorkItem } from "@/lib/api";
import {
  resolveWorkTagLabel,
  type ActiveFacetChip,
  type FacetKind,
  type FacetPolarity,
  type TagLookupEntry,
} from "@/lib/asmrQuery";
import { formatResumeClock, isResumableHistoryItem } from "@/lib/sessionMemory";

export interface DiscoverWorkCardProps {
  work: SearchWorkItem;
  playProgress?: PlayHistoryItem;
  isQueueing: boolean;
  isQueued: boolean;
  isPreviewLoading: boolean;
  activeChipMap: Map<string, ActiveFacetChip>;
  tagLookup: Map<string, TagLookupEntry>;
  tagTranslations: Record<string, string>;
  onQueueAll: (work: SearchWorkItem) => void;
  onSelectFiles: (work: SearchWorkItem) => void;
  onPreviewAudio: (work: SearchWorkItem) => void;
  onExploreWork: (work: SearchWorkItem) => void;
  onPreviewCover: (target: CoverPreviewTarget) => void;
  onTogglePlayed: (work: SearchWorkItem) => void;
  onToggleFacet: (
    kind: FacetKind,
    name: string,
    polarity?: FacetPolarity,
    label?: string,
  ) => void;
}

export function DiscoverWorkCard({
  work,
  playProgress,
  isQueueing,
  isQueued,
  isPreviewLoading,
  activeChipMap,
  tagLookup,
  tagTranslations,
  onQueueAll,
  onSelectFiles,
  onPreviewAudio,
  onExploreWork,
  onPreviewCover,
  onTogglePlayed,
  onToggleFacet,
}: DiscoverWorkCardProps) {
  const [imgError, setImgError] = useState(false);
  const { locale } = useI18n();
  const { isWorkTranslated, isWorkTranslating, toggleWorkTranslation, getFieldText } =
    useTranslation();

  useEffect(() => {
    setImgError(false);
  }, [work.cover_url, work.rj_id]);

  const showCover = Boolean(work.cover_url) && !imgError;
  const resolvedTags = work.tags.map((tag, idx) => {
    const rawItem = work.tag_items?.[idx];
    const { queryName, displayLabel } = resolveWorkTagLabel(
      tag,
      rawItem,
      getFieldText(work.rj_id, "tags", tag),
      tagTranslations,
      tagLookup,
      locale,
    );
    const chip = activeChipMap.get(`tag:${queryName}`);
    const rank = chip?.polarity === "include" ? 0 : chip?.polarity === "exclude" ? 1 : 2;
    return { queryName, displayLabel, enHint: rawItem?.en, chip, rank, idx };
  });
  resolvedTags.sort((a, b) => a.rank - b.rank || a.idx - b.idx);
  const visibleTags = resolvedTags.slice(0, 6);
  const extraTags = Math.max(0, resolvedTags.length - visibleTags.length);
  const translated = isWorkTranslated(work.rj_id);
  const translating = isWorkTranslating(work.rj_id);
  const resumable = isResumableHistoryItem(playProgress);
  const resumeClock =
    resumable && playProgress ? formatResumeClock(playProgress.position_sec) : null;
  const isHeard = Boolean(work.is_played) || resumable;
  const displayTitle = getFieldText(work.rj_id, "title", work.title);
  const displayCircle = work.circle ? getFieldText(work.rj_id, "circle", work.circle) : "";

  return (
    <article className="flex flex-col rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="flex flex-row gap-3.5 p-3.5 border-b border-[var(--border)]">
        <div className="w-24 h-24 shrink-0 rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
          {showCover ? (
            <button
              type="button"
              onClick={() =>
                onPreviewCover({ rjId: work.rj_id, title: work.title, coverUrl: work.cover_url })
              }
              aria-label={`Enlarge cover for ${work.rj_id}`}
              title="Enlarge cover"
              className="relative group w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <img
                src={work.cover_url}
                alt={work.title}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                loading="lazy"
              />
              <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded bg-black/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                <MagnifyingGlassPlus size={13} />
              </span>
            </button>
          ) : (
            <NoCoverArtwork className="w-full h-full" label="" />
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] font-mono tabular-nums text-[11px] font-semibold text-[var(--accent)]">
                {work.rj_id}
              </span>
              {work.has_subtitle && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[11px] font-mono text-[var(--accent)]">
                  <Subtitles size={11} />
                  Sub
                </span>
              )}
              {work.in_library && (
                <span className="px-1.5 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 text-[11px] font-mono text-[var(--accent-cool)]">
                  In Library
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void toggleWorkTranslation({
                    rj_id: work.rj_id,
                    title: work.title,
                    circle: work.circle,
                    tags: work.tags,
                    cv: work.cv,
                  });
                }}
                disabled={translating}
                aria-pressed={translated}
                aria-label={
                  translated ? `Show original text for ${work.rj_id}` : `Translate ${work.rj_id}`
                }
                title={translated ? "Show original text" : "Translate title & metadata"}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono uppercase tracking-wider shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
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

              <button
                type="button"
                onClick={() => onTogglePlayed(work)}
                aria-pressed={isHeard}
                title={
                  resumeClock
                    ? `Resume ${resumeClock} — click to unmark`
                    : isHeard
                      ? "Heard / Played — click to unmark"
                      : "Mark as Heard / Played"
                }
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono uppercase tracking-wider shrink-0 transition-colors cursor-pointer ${
                  isHeard
                    ? "border-[var(--success)]/50 bg-[var(--success)]/15 text-[var(--success)] font-semibold"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--success)]/50 hover:text-[var(--success)]"
                }`}
              >
                <Headphones size={11} weight={isHeard ? "fill" : "regular"} />
                <span className="tabular-nums">
                  {isHeard ? (resumeClock ? `Heard · ${resumeClock}` : "Heard") : "Mark Heard"}
                </span>
              </button>
            </div>
          </div>

          <h3
            className="text-sm font-semibold leading-snug text-[var(--text)] line-clamp-2"
            title={displayTitle}
          >
            {displayTitle}
          </h3>

          <div className="flex flex-col gap-0.5 text-xs text-[var(--text-muted)] min-w-0">
            {work.circle ? (
              <button
                type="button"
                onClick={() => onToggleFacet("circle", work.circle)}
                className="self-start max-w-full truncate text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
                title={`Filter by circle: ${displayCircle}`}
              >
                {displayCircle}
              </button>
            ) : (
              <span className="truncate">Unknown Circle</span>
            )}
            {work.cv.length > 0 && (
              <div className="inline-flex items-center gap-1 flex-wrap">
                <MicrophoneStage size={12} className="shrink-0" />
                {work.cv.slice(0, 3).map((cvName) => {
                  const chip = activeChipMap.get(`va:${cvName}`);
                  const displayCv = getFieldText(work.rj_id, "cv", cvName);
                  return (
                    <button
                      key={cvName}
                      type="button"
                      onClick={() => onToggleFacet("va", cvName)}
                      title={`Filter by voice actor: ${displayCv}`}
                      className={`px-1 rounded text-[11px] transition-colors cursor-pointer ${
                        chip?.polarity === "include"
                          ? "bg-[var(--accent)]/20 text-[var(--accent)] font-medium"
                          : chip?.polarity === "exclude"
                            ? "bg-[var(--error)]/20 text-[var(--error)] line-through"
                            : "hover:text-[var(--accent)]"
                      }`}
                    >
                      {displayCv}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="px-3.5 py-2.5 flex-1 flex flex-col justify-between gap-2.5">
        {visibleTags.length > 0 ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            {visibleTags.map(({ queryName, displayLabel, enHint, chip, idx }) => (
              <TagTooltip
                key={`${queryName}-${idx}`}
                hint={getTagShortHint(displayLabel, enHint, locale)}
              >
                <button
                  type="button"
                  onClick={() =>
                    onToggleFacet(
                      "tag",
                      queryName,
                      undefined,
                      displayLabel !== queryName ? displayLabel : undefined,
                    )
                  }
                  aria-label={
                    chip
                      ? `Remove tag filter ${displayLabel}`
                      : `Filter by tag ${displayLabel}`
                  }
                  className={`px-2 py-0.5 rounded border text-[11px] transition-colors cursor-pointer ${
                    chip?.polarity === "include"
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] font-medium"
                      : chip?.polarity === "exclude"
                        ? "border-[var(--error)] bg-[var(--error)]/15 text-[var(--error)] line-through"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
                  }`}
                >
                  {displayLabel}
                </button>
              </TagTooltip>
            ))}
            {extraTags > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                +{extraTags}
              </span>
            )}
          </div>
        ) : (
          <div className="text-[11px] text-[var(--text-muted)]">No tags listed</div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-[var(--text-muted)] pt-1.5 border-t border-[var(--border)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-[var(--text)]">
              <Star size={12} weight="fill" className="text-[var(--accent)]" />
              {Number(work.rating ?? 0).toFixed(2)}
            </span>
            <span className="inline-flex items-center gap-1">
              <DownloadSimple size={12} />
              {Number(work.dl_count ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span>
              {Number(work.price ?? 0) === 0
                ? "Free"
                : `¥${Number(work.price ?? 0).toLocaleString()}`}
            </span>
            {work.release_date && <span>{work.release_date}</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-[var(--border)] bg-[var(--bg)]/60">
        <button
          type="button"
          onClick={() => onExploreWork(work)}
          className="flex items-center justify-center gap-1.5 py-2 px-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg)] transition-colors cursor-pointer border-r border-b sm:border-b-0 border-[var(--border)]"
          title="Explore full multi-folder tree and stream online"
        >
          <FolderOpen size={13} />
          <span>Stream</span>
        </button>

        <button
          type="button"
          onClick={() => onQueueAll(work)}
          disabled={isQueueing}
          className="flex items-center justify-center gap-1.5 py-2 px-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--accent)] transition-colors cursor-pointer disabled:opacity-50 border-b sm:border-b-0 sm:border-r border-[var(--border)]"
        >
          {isQueued ? (
            <>
              <Check size={13} className="text-[var(--accent-cool)]" />
              <span>Queued</span>
            </>
          ) : (
            <>
              <DownloadSimple size={13} />
              <span>{isQueueing ? "Adding..." : "Queue All"}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectFiles(work)}
          className="flex items-center justify-center gap-1.5 py-2 px-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--accent)] transition-colors cursor-pointer border-r border-[var(--border)]"
        >
          <ListChecks size={13} />
          <span>Select</span>
        </button>

        <button
          type="button"
          onClick={() => onPreviewAudio(work)}
          disabled={isPreviewLoading}
          className="flex items-center justify-center gap-1.5 py-2 px-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--accent-cool)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Play size={13} weight="fill" />
          <span>{isPreviewLoading ? "Loading..." : "Preview"}</span>
        </button>
      </div>
    </article>
  );
}

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Check,
  CircleNotch,
  HardDrive,
  Headphones,
  FolderOpen,
  CalendarBlank,
  Star,
  Translate,
} from "@phosphor-icons/react";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { useTranslation } from "@/contexts/TranslationContext";
import type { LibraryItem, PlayHistoryItem } from "@/lib/api";
import { formatBytes, formatDate, formatWorkCode, parseCommaList } from "@/lib/format";
import { formatResumeClock, isResumableHistoryItem } from "@/lib/sessionMemory";

export type { LibraryItem };

interface LibraryGridProps {
  items: LibraryItem[];
  historyMap?: Map<string, PlayHistoryItem>;
  onSelectWork: (item: LibraryItem) => void;
  onToggleFavorite: (item: LibraryItem, e: React.MouseEvent) => void;
  onTogglePlayed?: (item: LibraryItem, e: React.MouseEvent) => void;
  emptyMessage?: string;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (rjId: string) => void;
}

const CONTAINER_VARIANTS = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04 } },
};

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

function WorkCard({
  item,
  playProgress,
  onSelectWork,
  onToggleFavorite,
  onTogglePlayed,
  shouldReduceMotion,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
}: {
  item: LibraryItem;
  playProgress?: PlayHistoryItem;
  onSelectWork: (item: LibraryItem) => void;
  onToggleFavorite: (item: LibraryItem, e: React.MouseEvent) => void;
  onTogglePlayed?: (item: LibraryItem, e: React.MouseEvent) => void;
  shouldReduceMotion: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (rjId: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { isWorkTranslated, isWorkTranslating, toggleWorkTranslation, getFieldText } =
    useTranslation();
  const coverSrc = item.cover_url && !imgError ? item.cover_url : null;
  const workCode = formatWorkCode(item.rj_id);
  const isFav = Boolean(item.is_favorite);
  const resumable = isResumableHistoryItem(playProgress);
  const resumeClock = resumable && playProgress ? formatResumeClock(playProgress.position_sec) : null;
  const isPlayed = Boolean(item.is_played) || resumable;
  const translated = isWorkTranslated(workCode);
  const translating = isWorkTranslating(workCode);
  const displayTitle = getFieldText(workCode, "title", item.title);
  const displayCircle = item.circle
    ? getFieldText(workCode, "circle", item.circle)
    : "Unknown Circle";

  return (
    <motion.article
      variants={shouldReduceMotion ? undefined : CARD_VARIANTS}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative rounded-xl overflow-hidden group border bg-[var(--surface)] transition-colors ${
        isSelected
          ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/60"
          : "border-[var(--border)]"
      }`}
      style={{ aspectRatio: "3/4" }}
    >
      {/* Main interactive surface for inspecting or selecting the work */}
      <button
        type="button"
        onClick={() => (selectionMode && onToggleSelect ? onToggleSelect(item.rj_id) : onSelectWork(item))}
        aria-pressed={selectionMode ? isSelected : undefined}
        aria-label={
          selectionMode
            ? `${isSelected ? "Deselect" : "Select"} ${workCode}: ${displayTitle}`
            : `Inspect ${workCode}: ${displayTitle}`
        }
        className="relative w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        {coverSrc ? (
          <img
            src={coverSrc}
            alt={item.title}
            onError={() => setImgError(true)}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-105 motion-reduce:group-hover:scale-100"
          />
        ) : (
          <NoCoverArtwork className="absolute inset-0 w-full h-full" label="" />
        )}

        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(to top, rgba(20,23,28,0.95) 0%, rgba(20,23,28,0.42) 52%, transparent 100%)",
          }}
        />

        <div className="absolute bottom-0 left-0 right-0 p-3 z-10">
          <p className="text-xs font-mono tabular-nums mb-0.5 text-[var(--accent)]">
            {workCode}
          </p>
          <p className="text-sm font-semibold leading-snug line-clamp-2 text-[#E8E6E1]">
            {displayTitle}
          </p>
          <p className="text-xs mt-0.5 truncate text-[#8B8F98]">
            {displayCircle}
          </p>
        </div>
      </button>

      {/* Top-left quick action buttons */}
      <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-30 flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item, e);
          }}
          aria-label={isFav ? `Remove ${workCode} from favorites` : `Add ${workCode} to favorites`}
          aria-pressed={isFav}
          title={isFav ? "Unfavorite" : "Favorite"}
          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            isFav
              ? "border-[var(--accent)]/60 bg-[#14171C]/85 text-[var(--accent)]"
              : "border-white/15 bg-[#14171C]/70 text-[#E8E6E1]/80 opacity-85 hover:opacity-100 hover:border-[var(--accent)] hover:text-[var(--accent)]"
          }`}
        >
          <Star size={15} weight={isFav ? "fill" : "regular"} />
        </button>

        {onTogglePlayed ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlayed(item, e);
            }}
            aria-label={isPlayed ? `Unmark ${workCode} as heard` : `Mark ${workCode} as heard`}
            aria-pressed={isPlayed}
            title={
              resumeClock
                ? `Resume ${resumeClock} — click to unmark`
                : isPlayed
                  ? "Heard / Played — click to unmark"
                  : "Mark as Heard / Played"
            }
            className={`h-7 px-1.5 sm:h-8 sm:px-2 rounded-lg border inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              isPlayed
                ? "border-[var(--success)]/70 bg-[#14171C]/90 text-[var(--success)] font-semibold"
                : "border-white/15 bg-[#14171C]/70 text-[#E8E6E1]/80 opacity-85 hover:opacity-100 hover:border-[var(--success)] hover:text-[var(--success)]"
            }`}
          >
            <Headphones size={13} weight={isPlayed ? "fill" : "regular"} />
            {resumeClock ? (
              <span className="hidden sm:inline tabular-nums">{resumeClock}</span>
            ) : isPlayed ? (
              <span className="hidden sm:inline">Heard</span>
            ) : null}
          </button>
        ) : null}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleWorkTranslation({
              rj_id: workCode,
              title: item.title,
              circle: item.circle,
              tags: parseCommaList(item.tags),
              cv: parseCommaList(item.cv),
            });
          }}
          disabled={translating}
          aria-label={translated ? `Show original text for ${workCode}` : `Translate ${workCode}`}
          aria-pressed={translated}
          title={translated ? "Show original text" : "Translate"}
          className={`h-7 px-1.5 sm:h-8 sm:px-2 rounded-lg border inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-60 ${
            translated
              ? "border-[var(--accent)]/70 bg-[#14171C]/90 text-[var(--accent)] font-semibold"
              : "border-white/15 bg-[#14171C]/70 text-[#E8E6E1]/80 opacity-85 hover:opacity-100 hover:border-[var(--accent)] hover:text-[var(--accent)]"
          }`}
        >
          {translating ? (
            <CircleNotch size={13} className="animate-spin motion-reduce:animate-none" />
          ) : (
            <Translate size={13} weight={translated ? "fill" : "regular"} />
          )}
          {translated ? <span className="hidden sm:inline">Orig</span> : null}
        </button>
      </div>

      {/* Top-right selection checkbox in batch mode */}
      {selectionMode && onToggleSelect && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(item.rj_id);
          }}
          aria-label={isSelected ? `Deselect ${workCode}` : `Select ${workCode}`}
          aria-pressed={isSelected}
          className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-40 w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            isSelected
              ? "border-[var(--accent)] bg-[var(--accent)] text-[#14171C]"
              : "border-white/30 bg-[#14171C]/80 text-transparent hover:border-[var(--accent)]"
          }`}
        >
          <Check size={15} weight="bold" />
        </button>
      )}

      {/* Hover Metadata Overlay */}
      <AnimatePresence>
        {hovered && !selectionMode && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
            className="absolute inset-0 z-20 flex flex-col justify-between px-3 pb-3 pt-12 pointer-events-none"
            style={{
              background:
                "linear-gradient(135deg, rgba(20,23,28,0.93) 0%, rgba(28,32,40,0.9) 100%)",
              backdropFilter: "blur(4px)",
            }}
          >
            <div className="flex justify-end">
              <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded bg-[var(--accent)] text-[#14171C] font-semibold">
                {workCode}
              </span>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold leading-snug text-[#E8E6E1] line-clamp-3">
                {displayTitle}
              </p>
              <p className="text-xs text-[#8B8F98] truncate">{displayCircle}</p>
              <div className="h-px w-full bg-white/10" />
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#8B8F98]">
                  <HardDrive size={12} />
                  <span>{formatBytes(item.size_bytes)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#8B8F98]">
                  <CalendarBlank size={12} />
                  <span>{formatDate(item.downloaded_at)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#8B8F98]">
                  <FolderOpen size={12} className="shrink-0" />
                  <span className="truncate font-mono text-[10px]">{item.local_path}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export function LibraryGrid({
  items,
  historyMap,
  onSelectWork,
  onToggleFavorite,
  onTogglePlayed,
  emptyMessage = "Library is empty. Scan your download folder to populate it.",
  selectionMode = false,
  selectedIds,
  onToggleSelect,
}: LibraryGridProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 rounded-xl border border-dashed border-[var(--border)] text-[var(--text-muted)] text-center gap-4">
        <NoCoverArtwork className="w-28 h-28 rounded-lg border border-hairline" label="" />
        <p className="text-sm max-w-md">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <motion.div
      variants={shouldReduceMotion ? undefined : CONTAINER_VARIANTS}
      initial={shouldReduceMotion ? false : "hidden"}
      animate="visible"
      className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(185px,1fr))] gap-3 sm:gap-4"
    >
      {items.map((item) => (
        <WorkCard
          key={item.rj_id}
          item={item}
          playProgress={historyMap?.get(formatWorkCode(item.rj_id))}
          onSelectWork={onSelectWork}
          onToggleFavorite={onToggleFavorite}
          onTogglePlayed={onTogglePlayed}
          shouldReduceMotion={shouldReduceMotion}
          selectionMode={selectionMode}
          isSelected={Boolean(selectedIds?.has(item.rj_id))}
          onToggleSelect={onToggleSelect}
        />
      ))}
    </motion.div>
  );
}

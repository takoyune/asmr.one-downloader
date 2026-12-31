import { useMemo, useState, Fragment } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Check,
  CircleNotch,
  FolderOpen,
  HardDrive,
  Headphones,
  MagnifyingGlass,
  MicrophoneStage,
  Star,
  Translate,
} from "@phosphor-icons/react";
import { useI18n } from "@/contexts/LocaleContext";
import { useTranslation } from "@/contexts/TranslationContext";
import type { LibraryItem, PlayHistoryItem } from "@/lib/api";
import { resolveWorkTagLabel } from "@/lib/asmrQuery";
import { formatBytes, formatDate, formatWorkCode, parseCommaList } from "@/lib/format";
import {
  formatResumeClock,
  isResumableHistoryItem,
  loadCachedTagTranslations,
} from "@/lib/sessionMemory";

export type { LibraryItem };

interface LibraryTableProps {
  items: LibraryItem[];
  historyMap?: Map<string, PlayHistoryItem>;
  onSelectWork: (item: LibraryItem) => void;
  onToggleFavorite: (item: LibraryItem, e: React.MouseEvent) => void;
  onTogglePlayed?: (item: LibraryItem, e: React.MouseEvent) => void;
  onOpenFolder?: (item: LibraryItem, e: React.MouseEvent) => void;
  onTagClick?: (tagName: string, displayLabel?: string) => void;
  emptyMessage?: string;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (rjId: string) => void;
  onToggleSelectAll?: () => void;
}

export function LibraryTable({
  items,
  historyMap,
  onSelectWork,
  onToggleFavorite,
  onTogglePlayed,
  onOpenFolder,
  onTagClick,
  emptyMessage = "Library is empty.",
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
}: LibraryTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { locale } = useI18n();
  const cachedTagTranslations = useMemo(() => loadCachedTagTranslations(locale), [locale]);
  const { isWorkTranslated, isWorkTranslating, toggleWorkTranslation, getFieldText } =
    useTranslation();

  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  if (items.length === 0) {
    return (
      <div className="text-center p-10 text-sm text-[var(--text-muted)] border border-dashed border-[var(--border)] rounded-lg">
        {emptyMessage}
      </div>
    );
  }

  const allSelected =
    selectionMode && items.length > 0 && items.every((entry) => selectedIds?.has(entry.rj_id));

  return (
    <div className="border border-[var(--border)] rounded-lg overflow-hidden bg-[var(--surface)]">
      <Table>
        <TableHeader className="bg-[var(--bg)]">
          <TableRow className="border-b border-[var(--border)]">
            {selectionMode && (
              <TableHead className="w-[44px] text-center">
                <button
                  type="button"
                  onClick={() => onToggleSelectAll?.()}
                  aria-label={allSelected ? "Deselect all works on page" : "Select all works on page"}
                  aria-pressed={allSelected}
                  className={`w-5 h-5 rounded border inline-flex items-center justify-center cursor-pointer transition-colors ${
                    allSelected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[#14171C]"
                      : "border-[var(--border)] bg-[var(--bg)] text-transparent hover:border-[var(--accent)]"
                  }`}
                >
                  <Check size={12} weight="bold" />
                </button>
              </TableHead>
            )}
            <TableHead className="w-[136px] text-center text-[var(--text)] font-medium">
              <span className="sr-only">Quick actions</span>
              <Star size={14} className="inline-block text-[var(--text-muted)]" />
            </TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[124px]">Code</TableHead>
            <TableHead className="text-[var(--text)] font-medium">Title</TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[160px]">Circle</TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[108px]">Size</TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[132px]">Downloaded</TableHead>
            <TableHead className="text-[var(--text)] font-medium text-right w-[210px]">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const workCode = formatWorkCode(item.rj_id);
            const isExpanded = expandedId === item.rj_id;
            const isSelected = Boolean(selectionMode && selectedIds?.has(item.rj_id));
            const isFav = Boolean(item.is_favorite);
            const playProgress = historyMap?.get(workCode);
            const resumable = isResumableHistoryItem(playProgress);
            const resumeClock =
              resumable && playProgress ? formatResumeClock(playProgress.position_sec) : null;
            const isPlayed = Boolean(item.is_played) || resumable;
            const translated = isWorkTranslated(workCode);
            const translating = isWorkTranslating(workCode);
            const tagList = parseCommaList(item.tags);
            const cvList = parseCommaList(item.cv);
            const displayTitle = getFieldText(workCode, "title", item.title);
            const displayCircle = item.circle
              ? getFieldText(workCode, "circle", item.circle)
              : "Unknown Circle";

            return (
              <Fragment key={item.rj_id}>
                <TableRow
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  className={`border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg)]/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
                    isSelected ? "bg-[var(--accent)]/10" : isExpanded ? "bg-[var(--bg)]/40" : ""
                  }`}
                  onClick={() =>
                    selectionMode && onToggleSelect
                      ? onToggleSelect(item.rj_id)
                      : toggleRow(item.rj_id)
                  }
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    const targetEl = e.target as HTMLElement | null;
                    if (
                      targetEl &&
                      targetEl !== e.currentTarget &&
                      targetEl.closest("button, a, input, select")
                    ) {
                      return;
                    }
                    e.preventDefault();
                    if (selectionMode && onToggleSelect) {
                      onToggleSelect(item.rj_id);
                    } else {
                      toggleRow(item.rj_id);
                    }
                  }}
                >
                  {selectionMode && (
                    <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onToggleSelect?.(item.rj_id)}
                        aria-label={isSelected ? `Deselect ${workCode}` : `Select ${workCode}`}
                        aria-pressed={isSelected}
                        className={`w-5 h-5 rounded border inline-flex items-center justify-center cursor-pointer transition-colors ${
                          isSelected
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[#14171C]"
                            : "border-[var(--border)] bg-[var(--bg)] text-transparent hover:border-[var(--accent)]"
                        }`}
                      >
                        <Check size={12} weight="bold" />
                      </button>
                    </TableCell>
                  )}
                  <TableCell
                    className="text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item, e);
                        }}
                        aria-label={isFav ? `Remove ${workCode} from favorites` : `Add ${workCode} to favorites`}
                        aria-pressed={isFav}
                        title={isFav ? "Unfavorite" : "Favorite"}
                        className={`w-7 h-7 rounded inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                          isFav
                            ? "text-[var(--accent)] hover:bg-[var(--accent)]/10"
                            : "text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg)]"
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
                          className={`h-7 rounded inline-flex items-center justify-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                            resumeClock ? "px-1.5" : "w-7"
                          } ${
                            isPlayed
                              ? "text-[var(--success)] hover:bg-[var(--success)]/10"
                              : "text-[var(--text-muted)] hover:text-[var(--success)] hover:bg-[var(--bg)]"
                          }`}
                        >
                          <Headphones size={15} weight={isPlayed ? "fill" : "regular"} />
                          {resumeClock ? (
                            <span className="font-mono text-[10px] tabular-nums font-semibold">
                              {resumeClock}
                            </span>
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
                            tags: tagList,
                            cv: cvList,
                          });
                        }}
                        disabled={translating}
                        aria-label={
                          translated ? `Show original text for ${workCode}` : `Translate ${workCode}`
                        }
                        aria-pressed={translated}
                        title={translated ? "Show original text" : "Translate"}
                        className={`w-7 h-7 rounded inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-60 ${
                          translated
                            ? "text-[var(--accent)] hover:bg-[var(--accent)]/10"
                            : "text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg)]"
                        }`}
                      >
                        {translating ? (
                          <CircleNotch size={15} className="animate-spin motion-reduce:animate-none" />
                        ) : (
                          <Translate size={15} weight={translated ? "fill" : "regular"} />
                        )}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono tabular-nums text-[var(--accent)] font-medium">
                    {workCode}
                  </TableCell>
                  <TableCell
                    className="text-[var(--text)] truncate max-w-[300px] font-medium"
                    title={displayTitle}
                  >
                    {displayTitle}
                  </TableCell>
                  <TableCell
                    className="text-[var(--text-muted)] truncate max-w-[160px]"
                    title={item.circle ? displayCircle : undefined}
                  >
                    {displayCircle}
                  </TableCell>
                  <TableCell className="text-[var(--text-muted)] font-mono tabular-nums text-xs">
                    {formatBytes(item.size_bytes)}
                  </TableCell>
                  <TableCell className="text-[var(--text-muted)] text-xs font-mono tabular-nums">
                    {formatDate(item.downloaded_at)}
                  </TableCell>
                  <TableCell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => onSelectWork(item)}
                        className="cursor-pointer border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text)] hover:border-[var(--accent)]"
                      >
                        <MagnifyingGlass size={12} className="mr-1" />
                        Inspect Files
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenFolder?.(item, e);
                        }}
                        className="cursor-pointer border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]"
                        title="Open local folder"
                      >
                        <FolderOpen size={12} className="mr-1" />
                        Open Folder
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                {isExpanded && (
                  <TableRow className="bg-[var(--bg)]/35 border-b border-[var(--border)]">
                    <TableCell colSpan={selectionMode ? 8 : 7} className="p-0">
                      <div className="p-4 flex flex-col gap-2.5 border-l-2 border-[var(--accent)] ml-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs text-[var(--text)] font-medium">
                            <HardDrive size={14} className="text-[var(--accent)]" />
                            <span>Local Storage Path</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => onSelectWork(item)}
                              className="cursor-pointer border-[var(--border)]"
                            >
                              <MagnifyingGlass size={12} className="mr-1" />
                              Inspect Files
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={(e) => onOpenFolder?.(item, e)}
                              className="cursor-pointer border-[var(--border)]"
                            >
                              <FolderOpen size={12} className="mr-1" />
                              Open Folder
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between bg-[var(--bg)] px-3 py-2 rounded border border-[var(--border)]">
                          <code className="text-xs text-[var(--text-muted)] font-mono break-all">
                            {item.local_path}
                          </code>
                        </div>
                        {(cvList.length > 0 || tagList.length > 0) && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {cvList.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                <MicrophoneStage
                                  size={13}
                                  className="text-[var(--accent-cool)] shrink-0"
                                />
                                <span>
                                  {cvList
                                    .map((cvName) => getFieldText(workCode, "cv", cvName))
                                    .join(", ")}
                                </span>
                              </span>
                            )}
                            {tagList.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap">
                                {tagList.slice(0, 12).map((tag, idx) => {
                                  const { queryName, displayLabel } = resolveWorkTagLabel(
                                    tag,
                                    item.tag_items?.[idx],
                                    getFieldText(workCode, "tags", tag),
                                    cachedTagTranslations,
                                    undefined,
                                    locale,
                                  );
                                  if (onTagClick) {
                                    return (
                                      <button
                                        key={`${queryName}-${idx}`}
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onTagClick(
                                            queryName,
                                            displayLabel !== queryName ? displayLabel : undefined,
                                          );
                                        }}
                                        title={`Search Discover for tag "${displayLabel}"`}
                                        className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                                      >
                                        {displayLabel}
                                      </button>
                                    );
                                  }
                                  return (
                                    <span
                                      key={`${queryName}-${idx}`}
                                      className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--text-muted)]"
                                    >
                                      {displayLabel}
                                    </span>
                                  );
                                })}
                                {tagList.length > 12 && (
                                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                    +{tagList.length - 12}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

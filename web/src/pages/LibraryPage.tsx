import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { api, ApiError, type LibraryItem, type PlayHistoryItem, type WorkFileNode } from "@/lib/api";
import { formatWorkCode, parseCommaList } from "@/lib/format";
import {
  formatResumeClock,
  isResumableHistoryItem,
  loadLibraryPrefs,
  openDiscoverWithTagFacet,
  saveLibraryPrefs,
  setWorkVariantFolder,
  type LibraryFilterStatus,
  type LibrarySortField,
  type LibrarySortOrder,
  type LibraryViewMode,
} from "@/lib/sessionMemory";
import {
  buildPlayerTracksFromNodes,
  findMatchingAudioNode,
  flattenTreeByType,
  normalizeRelPath,
} from "@/lib/trackUtils";
import { wsClient } from "@/lib/ws";
import { usePlayer } from "@/contexts/PlayerContext";
import { useTranslation, type TranslatableWorkInput } from "@/contexts/TranslationContext";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { LibraryGrid } from "@/components/library/LibraryGrid";
import { LibraryTable } from "@/components/library/LibraryTable";
import { WorkInspectorModal } from "@/components/library/WorkInspectorModal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  MagnifyingGlass,
  ArrowsClockwise,
  CircleNotch,
  SquaresFour,
  Rows,
  DownloadSimple,
  FileJs,
  Table,
  Books,
  CaretLeft,
  CaretRight,
  ClockCounterClockwise,
  Play,
  Star,
  SortAscending,
  SortDescending,
  Translate,
} from "@phosphor-icons/react";

const PAGE_SIZE = 100;

const SORT_FIELDS: ReadonlyArray<{ value: LibrarySortField; label: string }> = [
  { value: "downloaded_at", label: "Downloaded Date" },
  { value: "title", label: "Title" },
  { value: "circle", label: "Circle" },
  { value: "size_bytes", label: "Size" },
  { value: "rj_id", label: "Work Code" },
];

const STATUS_FILTERS: ReadonlyArray<{ value: LibraryFilterStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "unheard", label: "Unheard" },
  { value: "in_progress", label: "In Progress" },
  { value: "heard", label: "Heard" },
];

function ContinueListeningCard({
  entry,
  isResuming,
  disableResume,
  onInspect,
  onResume,
}: {
  entry: PlayHistoryItem;
  isResuming: boolean;
  disableResume: boolean;
  onInspect: (entry: PlayHistoryItem) => void;
  onResume: (entry: PlayHistoryItem) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const { getFieldText } = useTranslation();

  useEffect(() => {
    setImgError(false);
  }, [entry.cover_url]);
  const code = formatWorkCode(entry.rj_id);
  const rawTitle = entry.title || code;
  const displayTitle = getFieldText(code, "title", rawTitle);
  const resumeClock = formatResumeClock(entry.position_sec);

  return (
    <div className="flex items-center gap-3 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]/50 transition-colors min-w-0">
      <button
        type="button"
        onClick={() => onInspect(entry)}
        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
        title={`Inspect ${code}: ${displayTitle}`}
      >
        <div className="w-12 h-12 rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--bg)] shrink-0">
          {entry.cover_url && !imgError ? (
            <img
              src={entry.cover_url}
              alt={displayTitle}
              onError={() => setImgError(true)}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <NoCoverArtwork className="w-full h-full" label="" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
            <span className="text-[var(--accent)] font-semibold">{code}</span>
            <span className="text-[var(--text-muted)]">{resumeClock}</span>
          </div>
          <p className="text-xs font-semibold text-[var(--text)] truncate" title={displayTitle}>
            {displayTitle}
          </p>
          <p
            className="text-[11px] text-[var(--text-muted)] truncate"
            title={entry.track_title || entry.track_path}
          >
            {entry.track_title || entry.track_path}
          </p>
        </div>
      </button>

      <Button
        type="button"
        size="xs"
        variant="default"
        disabled={disableResume}
        onClick={() => onResume(entry)}
        aria-label={`Resume ${code} at ${resumeClock}`}
        className="shrink-0 cursor-pointer gap-1"
      >
        {isResuming ? (
          <CircleNotch size={12} className="animate-spin motion-reduce:animate-none" />
        ) : (
          <Play size={12} weight="fill" />
        )}
        <span>{isResuming ? "Loading" : "Resume"}</span>
      </Button>
    </div>
  );
}

export function LibraryPage() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [, setLocation] = useLocation();
  const { playQueue, streamQuality } = usePlayer();
  const {
    extensionStatus,
    translateAllActive,
    isTranslatingAll,
    toggleTranslateAll,
    ensureListTranslated,
  } = useTranslation();

  const [initialPrefs] = useState(() => loadLibraryPrefs());
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState(initialPrefs.query);
  const [debouncedQuery, setDebouncedQuery] = useState(initialPrefs.query);
  const [favoritesOnly, setFavoritesOnly] = useState(initialPrefs.favoritesOnly);
  const [filterStatus, setFilterStatus] = useState<LibraryFilterStatus>(initialPrefs.filterStatus);
  const [sortField, setSortField] = useState<LibrarySortField>(initialPrefs.sortField);
  const [sortOrder, setSortOrder] = useState<LibrarySortOrder>(initialPrefs.sortOrder);
  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [view, setView] = useState<LibraryViewMode>(initialPrefs.view);
  const [selectedWork, setSelectedWork] = useState<LibraryItem | null>(null);
  const [historyList, setHistoryList] = useState<PlayHistoryItem[]>([]);
  const [resumingCode, setResumingCode] = useState<string | null>(null);

  const fetchReqIdRef = useRef(0);
  const resumingCodeRef = useRef<string | null>(null);
  const isFirstQuerySyncRef = useRef(true);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.getPlayHistory(500);
      setHistoryList(res.items ?? []);
    } catch {
      // Non-fatal if history lookup fails
    }
  }, []);

  const fetchLibrary = useCallback(
    async (opts?: {
      q?: string;
      favOnly?: boolean;
      status?: LibraryFilterStatus;
      sort?: LibrarySortField;
      order?: LibrarySortOrder;
      targetPage?: number;
    }) => {
      const reqId = ++fetchReqIdRef.current;
      const activeStatus = opts?.status ?? filterStatus;
      const activePage = Math.max(1, opts?.targetPage ?? page);
      try {
        setIsLoading(true);
        const data = await api.getLocalWorks({
          query: opts?.q ?? debouncedQuery,
          favorites_only: opts?.favOnly ?? favoritesOnly,
          status: activeStatus !== "all" ? activeStatus : undefined,
          sort: opts?.sort ?? sortField,
          order: opts?.order ?? sortOrder,
          limit: PAGE_SIZE,
          offset: (activePage - 1) * PAGE_SIZE,
        });
        if (reqId !== fetchReqIdRef.current) return;
        const nextItems = data.items ?? [];
        setItems(nextItems);
        setTotalCount(data.total ?? nextItems.length);
      } catch (err) {
        if (reqId !== fetchReqIdRef.current) return;
        toast.error(err instanceof Error ? err.message : "Failed to load local library.");
      } finally {
        if (reqId === fetchReqIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [debouncedQuery, favoritesOnly, filterStatus, sortField, sortOrder, page],
  );

  useEffect(() => {
    if (isFirstQuerySyncRef.current) {
      isFirstQuerySyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    saveLibraryPrefs({
      view,
      sortField,
      sortOrder,
      favoritesOnly,
      filterStatus,
      query: debouncedQuery,
    });
  }, [view, sortField, sortOrder, favoritesOnly, filterStatus, debouncedQuery]);

  useEffect(() => {
    void fetchLibrary();
  }, [fetchLibrary]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const historyMap = useMemo(() => {
    const map = new Map<string, PlayHistoryItem>();
    for (const entry of historyList) {
      const code = formatWorkCode(entry.rj_id);
      if (code && !map.has(code)) {
        map.set(code, entry);
      }
    }
    return map;
  }, [historyList]);

  const continueListening = useMemo(
    () => historyList.filter(isResumableHistoryItem).slice(0, 4),
    [historyList],
  );

  const visibleItems = items;

  const translatableWorks = useMemo<TranslatableWorkInput[]>(
    () =>
      visibleItems.map((i) => ({
        rj_id: formatWorkCode(i.rj_id),
        title: i.title,
        circle: i.circle,
        tags: parseCommaList(i.tags),
        cv: parseCommaList(i.cv),
      })),
    [visibleItems],
  );

  useEffect(() => {
    if (translatableWorks.length > 0) {
      void ensureListTranslated(translatableWorks);
    }
  }, [translatableWorks, ensureListTranslated]);

  // Recover active background scan status on mount
  useEffect(() => {
    api
      .getToolsStatus()
      .then((res) => {
        if (res.tools?.["scan"]?.running) {
          setIsScanning(true);
        }
      })
      .catch(() => {
        // Ignore status lookup errors
      });
  }, []);

  useEffect(() => {
    const onWorkPlayed = (e: Event) => {
      const detail = (e as CustomEvent<{ rjId?: string; isPlayed?: boolean }>).detail;
      if (detail?.rjId) {
        const targetCode = formatWorkCode(detail.rjId);
        setItems((prev) =>
          prev.map((entry) =>
            formatWorkCode(entry.rj_id) === targetCode
              ? { ...entry, is_played: detail.isPlayed ?? true }
              : entry,
          ),
        );
        setSelectedWork((prev) =>
          prev && formatWorkCode(prev.rj_id) === targetCode
            ? { ...prev, is_played: detail.isPlayed ?? true }
            : prev,
        );
      }
      void fetchHistory();
    };
    window.addEventListener("asmr:work-played", onWorkPlayed);
    return () => window.removeEventListener("asmr:work-played", onWorkPlayed);
  }, [fetchHistory]);

  // Listen for background scan completion via WebSocket
  useEffect(() => {
    return wsClient.subscribe((event) => {
      if (event.type === "tool_completed" && event.tool === "scan") {
        setIsScanning(false);
        if (event.error) {
          toast.error(`Library scan failed: ${event.error}`);
        } else {
          toast.success("Library folder scan completed.");
          void fetchLibrary();
          void fetchHistory();
        }
      }
    });
  }, [fetchLibrary, fetchHistory]);

  const handleToggleFavorite = async (item: LibraryItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const workCode = formatWorkCode(item.rj_id);
    const nextFav = !item.is_favorite;
    try {
      if (nextFav) {
        await api.addFavorite(workCode);
        toast.success(`Added ${workCode} to Favorites.`);
      } else {
        await api.removeFavorite(workCode);
        toast.success(`Removed ${workCode} from Favorites.`);
      }
      setItems((prev) => {
        const updated = prev.map((entry) =>
          entry.rj_id === item.rj_id ? { ...entry, is_favorite: nextFav } : entry,
        );
        return favoritesOnly ? updated.filter((entry) => entry.is_favorite) : updated;
      });
      if (favoritesOnly && !nextFav) {
        setTotalCount((c) => Math.max(0, c - 1));
      }
      setSelectedWork((prev) =>
        prev && prev.rj_id === item.rj_id ? { ...prev, is_favorite: nextFav } : prev,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update favorite status.");
    }
  };

  const handleModalFavoriteToggle = (rjId: string, nextFav: boolean) => {
    setItems((prev) => {
      const updated = prev.map((entry) =>
        entry.rj_id === rjId ? { ...entry, is_favorite: nextFav } : entry,
      );
      return favoritesOnly ? updated.filter((entry) => entry.is_favorite) : updated;
    });
    if (favoritesOnly && !nextFav) {
      setTotalCount((c) => Math.max(0, c - 1));
    }
    setSelectedWork((prev) =>
      prev && prev.rj_id === rjId ? { ...prev, is_favorite: nextFav } : prev,
    );
  };

  const handleTogglePlayed = async (item: LibraryItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const workCode = formatWorkCode(item.rj_id);
    const nextPlayed = !item.is_played;
    try {
      if (nextPlayed) {
        await api.savePlayHistory({
          rj_id: workCode,
          title: item.title,
          cover_url: item.cover_url || "",
          track_path: "",
          track_title: "Marked as heard",
          position_sec: 0,
        });
        toast.success(`Marked ${workCode} as Heard.`);
      } else {
        await api.removePlayHistory(workCode);
        toast.success(`Unmarked ${workCode} as Heard.`);
      }
      setItems((prev) =>
        prev.map((entry) =>
          entry.rj_id === item.rj_id ? { ...entry, is_played: nextPlayed } : entry,
        ),
      );
      setSelectedWork((prev) =>
        prev && prev.rj_id === item.rj_id ? { ...prev, is_played: nextPlayed } : prev,
      );
      void fetchHistory();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update heard status.");
    }
  };

  const handleModalPlayedToggle = (rjId: string, nextPlayed: boolean) => {
    setItems((prev) =>
      prev.map((entry) => (entry.rj_id === rjId ? { ...entry, is_played: nextPlayed } : entry)),
    );
    setSelectedWork((prev) =>
      prev && prev.rj_id === rjId ? { ...prev, is_played: nextPlayed } : prev,
    );
    void fetchHistory();
  };

  const handleWorkDeleted = (rjId: string) => {
    setItems((prev) => prev.filter((entry) => entry.rj_id !== rjId));
    setTotalCount((c) => Math.max(0, c - 1));
    setSelectedWork((prev) => (prev && prev.rj_id === rjId ? null : prev));
  };

  const handleOpenFolder = async (item: LibraryItem) => {
    const workCode = formatWorkCode(item.rj_id);
    try {
      await api.openWorkFolder(workCode);
      toast.success(`Opened folder for ${workCode}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to open local folder.");
    }
  };

  const handleScanFolder = async () => {
    if (isScanning) return;
    try {
      setIsScanning(true);
      const res = await api.scanLibrary();
      toast.info(res.message || "Scanning download directory...");
      if (res.status !== "already_running" && res.added === 0) {
        setTimeout(() => {
          setIsScanning(false);
          void fetchLibrary();
        }, 1200);
      }
    } catch (err) {
      setIsScanning(false);
      toast.error(err instanceof Error ? err.message : "Failed to scan library folder.");
    }
  };

  const handleResumeHistoryEntry = async (entry: PlayHistoryItem) => {
    const code = formatWorkCode(entry.rj_id);
    if (!code || resumingCodeRef.current !== null) return;
    resumingCodeRef.current = code;
    setResumingCode(code);
    try {
      const res = await api.getWorkFiles(code).catch(async (err) => {
        if (
          err instanceof ApiError &&
          (err.status === 404 || (err.status === undefined && err.code === "not_found"))
        ) {
          return api.getWorkStreamTree(code);
        }
        throw err;
      });
      const treeNodes = res.tree ?? [];
      const allAudioNodes = flattenTreeByType(treeNodes, "audio");
      if (allAudioNodes.length === 0) {
        toast.info(`No playable audio tracks found for ${code}.`);
        return;
      }

      const matchedNode = entry.track_path
        ? findMatchingAudioNode(treeNodes, entry.track_path)
        : null;

      let queueNodes = allAudioNodes;
      let containingTopFolder: WorkFileNode | undefined;
      if (matchedNode) {
        const matchedRel = normalizeRelPath(matchedNode.rel_path);
        containingTopFolder = treeNodes.find(
          (node) =>
            node.type === "folder" &&
            flattenTreeByType(node.children ?? [], "audio").some(
              (child) => normalizeRelPath(child.rel_path) === matchedRel,
            ),
        );
        if (containingTopFolder) {
          const folderAudio = flattenTreeByType(containingTopFolder.children ?? [], "audio");
          if (folderAudio.length > 0) {
            queueNodes = folderAudio;
          }
        }
      }

      const matchedLibrary = items.find((i) => formatWorkCode(i.rj_id) === code);
      const workTitle = matchedLibrary?.title || entry.title || code;
      const coverUrl = matchedLibrary?.cover_url || entry.cover_url || undefined;

      const tracks = buildPlayerTracksFromNodes(
        queueNodes,
        { workCode: code, title: workTitle, coverUrl },
        streamQuality,
      );

      const matchedIdx = matchedNode
        ? queueNodes.findIndex(
            (node) =>
              normalizeRelPath(node.rel_path) === normalizeRelPath(matchedNode.rel_path),
          )
        : -1;
      const targetIdx = matchedIdx >= 0 ? matchedIdx : 0;
      const targetTrack = tracks[targetIdx];
      const variantFolderKey =
        targetTrack?.folderPath ||
        (containingTopFolder
          ? normalizeRelPath(containingTopFolder.rel_path || containingTopFolder.name).replace(
              /\/+$/,
              "",
            )
          : "");
      if (variantFolderKey) {
        setWorkVariantFolder(code, variantFolderKey);
      }

      playQueue(tracks, targetIdx, entry.position_sec);
      toast.success(`Resuming ${code} at ${formatResumeClock(entry.position_sec)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to resume ${code}.`);
    } finally {
      resumingCodeRef.current = null;
      setResumingCode(null);
    }
  };

  const handleInspectHistoryEntry = (entry: PlayHistoryItem) => {
    const code = formatWorkCode(entry.rj_id);
    if (!code) return;
    const matched = items.find((i) => formatWorkCode(i.rj_id) === code);
    if (matched) {
      setSelectedWork(matched);
      return;
    }
    setSelectedWork({
      rj_id: code,
      title: entry.title || code,
      circle: "",
      downloaded_at: entry.updated_at,
      size_bytes: 0,
      local_path: "",
      cover_url: entry.cover_url || undefined,
      is_played: true,
    });
  };

  const handleOpenTagInDiscover = useCallback(
    (tagName: string, displayLabel?: string) => {
      openDiscoverWithTagFacet(tagName, displayLabel);
      setSelectedWork(null);
      setLocation("/discover");
    },
    [setLocation],
  );

  const handleExport = (format: "json" | "csv") => {
    if (visibleItems.length === 0) return;
    let content = "";
    let mimeType = "";
    if (format === "json") {
      content = JSON.stringify(visibleItems, null, 2);
      mimeType = "application/json";
    } else {
      const keys = Object.keys(visibleItems[0]) as Array<keyof LibraryItem>;
      content = [
        keys.join(","),
        ...visibleItems.map((item) =>
          keys
            .map((k) => `"${String(item[k] ?? "").replace(/"/g, '""')}"`)
            .join(","),
        ),
      ].join("\n");
      mimeType = "text/csv";
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `library_export.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const displayCount = totalCount;

  const emptyMessage = favoritesOnly
    ? "No favorited works match the current filter."
    : filterStatus !== "all"
      ? "No library works match the selected listening status."
      : query.trim()
        ? "No library works match your search query."
        : "Library is empty. Scan your download folder to populate it.";

  return (
    <div className="min-h-full md:h-full md:overflow-hidden flex flex-col">
      {/* Header bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 md:px-8 py-4 md:py-5 border-b border-[var(--border)] bg-[var(--surface)]">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--text)]">
            Library
          </h1>
          <p className="text-xs mt-0.5 font-mono tabular-nums text-[var(--text-muted)]">
            {isLoading
              ? "Loading library..."
              : `${displayCount.toLocaleString()} ${favoritesOnly ? "favorite" : "work"}${displayCount === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* All Works / Favorites Filter Tabs */}
          <div
            role="tablist"
            aria-label="Library filter"
            className="inline-flex rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--bg)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!favoritesOnly}
              onClick={() => {
                setFavoritesOnly(false);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                !favoritesOnly
                  ? "bg-[var(--accent)] text-[var(--bg)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <Books size={14} weight={!favoritesOnly ? "fill" : "regular"} />
              <span>All Works</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={favoritesOnly}
              onClick={() => {
                setFavoritesOnly(true);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-l border-[var(--border)] cursor-pointer transition-colors ${
                favoritesOnly
                  ? "bg-[var(--accent)] text-[var(--bg)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <Star size={14} weight={favoritesOnly ? "fill" : "regular"} />
              <span>Favorites</span>
            </button>
          </div>

          {/* Listening Status Filter Pills */}
          <div
            role="tablist"
            aria-label="Listening status filter"
            className="inline-flex rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--bg)]"
          >
            {STATUS_FILTERS.map((opt, idx) => {
              const active = filterStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setFilterStatus(opt.value);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    idx > 0 ? "border-l border-[var(--border)]" : ""
                  } ${
                    active
                      ? "bg-[var(--accent)] text-[var(--bg)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-52">
            <MagnifyingGlass
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, circle, RJ/VJ..."
              aria-label="Search local library"
              className="pl-8 w-full sm:w-52 h-9 text-sm bg-[var(--bg)] border-[var(--border)] text-[var(--text)]"
            />
          </div>

          {/* Sort Field & Order */}
          <div className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            <select
              value={sortField}
              onChange={(e) => {
                setSortField(e.target.value as LibrarySortField);
                setPage(1);
              }}
              aria-label="Sort library works"
              className="h-9 bg-transparent px-2.5 text-xs text-[var(--text)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {SORT_FIELDS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-[var(--surface)] text-[var(--text)]"
                >
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
                setPage(1);
              }}
              aria-label={`Sort ${sortOrder === "asc" ? "descending" : "ascending"}`}
              title={sortOrder === "asc" ? "Ascending order" : "Descending order"}
              className="h-9 px-2.5 border-l border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer transition-colors"
            >
              {sortOrder === "asc" ? <SortAscending size={15} /> : <SortDescending size={15} />}
            </button>
          </div>

          {/* Grid / Table View Toggle */}
          <div className="flex rounded-lg overflow-hidden border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setView("grid")}
              className="px-2.5 py-1.5 cursor-pointer transition-colors"
              style={{
                background: view === "grid" ? "var(--accent)" : "var(--bg)",
                color: view === "grid" ? "var(--bg)" : "var(--text-muted)",
              }}
              title="Grid view"
              aria-label="Grid view"
              aria-pressed={view === "grid"}
            >
              <SquaresFour size={16} />
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className="px-2.5 py-1.5 cursor-pointer transition-colors border-l border-[var(--border)]"
              style={{
                background: view === "table" ? "var(--accent)" : "var(--bg)",
                color: view === "table" ? "var(--bg)" : "var(--text-muted)",
              }}
              title="Table view"
              aria-label="Table view"
              aria-pressed={view === "table"}
            >
              <Rows size={16} />
            </button>
          </div>

          {/* Translate All Toggle */}
          <button
            type="button"
            onClick={() => void toggleTranslateAll(translatableWorks)}
            disabled={isTranslatingAll}
            aria-pressed={translateAllActive}
            title={
              !extensionStatus.installed
                ? "Translate Web Chrome extension not detected"
                : !extensionStatus.configured
                  ? "Extension API key not configured"
                  : translateAllActive
                    ? "Show original titles"
                    : "Translate all works on page"
            }
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
              translateAllActive
                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]/50"
            }`}
          >
            {isTranslatingAll ? (
              <CircleNotch
                size={14}
                className={shouldReduceMotion ? "" : "animate-spin"}
              />
            ) : (
              <Translate size={14} weight={translateAllActive ? "fill" : "regular"} />
            )}
            <span>
              {isTranslatingAll
                ? "Translating..."
                : translateAllActive
                  ? "Translated (All)"
                  : "Translate All"}
            </span>
            {extensionStatus.checked &&
              (!extensionStatus.installed || !extensionStatus.configured) && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0"
                  aria-hidden="true"
                />
              )}
          </button>

          {/* Scan Folder Button */}
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => void handleScanFolder()}
            disabled={isScanning}
            className="cursor-pointer"
          >
            <ArrowsClockwise
              size={14}
              className={`mr-1.5 ${isScanning && !shouldReduceMotion ? "animate-spin" : ""}`}
            />
            {isScanning ? "Scanning..." : "Scan folder"}
          </Button>

          {/* Export Popover */}
          <Popover>
            <PopoverTrigger
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:bg-[var(--bg)] cursor-pointer"
            >
              <DownloadSimple size={14} />
              Export
            </PopoverTrigger>
            <PopoverContent
              className="w-44 p-1 bg-[var(--surface)] border-[var(--border)]"
              align="end"
            >
              <button
                type="button"
                onClick={() => handleExport("csv")}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm rounded hover:bg-[var(--bg)] transition-colors text-[var(--text)] cursor-pointer"
              >
                <Table size={14} className="text-[var(--accent)]" />
                Export as CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport("json")}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm rounded hover:bg-[var(--bg)] transition-colors text-[var(--text)] cursor-pointer"
              >
                <FileJs size={14} className="text-[var(--accent)]" />
                Export as JSON
              </button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Main Content */}
      <div className="md:flex-1 md:overflow-y-auto px-4 sm:px-6 md:px-8 py-4 md:py-6 space-y-6">
        {continueListening.length > 0 && (
          <section aria-label="Continue Listening" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                <ClockCounterClockwise size={14} className="text-[var(--accent)]" />
                <span>Continue Listening</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {continueListening.length} recent
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {continueListening.map((entry) => {
                const code = formatWorkCode(entry.rj_id);
                return (
                  <ContinueListeningCard
                    key={`${code}-${entry.track_path}`}
                    entry={entry}
                    isResuming={resumingCode === code}
                    disableResume={resumingCode !== null}
                    onInspect={handleInspectHistoryEntry}
                    onResume={(target) => void handleResumeHistoryEntry(target)}
                  />
                );
              })}
            </div>
          </section>
        )}

        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loading"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              className="flex items-center justify-center py-24 text-sm text-[var(--text-muted)]"
            >
              <ArrowsClockwise
                size={16}
                className={`mr-2 ${shouldReduceMotion ? "" : "animate-spin"}`}
              />
              Loading library...
            </motion.div>
          ) : view === "grid" ? (
            <motion.div
              key="grid"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            >
              <LibraryGrid
                items={visibleItems}
                historyMap={historyMap}
                onSelectWork={(item) => setSelectedWork(item)}
                onToggleFavorite={handleToggleFavorite}
                onTogglePlayed={handleTogglePlayed}
                emptyMessage={emptyMessage}
              />
            </motion.div>
          ) : (
            <motion.div
              key="table"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            >
              <LibraryTable
                items={visibleItems}
                historyMap={historyMap}
                onSelectWork={(item) => setSelectedWork(item)}
                onToggleFavorite={handleToggleFavorite}
                onTogglePlayed={handleTogglePlayed}
                onOpenFolder={(item) => void handleOpenFolder(item)}
                onTagClick={handleOpenTagInDiscover}
                emptyMessage={emptyMessage}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Pagination Footer */}
      {totalCount > PAGE_SIZE && (
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 md:px-8 py-3 border-t border-[var(--border)] bg-[var(--surface)]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer border-[var(--border)]"
          >
            <CaretLeft size={14} className="mr-1" />
            Prev
          </Button>
          <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            Page <span className="text-[var(--text)] font-semibold">{page}</span> /{" "}
            {Math.max(1, Math.ceil(totalCount / PAGE_SIZE))}
            <span className="ml-2">({totalCount.toLocaleString()} total)</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || page >= Math.ceil(totalCount / PAGE_SIZE)}
            onClick={() => setPage((p) => p + 1)}
            className="cursor-pointer border-[var(--border)]"
          >
            Next
            <CaretRight size={14} className="ml-1" />
          </Button>
        </div>
      )}

      {/* Multi-Media Work Inspector */}
      <WorkInspectorModal
        work={selectedWork}
        initialPlayHistory={
          selectedWork ? (historyMap.get(formatWorkCode(selectedWork.rj_id)) ?? null) : null
        }
        onClose={() => setSelectedWork(null)}
        onFavoriteToggle={handleModalFavoriteToggle}
        onPlayedToggle={handleModalPlayedToggle}
        onDeleted={handleWorkDeleted}
        onTagClick={handleOpenTagInDiscover}
      />
    </div>
  );
}

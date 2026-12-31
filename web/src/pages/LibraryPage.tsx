import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  api,
  ApiError,
  type LibraryItem,
  type LocalFacetsResponse,
  type PlayHistoryItem,
  type WorkFileNode,
} from "@/lib/api";
import { resolveFacetDisplayLabel } from "@/lib/asmrQuery";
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
import { useI18n } from "@/contexts/LocaleContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useTranslation, type TranslatableWorkInput } from "@/contexts/TranslationContext";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { LibraryGrid } from "@/components/library/LibraryGrid";
import { LibraryTable } from "@/components/library/LibraryTable";
import { WorkInspectorModal } from "@/components/library/WorkInspectorModal";
import { PaginationFooter } from "@/components/PaginationFooter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ArrowUp,
  MagnifyingGlass,
  ArrowsClockwise,
  Check,
  CheckSquare,
  CircleNotch,
  SquaresFour,
  Rows,
  DownloadSimple,
  FileJs,
  Funnel,
  Minus,
  Table,
  Books,
  ClockCounterClockwise,
  Play,
  Star,
  SortAscending,
  SortDescending,
  Translate,
  Trash,
  X,
} from "@phosphor-icons/react";

const PAGE_SIZE = 100;

const SORT_FIELDS: ReadonlyArray<{ value: LibrarySortField; label: string }> = [
  { value: "downloaded_at", label: "Downloaded Date" },
  { value: "title", label: "Title" },
  { value: "circle", label: "Circle" },
  { value: "size_bytes", label: "Size" },
  { value: "rj_id", label: "Work Code" },
];

const STATUS_FILTERS: ReadonlyArray<{ value: LibraryFilterStatus; labelKey: "library.statusAll" | "library.statusUnheard" | "library.statusInProgress" | "library.statusHeard" }> = [
  { value: "all", labelKey: "library.statusAll" },
  { value: "unheard", labelKey: "library.statusUnheard" },
  { value: "in_progress", labelKey: "library.statusInProgress" },
  { value: "heard", labelKey: "library.statusHeard" },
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
  const { locale, t } = useI18n();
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
  const [selectedTags, setSelectedTags] = useState<string[]>(initialPrefs.selectedTags ?? []);
  const [excludedTags, setExcludedTags] = useState<string[]>(initialPrefs.excludedTags ?? []);
  const [selectedCv, setSelectedCv] = useState<string>(initialPrefs.selectedCv ?? "");
  const [selectedCircle, setSelectedCircle] = useState<string>(initialPrefs.selectedCircle ?? "");
  const [filtersOpen, setFiltersOpen] = useState<boolean>(Boolean(initialPrefs.filtersOpen));
  const [localTagFilterText, setLocalTagFilterText] = useState("");
  const [localFacets, setLocalFacets] = useState<LocalFacetsResponse>({
    tags: [],
    vas: [],
    circles: [],
  });
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [view, setView] = useState<LibraryViewMode>(initialPrefs.view);
  const [selectedWork, setSelectedWork] = useState<LibraryItem | null>(null);
  const [historyList, setHistoryList] = useState<PlayHistoryItem[]>([]);
  const [resumingCode, setResumingCode] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchDialogOpen, setBatchDialogOpen] = useState(false);
  const [batchDeleteFiles, setBatchDeleteFiles] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  const fetchReqIdRef = useRef(0);
  const resumingCodeRef = useRef<string | null>(null);
  const isFirstQuerySyncRef = useRef(true);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.getPlayHistory(500);
      setHistoryList(res.items ?? []);
    } catch {
      // Non-fatal if history lookup fails
    }
  }, []);

  const fetchLocalFacets = useCallback(async () => {
    try {
      const data = await api.getLocalWorkFacets();
      setLocalFacets({
        tags: data.tags ?? [],
        vas: data.vas ?? [],
        circles: data.circles ?? [],
      });
    } catch {
      // Non-fatal if facets endpoint fails
    }
  }, []);

  const handleScrollToTop = useCallback(() => {
    const behavior: ScrollBehavior = shouldReduceMotion ? "auto" : "smooth";
    if (scrollContainerRef.current && scrollContainerRef.current.scrollTop > 0) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior });
    }
    if (typeof window !== "undefined" && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior });
    }
  }, [shouldReduceMotion]);

  useEffect(() => {
    const onWinScroll = () => {
      const top = scrollContainerRef.current?.scrollTop ?? 0;
      setShowBackToTop(top > 280 || window.scrollY > 280);
    };
    window.addEventListener("scroll", onWinScroll, { passive: true });
    return () => window.removeEventListener("scroll", onWinScroll);
  }, []);

  const fetchLibrary = useCallback(
    async (opts?: {
      q?: string;
      favOnly?: boolean;
      status?: LibraryFilterStatus;
      sort?: LibrarySortField;
      order?: LibrarySortOrder;
      tagsInc?: string[];
      tagsExc?: string[];
      cvFilter?: string;
      circleFilter?: string;
      targetPage?: number;
    }) => {
      const reqId = ++fetchReqIdRef.current;
      const activeStatus = opts?.status ?? filterStatus;
      const activePage = Math.max(1, opts?.targetPage ?? page);
      const activeTags = opts?.tagsInc ?? selectedTags;
      const activeExcludedTags = opts?.tagsExc ?? excludedTags;
      const activeCv = (opts?.cvFilter ?? selectedCv).trim();
      const activeCircle = (opts?.circleFilter ?? selectedCircle).trim();
      try {
        setIsLoading(true);
        const data = await api.getLocalWorks({
          query: opts?.q ?? debouncedQuery,
          favorites_only: opts?.favOnly ?? favoritesOnly,
          status: activeStatus !== "all" ? activeStatus : undefined,
          tag: activeTags,
          exclude_tag: activeExcludedTags,
          cv: activeCv || undefined,
          circle: activeCircle || undefined,
          sort: opts?.sort ?? sortField,
          order: opts?.order ?? sortOrder,
          limit: PAGE_SIZE,
          offset: (activePage - 1) * PAGE_SIZE,
        });
        if (reqId !== fetchReqIdRef.current) return;
        const nextItems = data.items ?? [];
        setItems(nextItems);
        setTotalCount(data.total ?? nextItems.length);
        setSelectedIds(new Set());
      } catch (err) {
        if (reqId !== fetchReqIdRef.current) return;
        toast.error(err instanceof Error ? err.message : "Failed to load local library.");
      } finally {
        if (reqId === fetchReqIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [
      debouncedQuery,
      favoritesOnly,
      filterStatus,
      selectedTags,
      excludedTags,
      selectedCv,
      selectedCircle,
      sortField,
      sortOrder,
      page,
    ],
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
      selectedTags,
      excludedTags,
      selectedCv,
      selectedCircle,
      filtersOpen,
    });
  }, [
    view,
    sortField,
    sortOrder,
    favoritesOnly,
    filterStatus,
    debouncedQuery,
    selectedTags,
    excludedTags,
    selectedCv,
    selectedCircle,
    filtersOpen,
  ]);

  useEffect(() => {
    void fetchLibrary();
  }, [fetchLibrary]);

  useEffect(() => {
    void fetchHistory();
    void fetchLocalFacets();
  }, [fetchHistory, fetchLocalFacets]);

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
          void fetchLocalFacets();
        }
      }
    });
  }, [fetchLibrary, fetchHistory, fetchLocalFacets]);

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
    setSelectedIds((prev) => {
      if (!prev.has(rjId)) return prev;
      const next = new Set(prev);
      next.delete(rjId);
      return next;
    });
    void fetchLocalFacets();
  };

  const handleToggleSelect = (rjId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(rjId)) {
        next.delete(rjId);
      } else {
        next.add(rjId);
      }
      return next;
    });
  };

  const handleToggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const pageIds = visibleItems.map((entry) => entry.rj_id);
      const allSelected = pageIds.length > 0 && pageIds.every((id) => prev.has(id));
      return allSelected ? new Set() : new Set(pageIds);
    });
  };

  const handleExitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setBatchDialogOpen(false);
    setBatchDeleteFiles(false);
  };

  const handleConfirmBatchDelete = async () => {
    const rjIds = Array.from(selectedIds);
    if (rjIds.length === 0 || isBatchDeleting) return;
    setIsBatchDeleting(true);
    try {
      const res = await api.batchDeleteLocalWorks(rjIds, batchDeleteFiles);
      const deletedSet = new Set(res.deleted);
      if (deletedSet.size > 0) {
        setItems((prev) => prev.filter((entry) => !deletedSet.has(entry.rj_id)));
        setTotalCount((c) => Math.max(0, c - deletedSet.size));
        setSelectedWork((prev) => (prev && deletedSet.has(prev.rj_id) ? null : prev));
        void fetchLocalFacets();
        void fetchHistory();
      }
      if (res.failed.length === 0) {
        toast.success(
          `Removed ${res.deleted.length} work${res.deleted.length === 1 ? "" : "s"}${
            batchDeleteFiles ? " and deleted files from disk" : ""
          }.`,
        );
        handleExitSelectionMode();
      } else {
        const remaining = new Set(res.failed.map((f) => f.rj_id));
        setSelectedIds(remaining);
        toast.warning(
          `Removed ${res.deleted.length} work${res.deleted.length === 1 ? "" : "s"}; ${
            res.failed.length
          } failed (${res.failed[0].error}).`,
        );
        setBatchDialogOpen(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete selected works.");
    } finally {
      setIsBatchDeleting(false);
    }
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

  const handleToggleLocalTag = (tagName: string, mode: "include" | "exclude") => {
    setPage(1);
    if (mode === "include") {
      setExcludedTags((prev) => prev.filter((t) => t !== tagName));
      setSelectedTags((prev) =>
        prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName],
      );
    } else {
      setSelectedTags((prev) => prev.filter((t) => t !== tagName));
      setExcludedTags((prev) =>
        prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName],
      );
    }
  };

  const handleClearFacetFilters = () => {
    setSelectedTags([]);
    setExcludedTags([]);
    setSelectedCv("");
    setSelectedCircle("");
    setQuery("");
    setDebouncedQuery("");
    setPage(1);
  };

  const activeFacetFilterCount =
    selectedTags.length +
    excludedTags.length +
    (selectedCv ? 1 : 0) +
    (selectedCircle ? 1 : 0);

  const filteredLocalTags = useMemo(() => {
    const q = localTagFilterText.trim().toLowerCase();
    const list = localFacets.tags ?? [];
    if (!q) return list.slice(0, 60);
    return list
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          (t.en && t.en.toLowerCase().includes(q)) ||
          (t.ja && t.ja.toLowerCase().includes(q)) ||
          (t.zh_cn && t.zh_cn.toLowerCase().includes(q)) ||
          (t.zh_tw && t.zh_tw.toLowerCase().includes(q)),
      )
      .slice(0, 60);
  }, [localFacets.tags, localTagFilterText]);

  const localTagLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const tag of localFacets.tags ?? []) {
      const { primary, secondary } = resolveFacetDisplayLabel(tag, locale);
      if (secondary) {
        map.set(tag.name, `${primary} (${secondary})`);
      } else if (primary && primary !== tag.name) {
        map.set(tag.name, primary);
      }
    }
    return map;
  }, [localFacets.tags, locale]);

  const displayCount = totalCount;

  const emptyMessage = favoritesOnly
    ? "No favorited works match the current filter."
    : filterStatus !== "all"
      ? "No library works match the selected listening status."
      : query.trim() || activeFacetFilterCount > 0
        ? "No library works match your current search or tag filters."
        : "Library is empty. Scan your download folder to populate it.";

  return (
    <div className="relative min-h-full md:h-full md:overflow-hidden flex flex-col">
      {/* Header bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 md:px-8 py-4 md:py-5 border-b border-[var(--border)] bg-[var(--surface)]">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--text)]">
            {t("library.title")}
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
              <span>{t("library.allWorks")}</span>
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
              <span>{t("library.favorites")}</span>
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
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <MagnifyingGlass
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("library.searchPlaceholder")}
              aria-label={t("library.searchPlaceholder")}
              className="pl-8 pr-7 w-full sm:w-64 h-9 text-sm bg-[var(--bg)] border-[var(--border)] text-[var(--text)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setDebouncedQuery("");
                  setPage(1);
                }}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Local Facet Filters Toggle */}
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              filtersOpen
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                : activeFacetFilterCount > 0
                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {filtersOpen ? (
              <X size={14} weight="bold" />
            ) : (
              <Funnel size={14} weight={activeFacetFilterCount > 0 ? "fill" : "regular"} />
            )}
            <span>{filtersOpen ? t("library.closeFilters") : t("library.filters")}</span>
            {activeFacetFilterCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] tabular-nums ${
                  filtersOpen
                    ? "bg-[var(--bg)] text-[var(--accent)]"
                    : "bg-[var(--accent)] text-[var(--bg)]"
                }`}
              >
                {activeFacetFilterCount}
              </span>
            )}
          </button>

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

          {/* Batch Select Mode Toggle */}
          <button
            type="button"
            onClick={() => (selectionMode ? handleExitSelectionMode() : setSelectionMode(true))}
            aria-pressed={selectionMode}
            title={selectionMode ? "Exit batch selection mode" : "Select multiple works"}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              selectionMode
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]/50"
            }`}
          >
            <CheckSquare size={14} weight={selectionMode ? "fill" : "regular"} />
            <span>{selectionMode ? "Done" : "Select"}</span>
          </button>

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
      <div
        ref={scrollContainerRef}
        onScroll={(e) => setShowBackToTop(e.currentTarget.scrollTop > 280)}
        className="md:flex-1 md:overflow-y-auto px-4 sm:px-6 md:px-8 py-4 md:py-6 space-y-6"
      >
        {/* Active Facet Summary Chips */}
        {activeFacetFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            <span className="text-xs font-medium text-[var(--text-muted)] px-1">Active Filters:</span>
            {selectedTags.map((tagName) => (
              <span
                key={`inc-tag-${tagName}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent)]/12 text-xs text-[var(--accent)]"
              >
                <span className="font-mono font-semibold">+</span>
                <span>{localTagLabelMap.get(tagName) ?? tagName}</span>
                <button
                  type="button"
                  onClick={() => handleToggleLocalTag(tagName, "include")}
                  aria-label={`Remove ${tagName} filter`}
                  className="hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
            {excludedTags.map((tagName) => (
              <span
                key={`exc-tag-${tagName}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--error)]/50 bg-[var(--error)]/12 text-xs text-[var(--error)]"
              >
                <span className="font-mono font-semibold">-</span>
                <span>{localTagLabelMap.get(tagName) ?? tagName}</span>
                <button
                  type="button"
                  onClick={() => handleToggleLocalTag(tagName, "exclude")}
                  aria-label={`Remove excluded ${tagName} filter`}
                  className="hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
            {selectedCv && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent)]/12 text-xs text-[var(--accent)]">
                <span>CV: {selectedCv}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCv("");
                    setPage(1);
                  }}
                  aria-label="Clear CV filter"
                  className="hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            {selectedCircle && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent)]/12 text-xs text-[var(--accent)]"
              >
                <span>Circle: {selectedCircle}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCircle("");
                    setPage(1);
                  }}
                  aria-label="Clear Circle filter"
                  className="hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={handleClearFacetFilters}
              className="ml-auto text-xs font-mono text-[var(--text-muted)] hover:text-[var(--error)] underline underline-offset-2 px-1.5 cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}

        {/* Collapsible Local Library Facets Panel */}
        {filtersOpen && (
          <section
            aria-label="Local library tag, voice actor, and circle filters"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--border)]">
              <span className="text-xs font-medium text-[var(--text)]">
                Filter Local Library by Voice Actor, Circle, or Tag
              </span>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--bg)] text-xs font-medium text-[var(--text)] hover:border-[var(--error)]/60 hover:text-[var(--error)] transition-colors cursor-pointer"
              >
                <X size={12} weight="bold" />
                <span>Close</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="local-filter-cv"
                  className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1"
                >
                  Voice Actor (CV)
                </label>
                <select
                  id="local-filter-cv"
                  value={selectedCv}
                  onChange={(e) => {
                    setSelectedCv(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] cursor-pointer"
                >
                  <option value="">All Voice Actors ({localFacets.vas.length})</option>
                  {localFacets.vas.map((va) => (
                    <option key={va.name} value={va.name}>
                      {va.name} ({va.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="local-filter-circle"
                  className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1"
                >
                  Circle / Maker
                </label>
                <select
                  id="local-filter-circle"
                  value={selectedCircle}
                  onChange={(e) => {
                    setSelectedCircle(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] cursor-pointer"
                >
                  <option value="">All Circles ({localFacets.circles.length})</option>
                  {localFacets.circles.map((circle) => (
                    <option key={circle.name} value={circle.name}>
                      {circle.name} ({circle.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="local-filter-tag-search"
                  className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1"
                >
                  Filter Library Tags ({localFacets.tags.length})
                </label>
                <div className="relative">
                  <MagnifyingGlass
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                  />
                  <input
                    id="local-filter-tag-search"
                    type="text"
                    value={localTagFilterText}
                    onChange={(e) => setLocalTagFilterText(e.target.value)}
                    placeholder="Find local tag..."
                    className="w-full h-8 pl-7 pr-7 rounded-md border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  />
                  {localTagFilterText && (
                    <button
                      type="button"
                      onClick={() => setLocalTagFilterText("")}
                      aria-label="Clear local tag search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {filteredLocalTags.length > 0 ? (
              <div className="max-h-44 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-1.5 pt-1">
                {filteredLocalTags.map((tag) => {
                  const isInc = selectedTags.includes(tag.name);
                  const isExc = excludedTags.includes(tag.name);
                  const { primary: display } = resolveFacetDisplayLabel(tag, locale);
                  return (
                    <div
                      key={tag.name}
                      className={`group flex items-center justify-between rounded-md border px-2 py-1 text-xs transition-colors ${
                        isInc
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                          : isExc
                            ? "border-[var(--error)] bg-[var(--error)]/15 text-[var(--error)]"
                            : "border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text)] hover:border-[var(--accent)]/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleLocalTag(tag.name, "include")}
                        title={`Include ${display}`}
                        className="flex items-center gap-1 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {isInc && <Check size={11} weight="bold" className="shrink-0" />}
                        {isExc && <Minus size={11} weight="bold" className="shrink-0" />}
                        <span className={`truncate ${isExc ? "line-through opacity-80" : ""}`}>
                          {display}
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0 ml-1">
                        <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                          {tag.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleLocalTag(tag.name, "exclude")}
                          title={`Exclude ${display}`}
                          aria-label={`Exclude ${display}`}
                          className={`w-4 h-4 rounded flex items-center justify-center transition-opacity cursor-pointer ${
                            isExc
                              ? "bg-[var(--error)]/25 text-[var(--error)] opacity-100"
                              : "text-[var(--text-muted)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 hover:text-[var(--error)]"
                          }`}
                        >
                          <Minus size={10} weight="bold" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] py-2">
                No local tags match &ldquo;{localTagFilterText}&rdquo;.
              </p>
            )}
          </section>
        )}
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

        {selectionMode && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--surface)]">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono tabular-nums font-semibold text-[var(--accent)]">
                {selectedIds.size} selected
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={visibleItems.length === 0}
                onClick={handleToggleSelectAllOnPage}
                className="cursor-pointer border-[var(--border)]"
              >
                {visibleItems.length > 0 && visibleItems.every((entry) => selectedIds.has(entry.rj_id))
                  ? "Deselect page"
                  : `Select page (${visibleItems.length})`}
              </Button>
              {selectedIds.size > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setSelectedIds(new Set())}
                  className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Clear
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="destructive"
                size="xs"
                disabled={selectedIds.size === 0 || isBatchDeleting}
                onClick={() => {
                  setBatchDeleteFiles(false);
                  setBatchDialogOpen(true);
                }}
                className="cursor-pointer"
              >
                <Trash size={13} className="mr-1" />
                Delete Selected
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleExitSelectionMode}
                className="cursor-pointer border-[var(--border)]"
              >
                Cancel
              </Button>
            </div>
          </div>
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
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onToggleSelect={handleToggleSelect}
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
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={handleToggleSelectAllOnPage}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Floating Back to Top Shortcut */}
      {showBackToTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Back to top"
          title="Back to top of library"
          className="fixed bottom-20 right-6 md:absolute md:bottom-16 md:right-6 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--accent)]/60 bg-[var(--surface)]/95 backdrop-blur text-xs font-medium text-[var(--accent)] shadow-lg hover:bg-[var(--accent)] hover:text-[var(--bg)] transition-colors cursor-pointer"
        >
          <ArrowUp size={13} weight="bold" />
          <span>Back to top</span>
        </button>
      )}

      {/* Pagination Footer */}
      {totalCount > PAGE_SIZE && (
        <PaginationFooter
          page={page}
          totalPages={Math.max(1, Math.ceil(totalCount / PAGE_SIZE))}
          totalCount={totalCount}
          isLoading={isLoading}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      )}

      {/* Batch Delete Confirmation Dialog */}
      <Dialog
        open={batchDialogOpen}
        onOpenChange={(open) => {
          if (!isBatchDeleting) setBatchDialogOpen(open);
        }}
      >
        <DialogContent className="bg-[var(--surface)] border-[var(--border)] text-[var(--text)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Remove {selectedIds.size} selected work{selectedIds.size === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription className="text-[var(--text-muted)]">
              This removes the selected entries from your local library database.
            </DialogDescription>
          </DialogHeader>
          <label className="flex items-start gap-2.5 text-xs text-[var(--text)] cursor-pointer select-none py-2">
            <input
              type="checkbox"
              checked={batchDeleteFiles}
              disabled={isBatchDeleting}
              onChange={(e) => setBatchDeleteFiles(e.target.checked)}
              className="mt-0.5 accent-[var(--accent)]"
            />
            <span>
              Also delete downloaded files from disk
              <span className="block text-[var(--text-muted)] mt-0.5">
                Only folders inside your configured output directory can be deleted.
              </span>
            </span>
          </label>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBatchDeleting}
              onClick={() => setBatchDialogOpen(false)}
              className="cursor-pointer border-[var(--border)]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isBatchDeleting || selectedIds.size === 0}
              onClick={() => void handleConfirmBatchDelete()}
              className="cursor-pointer"
            >
              {isBatchDeleting ? "Deleting..." : `Remove (${selectedIds.size})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

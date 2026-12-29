import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowsClockwise,
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUp,
  Compass,
  DownloadSimple,
  Funnel,
} from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  DiscoverFacetBox,
  type TagBoxCategory,
} from "@/components/discover/DiscoverFacetBox";
import {
  DiscoverFilterBar,
  SORT_OPTIONS,
  type SearchMode,
  type SortOption,
  type WorkTypeFilter,
} from "@/components/discover/DiscoverFilterBar";
import { DiscoverWorkCard } from "@/components/discover/DiscoverWorkCard";
import {
  TrackTreeSelector,
  type TrackItem as SelectorTrackItem,
} from "@/components/download/TrackTreeSelector";
import { WorkInspectorModal } from "@/components/library/WorkInspectorModal";
import { CoverPreviewModal, type CoverPreviewTarget } from "@/components/media/CoverPreviewModal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePlayer } from "@/contexts/PlayerContext";
import { useI18n } from "@/contexts/LocaleContext";
import { useTranslation, type TranslatableWorkInput } from "@/contexts/TranslationContext";
import {
  api,
  type CatalogCircleItem,
  type CatalogTagItem,
  type CatalogVaItem,
  type LibraryItem,
  type PlayHistoryItem,
  type SearchHistoryItem,
  type SearchParams,
  type SearchWorkItem,
  type WorkFileNode,
} from "@/lib/api";
import {
  buildSearchKeyword,
  buildTagLookupIndex,
  formatModifierLabel,
  makeFacetKey,
  parseAsmrTokens,
  pickTagTextForLocale,
  resolveWorkTagLabel,
  type ActiveFacetChip,
  type FacetKind,
  type FacetPolarity,
  type SearchRecipe,
} from "@/lib/asmrQuery";
import { hasJapaneseOrChinese } from "@/lib/cjk";
import { formatWorkCode } from "@/lib/format";
import {
  clearDiscoverState,
  loadCachedTagTranslations,
  loadDiscoverState,
  loadSavedSearchRecipes,
  saveCachedTagTranslations,
  saveDiscoverState,
  saveSearchRecipes,
  type DiscoverSavedFacet,
  type DiscoverSavedState,
  type SavedSearchRecipe,
} from "@/lib/sessionMemory";
import {
  buildPlayerTracksFromNodes,
  collectLeafPaths,
  toSelectorTracks,
} from "@/lib/trackUtils";
import { translateTextsViaExtension } from "@/lib/translateBridge";

function resolveSavedSortOption(rawSort?: string): SortOption {
  const match = SORT_OPTIONS.find((opt) => opt.value === rawSort);
  return match ? match.value : "dl_count:desc";
}

function restoreSavedChips(facets: DiscoverSavedFacet[]): ActiveFacetChip[] {
  return facets.map((facet) => ({
    key: makeFacetKey(facet.kind, facet.value),
    kind: facet.kind,
    name: facet.value,
    label: facet.label !== facet.value ? facet.label : undefined,
    polarity: facet.polarity,
    strict: facet.strict,
  }));
}

export function DiscoverPage() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { locale, t } = useI18n();
  const { playQueue } = usePlayer();
  const {
    extensionStatus,
    prefs,
    translateAllActive,
    isTranslatingAll,
    toggleTranslateAll,
    ensureListTranslated,
  } = useTranslation();
  const attemptedAutoCatalogTagsRef = useRef<Set<string>>(new Set());

  const [initialSaved] = useState<DiscoverSavedState | null>(() => loadDiscoverState());

  // Search & filter state
  const [mode, setMode] = useState<SearchMode>(() => initialSaved?.mode ?? "keyword");
  const [rawQuery, setRawQuery] = useState(() => initialSaved?.query ?? "");
  const [activeChips, setActiveChips] = useState<ActiveFacetChip[]>(() =>
    initialSaved ? restoreSavedChips(initialSaved.selectedFacets) : [],
  );
  const [isTagBoxOpen, setIsTagBoxOpen] = useState(() => initialSaved?.tagBoxOpen ?? false);
  const [isFilterBarVisible, setIsFilterBarVisible] = useState(true);
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);
  const [tagBoxCategory, setTagBoxCategory] = useState<TagBoxCategory>("all");
  const [tagBoxFilter, setTagBoxFilter] = useState("");
  const [catalogTags, setCatalogTags] = useState<CatalogTagItem[]>([]);
  const [catalogVas, setCatalogVas] = useState<CatalogVaItem[]>([]);
  const [catalogCircles, setCatalogCircles] = useState<CatalogCircleItem[]>([]);
  const [isLoadingCatalogFacets, setIsLoadingCatalogFacets] = useState(false);
  const [cachedTagTranslations, setCachedTagTranslations] = useState<Record<string, string>>(() =>
    loadCachedTagTranslations(locale),
  );

  useEffect(() => {
    setCachedTagTranslations(loadCachedTagTranslations(locale));
    attemptedAutoCatalogTagsRef.current.clear();
  }, [locale]);
  const [isTranslatingCatalogTags, setIsTranslatingCatalogTags] = useState(false);
  const [savedRecipes, setSavedRecipes] = useState<SavedSearchRecipe[]>(() =>
    loadSavedSearchRecipes(),
  );
  const [isSavingRecipe, setIsSavingRecipe] = useState(false);
  const [recipeNameInput, setRecipeNameInput] = useState("");

  const [sortOption, setSortOption] = useState<SortOption>(() =>
    resolveSavedSortOption(initialSaved?.sort),
  );
  const [subtitledOnly, setSubtitledOnly] = useState(() => initialSaved?.subtitledOnly ?? false);
  const [hidePlayed, setHidePlayed] = useState(() => initialSaved?.hideHeard ?? false);
  const [workType, setWorkType] = useState<WorkTypeFilter>(() => initialSaved?.workType ?? "");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [previewCoverTarget, setPreviewCoverTarget] = useState<CoverPreviewTarget | null>(null);

  // Results & pagination state
  const [works, setWorks] = useState<SearchWorkItem[]>([]);
  const [page, setPage] = useState(() => initialSaved?.page ?? 1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // History & play progress
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [playHistoryMap, setPlayHistoryMap] = useState<Map<string, PlayHistoryItem>>(
    () => new Map(),
  );

  // Card action states
  const [queueingIds, setQueueingIds] = useState<Set<string>>(new Set());
  const [queuedIds, setQueuedIds] = useState<Set<string>>(new Set());
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);

  // Selective tracks modal state
  const [modalWork, setModalWork] = useState<SearchWorkItem | null>(null);
  const [inspectorWork, setInspectorWork] = useState<LibraryItem | null>(null);
  const [modalTracks, setModalTracks] = useState<SelectorTrackItem[]>([]);
  const [modalSelectedPaths, setModalSelectedPaths] = useState<Set<string>>(new Set());
  const [modalLoading, setModalLoading] = useState(false);
  const [modalQueueing, setModalQueueing] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const searchReqIdRef = useRef(0);
  const modalReqIdRef = useRef(0);
  const didMountSaveRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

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
      const containerTop = scrollContainerRef.current?.scrollTop ?? 0;
      setShowBackToTop(containerTop > 280 || window.scrollY > 280);
    };
    window.addEventListener("scroll", onWinScroll, { passive: true });
    return () => window.removeEventListener("scroll", onWinScroll);
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.getSearchHistory(15);
      setHistory(res.history ?? []);
    } catch {
      // Non-fatal if search history fails during startup
    }
  }, []);

  const loadPlayHistory = useCallback(async () => {
    try {
      const res = await api.getPlayHistory(500);
      const map = new Map<string, PlayHistoryItem>();
      for (const item of res.items ?? []) {
        const code = formatWorkCode(item.rj_id);
        if (code && !map.has(code)) {
          map.set(code, item);
        }
      }
      setPlayHistoryMap(map);
    } catch {
      // Non-fatal if play history fails during startup
    }
  }, []);

  const loadCatalogFacets = useCallback(async () => {
    setIsLoadingCatalogFacets(true);
    try {
      const [tagsRes, vasRes, circlesRes] = await Promise.all([
        api.getCatalogTags().catch(() => ({ tags: [] })),
        api.getCatalogVas().catch(() => ({ vas: [] })),
        api.getCatalogCircles().catch(() => ({ circles: [] })),
      ]);
      setCatalogTags(tagsRes.tags ?? []);
      setCatalogVas(vasRes.vas ?? []);
      setCatalogCircles(circlesRes.circles ?? []);
    } finally {
      setIsLoadingCatalogFacets(false);
    }
  }, []);

  const tagLookup = useMemo(
    () => buildTagLookupIndex(catalogTags, cachedTagTranslations),
    [catalogTags, cachedTagTranslations],
  );

  const executeSearch = useCallback(
    async (
      targetPage = 1,
      overrides?: {
        mode?: SearchMode;
        query?: string;
        chips?: ActiveFacetChip[];
        sort?: SortOption;
        subtitled?: boolean;
        workType?: WorkTypeFilter;
        minPrice?: string;
        maxPrice?: string;
      },
    ) => {
      const activeMode = overrides?.mode ?? mode;
      const activeRawQuery = overrides?.query ?? rawQuery;
      const currentChips = overrides?.chips ?? activeChips;
      const activeSort = overrides?.sort ?? sortOption;
      const activeSubtitled = overrides?.subtitled ?? subtitledOnly;
      const activeWorkType = overrides?.workType ?? workType;
      const activeMinPrice = overrides?.minPrice ?? minPrice;
      const activeMaxPrice = overrides?.maxPrice ?? maxPrice;

      const [sortField, sortOrder] = activeSort.split(":") as [string, "asc" | "desc"];
      const parsedMin = Number.parseInt(activeMinPrice, 10);
      const parsedMax = Number.parseInt(activeMaxPrice, 10);

      const params: SearchParams = {
        keyword: buildSearchKeyword(activeMode, activeRawQuery, currentChips, tagLookup),
        page: targetPage,
        sort: sortField,
        order: sortOrder,
        subtitled: activeSubtitled || undefined,
        work_type: activeWorkType || undefined,
        min_price: Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : undefined,
        max_price: Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : undefined,
      };

      const reqId = ++searchReqIdRef.current;
      setIsLoading(true);
      setErrorMsg(null);
      setHasSearched(true);

      try {
        const res = await api.searchWorks(params);
        if (reqId !== searchReqIdRef.current) return;
        setWorks(res.works ?? []);
        setPage(res.page ?? targetPage);
        setTotalPages(Math.max(1, res.total_pages ?? 1));
        setTotalCount(res.total_count ?? 0);
        if (params.keyword && targetPage === 1) {
          void loadHistory();
        }
      } catch (err) {
        if (reqId !== searchReqIdRef.current) return;
        const message = err instanceof Error ? err.message : "Failed to query online catalog.";
        setErrorMsg(message);
        toast.error(message);
      } finally {
        if (reqId === searchReqIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [
      mode,
      rawQuery,
      activeChips,
      sortOption,
      subtitledOnly,
      workType,
      minPrice,
      maxPrice,
      tagLookup,
      loadHistory,
    ],
  );

  useEffect(() => {
    void loadHistory();
    void loadCatalogFacets();
    void loadPlayHistory();
    void executeSearch(initialSaved?.page ?? 1);
    // Initial catalog load on mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (!didMountSaveRef.current) {
      didMountSaveRef.current = true;
      if (!initialSaved) return;
    }
    saveDiscoverState({
      mode,
      query: rawQuery,
      page,
      sort: sortOption,
      workType,
      subtitledOnly,
      hideHeard: hidePlayed,
      selectedFacets: activeChips.map((chip) => ({
        kind: chip.kind,
        value: chip.name,
        label: chip.label ?? chip.name,
        polarity: chip.polarity,
        strict: chip.strict,
      })),
      tagBoxOpen: isTagBoxOpen,
    });
  }, [
    mode,
    rawQuery,
    page,
    sortOption,
    workType,
    subtitledOnly,
    hidePlayed,
    activeChips,
    isTagBoxOpen,
    initialSaved,
  ]);

  useEffect(() => {
    const onWorkPlayed = (e: Event) => {
      const detail = (e as CustomEvent<{ rjId?: string; isPlayed?: boolean }>).detail;
      if (detail?.rjId) {
        const targetCode = formatWorkCode(detail.rjId);
        setWorks((prev) =>
          prev.map((w) =>
            formatWorkCode(w.rj_id) === targetCode
              ? { ...w, is_played: detail.isPlayed ?? true }
              : w,
          ),
        );
        setInspectorWork((prev) =>
          prev && formatWorkCode(prev.rj_id) === targetCode
            ? { ...prev, is_played: detail.isPlayed ?? true }
            : prev,
        );
      }
      void loadPlayHistory();
    };
    window.addEventListener("asmr:work-played", onWorkPlayed);
    return () => window.removeEventListener("asmr:work-played", onWorkPlayed);
  }, [loadPlayHistory]);

  const activeChipMap = useMemo(() => {
    const map = new Map<string, ActiveFacetChip>();
    for (const chip of activeChips) {
      map.set(chip.key, chip);
    }
    return map;
  }, [activeChips]);

  const handleSetFacetPolarity = (
    kind: FacetKind,
    name: string,
    polarity: FacetPolarity | null,
    label?: string,
  ) => {
    const key = makeFacetKey(kind, name);
    const nextChips =
      polarity === null
        ? activeChips.filter((c) => c.key !== key)
        : activeChips.some((c) => c.key === key)
          ? activeChips.map((c) => (c.key === key ? { ...c, polarity } : c))
          : [...activeChips, { key, kind, name, label, polarity }];
    setActiveChips(nextChips);
    void executeSearch(1, { chips: nextChips });
  };

  const handleToggleFacet = (
    kind: FacetKind,
    name: string,
    preferredPolarity: FacetPolarity = "include",
    label?: string,
  ) => {
    const key = makeFacetKey(kind, name);
    const existing = activeChipMap.get(key);
    if (existing) {
      if (existing.polarity === preferredPolarity) {
        handleSetFacetPolarity(kind, name, null);
      } else {
        handleSetFacetPolarity(kind, name, preferredPolarity, label);
      }
    } else {
      handleSetFacetPolarity(kind, name, preferredPolarity, label);
    }
  };

  const handleToggleTagStrict = (name: string) => {
    const key = makeFacetKey("tag", name);
    const nextChips = activeChips.map((chip) =>
      chip.key === key && chip.kind === "tag" ? { ...chip, strict: !chip.strict } : chip,
    );
    setActiveChips(nextChips);
    void executeSearch(1, { chips: nextChips });
  };

  const getScalarModifier = (kind: FacetKind): string => {
    const found = activeChips.find((chip) => chip.kind === kind);
    return found ? found.name : "";
  };

  const handleSetScalarModifier = (kind: FacetKind, rawVal: string) => {
    const val = rawVal.trim();
    const cleaned = activeChips.filter((chip) => chip.kind !== kind);
    const nextChips = val
      ? [
          ...cleaned,
          {
            key: makeFacetKey(kind, val),
            kind,
            name: val,
            label: formatModifierLabel(kind, val),
            polarity: "include" as FacetPolarity,
          },
        ]
      : cleaned;

    // Resolve Free ($price:0$) vs JPY Min/Max contradiction automatically
    if (kind === "price" && val === "0") {
      setMinPrice("");
      setMaxPrice("");
      setActiveChips(nextChips);
      void executeSearch(1, { chips: nextChips, minPrice: "", maxPrice: "" });
      return;
    }

    setActiveChips(nextChips);
    void executeSearch(1, { chips: nextChips });
  };

  const handleMinPriceChange = (val: string) => {
    setMinPrice(val);
    const parsed = Number.parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed > 0 && getScalarModifier("price") === "0") {
      setActiveChips((prev) => prev.filter((c) => c.kind !== "price"));
    }
  };

  const handleMaxPriceChange = (val: string) => {
    setMaxPrice(val);
    const parsed = Number.parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed > 0 && getScalarModifier("price") === "0") {
      setActiveChips((prev) => prev.filter((c) => c.kind !== "price"));
    }
  };

  const handleClearAllChips = () => {
    setActiveChips([]);
    setIsSavingRecipe(false);
    void executeSearch(1, { chips: [] });
  };

  const untranslatedCjkTags = useMemo(
    () =>
      catalogTags.filter(
        (tag) =>
          !pickTagTextForLocale(tag, locale) &&
          !cachedTagTranslations[tag.name] &&
          (locale !== "en" || hasJapaneseOrChinese(tag.name)),
      ),
    [catalogTags, cachedTagTranslations, locale],
  );

  const handleTranslateCatalogTags = useCallback(
    async (quiet = false) => {
      if (untranslatedCjkTags.length === 0) return;
      if (!extensionStatus.installed || !extensionStatus.configured) {
        if (!quiet) {
          toast.info(
            "Connect the Translate Web extension in Settings to translate unknown CJK tags.",
          );
        }
        return;
      }
      setIsTranslatingCatalogTags(true);
      try {
        const targetNames = untranslatedCjkTags.slice(0, 150).map((t) => t.name);
        for (const name of targetNames) {
          attemptedAutoCatalogTagsRef.current.add(name);
        }
        const targetLocale =
          locale === "en"
            ? prefs.targetLang && prefs.targetLang !== "extension"
              ? prefs.targetLang
              : "en"
            : locale;
        const res = await translateTextsViaExtension(targetNames, targetLocale, "auto");
        setCachedTagTranslations((prev) => {
          const merged = { ...prev };
          let updated = 0;
          for (let i = 0; i < targetNames.length; i += 1) {
            const translated = (res.translatedTexts[i] || "").trim();
            if (translated && translated.toLowerCase() !== targetNames[i].toLowerCase()) {
              merged[targetNames[i]] = translated;
              updated += 1;
            }
          }
          saveCachedTagTranslations(merged, locale);
          if (!quiet || updated > 0) {
            toast.success(`Translated ${updated} CJK tag${updated === 1 ? "" : "s"}.`);
          }
          return merged;
        });
      } catch (err) {
        if (!quiet) {
          toast.error(err instanceof Error ? err.message : "Failed to translate catalog tags.");
        }
      } finally {
        setIsTranslatingCatalogTags(false);
      }
    },
    [
      untranslatedCjkTags,
      extensionStatus.installed,
      extensionStatus.configured,
      prefs.targetLang,
    ],
  );

  useEffect(() => {
    if (!isTagBoxOpen || isTranslatingCatalogTags) return;
    if (!(prefs.autoPage || translateAllActive)) return;
    if (!extensionStatus.installed || !extensionStatus.configured) return;
    const pending = untranslatedCjkTags.some(
      (tag) => !attemptedAutoCatalogTagsRef.current.has(tag.name),
    );
    if (pending) {
      void handleTranslateCatalogTags(true);
    }
  }, [
    isTagBoxOpen,
    isTranslatingCatalogTags,
    prefs.autoPage,
    translateAllActive,
    extensionStatus.installed,
    extensionStatus.configured,
    untranslatedCjkTags,
    handleTranslateCatalogTags,
  ]);

  const handleApplyQueryString = (queryStr: string) => {
    const { chips, remainder } = parseAsmrTokens(queryStr, tagLookup);
    if (chips.length > 0) {
      const hasFreePrice = chips.some((c) => c.kind === "price" && c.name === "0");
      setMode("keyword");
      setActiveChips(chips);
      setRawQuery(remainder);
      if (hasFreePrice) {
        setMinPrice("");
        setMaxPrice("");
      }
      void executeSearch(1, {
        mode: "keyword",
        query: remainder,
        chips,
        ...(hasFreePrice ? { minPrice: "", maxPrice: "" } : {}),
      });
      return;
    }
    setMode("keyword");
    setActiveChips([]);
    setRawQuery(queryStr);
    void executeSearch(1, { mode: "keyword", query: queryStr, chips: [] });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode !== "custom" && rawQuery.includes("$")) {
      const { chips: extracted, remainder } = parseAsmrTokens(rawQuery, tagLookup);
      if (extracted.length > 0) {
        const mergedMap = new Map<string, ActiveFacetChip>(
          activeChips.map((chip) => [chip.key, chip]),
        );
        for (const item of extracted) {
          mergedMap.set(item.key, item);
        }
        const merged = Array.from(mergedMap.values());
        const hasFreePrice = extracted.some((c) => c.kind === "price" && c.name === "0");
        setActiveChips(merged);
        setRawQuery(remainder);
        if (hasFreePrice) {
          setMinPrice("");
          setMaxPrice("");
        }
        void executeSearch(1, {
          query: remainder,
          chips: merged,
          ...(hasFreePrice ? { minPrice: "", maxPrice: "" } : {}),
        });
        return;
      }
    }
    void executeSearch(1);
  };

  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    const label = recipeNameInput.trim();
    const compiledQuery = buildSearchKeyword(mode, rawQuery, activeChips, tagLookup);
    if (!label || !compiledQuery) return;
    const nextRecipe: SavedSearchRecipe = {
      id: `user-${Date.now()}`,
      name: label,
      query: compiledQuery,
    };
    const updated = [nextRecipe, ...savedRecipes.filter((r) => r.name !== label)];
    setSavedRecipes(updated);
    saveSearchRecipes(updated);
    setRecipeNameInput("");
    setIsSavingRecipe(false);
    toast.success(`Saved recipe "${label}".`);
  };

  const handleDeleteRecipe = (recipeId: string) => {
    const updated = savedRecipes.filter((r) => r.id !== recipeId);
    setSavedRecipes(updated);
    saveSearchRecipes(updated);
  };

  const handleModeChange = (nextMode: SearchMode) => {
    const syncFacetCategory = (target: "tag" | "va" | "circle") => {
      if (target === "tag") {
        if (tagBoxCategory === "va" || tagBoxCategory === "circle") {
          setTagBoxCategory("all");
        }
      } else {
        setTagBoxCategory(target);
      }
    };

    if (nextMode === "tag" || nextMode === "va" || nextMode === "circle") {
      if (mode === nextMode) {
        const willOpen = !isTagBoxOpen;
        setIsTagBoxOpen(willOpen);
        if (willOpen) {
          syncFacetCategory(nextMode);
        }
        return;
      }
      setMode(nextMode);
      setIsTagBoxOpen(true);
      syncFacetCategory(nextMode);
      return;
    }

    setMode(nextMode);
  };

  const handleResetFilters = () => {
    const hasPersistedChanges =
      mode !== "keyword" ||
      rawQuery !== "" ||
      page !== 1 ||
      sortOption !== "dl_count:desc" ||
      workType !== "" ||
      subtitledOnly ||
      hidePlayed ||
      activeChips.length > 0 ||
      isTagBoxOpen;
    if (hasPersistedChanges) {
      skipNextSaveRef.current = true;
    }
    clearDiscoverState();
    setMode("keyword");
    setRawQuery("");
    setSortOption("dl_count:desc");
    setSubtitledOnly(false);
    setHidePlayed(false);
    setWorkType("");
    setMinPrice("");
    setMaxPrice("");
    setActiveChips((prev) => (prev.length === 0 ? prev : []));
    setIsTagBoxOpen(false);
    setPage(1);
    void executeSearch(1, {
      mode: "keyword",
      query: "",
      chips: [],
      sort: "dl_count:desc",
      subtitled: false,
      workType: "",
      minPrice: "",
      maxPrice: "",
    });
  };

  const hasActiveFilters =
    mode !== "keyword" ||
    rawQuery.trim() !== "" ||
    activeChips.length > 0 ||
    sortOption !== "dl_count:desc" ||
    subtitledOnly ||
    hidePlayed ||
    workType !== "" ||
    minPrice !== "" ||
    maxPrice !== "" ||
    page > 1;

  const activeScalarFilterCount = useMemo(() => {
    const scalarChips = activeChips.filter(
      (c) =>
        c.kind === "rate" ||
        c.kind === "sell" ||
        c.kind === "duration" ||
        c.kind === "age" ||
        c.kind === "lang" ||
        c.kind === "price",
    ).length;
    return scalarChips + (minPrice.trim() ? 1 : 0) + (maxPrice.trim() ? 1 : 0);
  }, [activeChips, minPrice, maxPrice]);

  const hiddenFilterCount =
    activeChips.length +
    (minPrice.trim() ? 1 : 0) +
    (maxPrice.trim() ? 1 : 0) +
    (subtitledOnly ? 1 : 0) +
    (hidePlayed ? 1 : 0) +
    (workType !== "" ? 1 : 0);

  const handleQueueAll = async (work: SearchWorkItem) => {
    setQueueingIds((prev) => new Set(prev).add(work.rj_id));
    try {
      await api.addToQueue([work.rj_id]);
      setQueuedIds((prev) => new Set(prev).add(work.rj_id));
      toast.success(`Added ${work.rj_id} to download queue.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to queue ${work.rj_id}`);
    } finally {
      setQueueingIds((prev) => {
        const next = new Set(prev);
        next.delete(work.rj_id);
        return next;
      });
    }
  };

  const handleOpenSelectFiles = async (work: SearchWorkItem) => {
    const reqId = ++modalReqIdRef.current;
    setModalWork(work);
    setModalTracks([]);
    setModalSelectedPaths(new Set());
    setModalError(null);
    setModalLoading(true);
    try {
      const rawTracks = await api.getWorkTracks(work.rj_id);
      if (reqId !== modalReqIdRef.current) return;
      const selectorTracks = toSelectorTracks(rawTracks);
      setModalTracks(selectorTracks);
      setModalSelectedPaths(collectLeafPaths(selectorTracks));
    } catch (err) {
      if (reqId !== modalReqIdRef.current) return;
      setModalError(err instanceof Error ? err.message : "Failed to load track list.");
    } finally {
      if (reqId === modalReqIdRef.current) {
        setModalLoading(false);
      }
    }
  };

  const handleQueueSelectedFiles = async () => {
    if (!modalWork || modalSelectedPaths.size === 0) return;
    setModalQueueing(true);
    try {
      const paths = Array.from(modalSelectedPaths);
      await api.addToQueue([modalWork.rj_id], { [modalWork.rj_id]: paths });
      setQueuedIds((prev) => new Set(prev).add(modalWork.rj_id));
      toast.success(`Queued ${modalWork.rj_id} (${paths.length} selected files).`);
      setModalWork(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue selected files.");
    } finally {
      setModalQueueing(false);
    }
  };

  const handlePreviewAudio = async (work: SearchWorkItem) => {
    setPreviewLoadingId(work.rj_id);
    try {
      const res = await api.getWorkPreview(work.rj_id);
      const streams = res.streams ?? [];
      if (streams.length === 0) {
        toast.info(`No audio streams found to preview for ${work.rj_id}.`);
        return;
      }
      const previewNodes: WorkFileNode[] = streams.map((stream, index) => ({
        id: `preview:${work.rj_id}:${index}`,
        name: stream.title,
        title: stream.title,
        rel_path: `${index}:${stream.title}`,
        type: "audio",
        stream_url: stream.url,
      }));
      const playerTracks = buildPlayerTracksFromNodes(previewNodes, {
        workCode: work.rj_id,
        title: work.title,
        coverUrl: work.cover_url || undefined,
      });
      playQueue(playerTracks, 0);
      toast.success(`Playing preview for ${work.rj_id} (${playerTracks.length} tracks).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load audio preview.");
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleExploreWork = (work: SearchWorkItem) => {
    setInspectorWork({
      rj_id: work.rj_id,
      title: work.title,
      circle: work.circle,
      downloaded_at: work.release_date,
      size_bytes: 0,
      local_path: "",
      cover_url: work.cover_url,
      rating: work.rating,
      tags: work.tags
        .map((t, idx) =>
          resolveWorkTagLabel(
            t,
            work.tag_items?.[idx],
            t,
            cachedTagTranslations,
            tagLookup,
            locale,
          ).queryName,
        )
        .join(", "),
      tag_items: work.tag_items,
      cv: work.cv.join(", "),
      is_played: Boolean(work.is_played),
      source: work.in_library ? "local" : "online",
    });
  };

  const handleTogglePlayed = async (work: SearchWorkItem) => {
    const nextPlayed = !work.is_played;
    try {
      if (nextPlayed) {
        await api.savePlayHistory({
          rj_id: work.rj_id,
          title: work.title,
          cover_url: work.cover_url || "",
          track_path: "",
          track_title: "Marked as heard",
          position_sec: 0,
        });
        toast.success(`Marked ${work.rj_id} as Heard.`);
      } else {
        await api.removePlayHistory(work.rj_id);
        toast.success(`Unmarked ${work.rj_id} as Heard.`);
      }
      setWorks((prev) =>
        prev.map((item) =>
          item.rj_id === work.rj_id ? { ...item, is_played: nextPlayed } : item,
        ),
      );
      void loadPlayHistory();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update heard status.");
    }
  };

  const displayedWorks = useMemo(
    () => (hidePlayed ? works.filter((w) => !w.is_played) : works),
    [works, hidePlayed],
  );

  const translatableWorks = useMemo<TranslatableWorkInput[]>(
    () =>
      works.map((w) => ({
        rj_id: w.rj_id,
        title: w.title,
        circle: w.circle,
        tags: w.tags,
        cv: w.cv,
      })),
    [works],
  );

  useEffect(() => {
    if (translatableWorks.length > 0) {
      void ensureListTranslated(translatableWorks);
    }
  }, [translatableWorks, ensureListTranslated]);

  return (
    <div className="relative min-h-full md:h-full md:overflow-hidden flex flex-col">
      {/* Header */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 md:px-8 py-4 md:py-5 border-b border-[var(--border)] bg-[var(--surface)]">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--text)]">
            {t("discover.title")}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono tabular-nums">
            {isLoading
              ? t("discover.subtitleQuerying")
              : hasSearched
                ? `${totalCount.toLocaleString()} catalog result${totalCount === 1 ? "" : "s"} · Page ${page} / ${totalPages}`
                : t("discover.subtitleIdle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={isFilterBarVisible ? "outline" : "default"}
            size="sm"
            aria-expanded={isFilterBarVisible}
            onClick={() => setIsFilterBarVisible((prev) => !prev)}
            title={
              isFilterBarVisible
                ? t("discover.hideFilters")
                : t("discover.showFilters")
            }
            className={`cursor-pointer ${
              isFilterBarVisible
                ? "border-[var(--border)] text-[var(--text)]"
                : "bg-[var(--accent)] text-[var(--bg)] hover:bg-[var(--accent)]/90"
            }`}
          >
            <Funnel
              size={14}
              weight={!isFilterBarVisible || hiddenFilterCount > 0 ? "fill" : "regular"}
              className="mr-1.5"
            />
            <span>
              {isFilterBarVisible
                ? t("discover.hideFilters")
                : `${t("discover.showFilters")}${hiddenFilterCount > 0 ? ` (${hiddenFilterCount})` : ""}`}
            </span>
            {isFilterBarVisible ? (
              <CaretUp size={12} className="ml-1.5" />
            ) : (
              <CaretDown size={12} className="ml-1.5" />
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void executeSearch(page)}
            disabled={isLoading}
            className="cursor-pointer border-[var(--border)]"
          >
            <ArrowsClockwise
              size={14}
              className={`${isLoading && !shouldReduceMotion ? "animate-spin " : ""}mr-1.5`}
            />
            {t("common.refresh")}
          </Button>
        </div>
      </div>

      {/* Unified Scrollable Search + Filter Composer + Results Grid */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => setShowBackToTop(e.currentTarget.scrollTop > 280)}
        className="md:flex-1 md:overflow-y-auto px-4 sm:px-6 md:px-8 py-4 md:py-6"
      >
        {isFilterBarVisible && (
        <DiscoverFilterBar
          mode={mode}
          onModeChange={handleModeChange}
          rawQuery={rawQuery}
          onRawQueryChange={setRawQuery}
          onSubmitSearch={handleSubmit}
          isLoading={isLoading}
          shouldReduceMotion={shouldReduceMotion}
          isTagBoxOpen={isTagBoxOpen}
          onToggleTagBox={() => setIsTagBoxOpen((prev) => !prev)}
          catalogTagCount={catalogTags.length}
          activeChips={activeChips}
          tagLookup={tagLookup}
          cachedTagTranslations={cachedTagTranslations}
          onSetFacetPolarity={handleSetFacetPolarity}
          onToggleTagStrict={handleToggleTagStrict}
          onClearAllChips={handleClearAllChips}
          savedRecipes={savedRecipes}
          isSavingRecipe={isSavingRecipe}
          onSetIsSavingRecipe={setIsSavingRecipe}
          recipeNameInput={recipeNameInput}
          onRecipeNameInputChange={setRecipeNameInput}
          onSaveRecipe={handleSaveRecipe}
          onApplyRecipe={(r: SearchRecipe) => handleApplyQueryString(r.query)}
          onDeleteRecipe={handleDeleteRecipe}
          sortOption={sortOption}
          onSortChange={(next) => {
            setSortOption(next);
            void executeSearch(1, { sort: next });
          }}
          subtitledOnly={subtitledOnly}
          onToggleSubtitledOnly={() => {
            const next = !subtitledOnly;
            setSubtitledOnly(next);
            void executeSearch(1, { subtitled: next });
          }}
          hidePlayed={hidePlayed}
          onToggleHidePlayed={() => setHidePlayed((prev) => !prev)}
          translateAllActive={translateAllActive}
          isTranslatingAll={isTranslatingAll}
          extensionInstalled={extensionStatus.installed}
          extensionConfigured={extensionStatus.configured}
          extensionChecked={extensionStatus.checked}
          onToggleTranslateAll={() => void toggleTranslateAll(translatableWorks)}
          workType={workType}
          onWorkTypeChange={(wt) => {
            setWorkType(wt);
            void executeSearch(1, { workType: wt });
          }}
          isAdvancedFiltersOpen={isAdvancedFiltersOpen}
          onToggleAdvancedFilters={() => setIsAdvancedFiltersOpen((prev) => !prev)}
          activeScalarFilterCount={activeScalarFilterCount}
          scalarValues={{
            rate: getScalarModifier("rate"),
            sell: getScalarModifier("sell"),
            duration: getScalarModifier("duration"),
            age: getScalarModifier("age"),
            lang: getScalarModifier("lang"),
            price: getScalarModifier("price"),
          }}
          onSetScalarModifier={handleSetScalarModifier}
          minPrice={minPrice}
          maxPrice={maxPrice}
          onMinPriceChange={handleMinPriceChange}
          onMaxPriceChange={handleMaxPriceChange}
          onTriggerPriceSearch={() => void executeSearch(1)}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
          history={history}
          onHistoryClick={handleApplyQueryString}
        >
          {isTagBoxOpen && (
            <DiscoverFacetBox
              category={tagBoxCategory}
              onCategoryChange={setTagBoxCategory}
              filterText={tagBoxFilter}
              onFilterTextChange={setTagBoxFilter}
              catalogTags={catalogTags}
              catalogVas={catalogVas}
              catalogCircles={catalogCircles}
              cachedTagTranslations={cachedTagTranslations}
              activeChipMap={activeChipMap}
              isLoading={isLoadingCatalogFacets}
              shouldReduceMotion={shouldReduceMotion}
              untranslatedCjkCount={untranslatedCjkTags.length}
              isTranslatingCjk={isTranslatingCatalogTags}
              extensionReady={extensionStatus.installed && extensionStatus.configured}
              onTranslateCjkTags={() => void handleTranslateCatalogTags()}
              onToggleFacet={handleToggleFacet}
              onClose={() => setIsTagBoxOpen(false)}
            />
          )}
        </DiscoverFilterBar>
        )}
        {errorMsg ? (
          <div className="max-w-lg mx-auto my-12 rounded-lg border border-[var(--error)]/40 bg-[var(--surface)] p-6 text-center space-y-3">
            <p className="text-sm font-medium text-[var(--text)]">Catalog request failed</p>
            <p className="text-xs text-[var(--text-muted)]">{errorMsg}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void executeSearch(page)}
              className="cursor-pointer"
            >
              Retry Search
            </Button>
          </div>
        ) : isLoading && works.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className={`h-52 rounded-lg border border-[var(--border)] bg-[var(--surface)] ${
                  shouldReduceMotion ? "" : "animate-pulse"
                }`}
              />
            ))}
          </div>
        ) : displayedWorks.length === 0 ? (
          <div className="max-w-md mx-auto my-14 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-md border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center">
              <Compass size={22} className="text-[var(--accent)]" />
            </div>
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              No matching works found
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Try broadening your search syntax, clearing price filters, or switching between Keyword and Raw Query modes.
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="cursor-pointer border-[var(--border)] mt-1"
              >
                Reset filters
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {displayedWorks.map((work) => (
              <DiscoverWorkCard
                key={work.rj_id}
                work={work}
                playProgress={playHistoryMap.get(formatWorkCode(work.rj_id))}
                isQueueing={queueingIds.has(work.rj_id)}
                isQueued={queuedIds.has(work.rj_id)}
                isPreviewLoading={previewLoadingId === work.rj_id}
                activeChipMap={activeChipMap}
                tagLookup={tagLookup}
                tagTranslations={cachedTagTranslations}
                onQueueAll={handleQueueAll}
                onSelectFiles={handleOpenSelectFiles}
                onPreviewAudio={handlePreviewAudio}
                onExploreWork={handleExploreWork}
                onPreviewCover={setPreviewCoverTarget}
                onTogglePlayed={(item) => void handleTogglePlayed(item)}
                onToggleFacet={handleToggleFacet}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating Back to Top Shortcut */}
      {showBackToTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label={t("common.backToTop")}
          title={t("common.backToTop")}
          className="fixed bottom-20 right-6 md:absolute md:bottom-16 md:right-6 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--accent)]/60 bg-[var(--surface)]/95 backdrop-blur text-xs font-medium text-[var(--accent)] shadow-lg hover:bg-[var(--accent)] hover:text-[var(--bg)] transition-colors cursor-pointer"
        >
          <ArrowUp size={13} weight="bold" />
          <span>{t("common.backToTop")}</span>
        </button>
      )}

      {/* Pagination Footer */}
      <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 md:px-8 py-3 border-t border-[var(--border)] bg-[var(--surface)]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page <= 1}
          onClick={() => void executeSearch(page - 1)}
          className="cursor-pointer border-[var(--border)]"
        >
          <CaretLeft size={14} className="mr-1" />
          {t("common.prev")}
        </Button>

        <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          Page <span className="text-[var(--text)] font-semibold">{page}</span> / {totalPages}
          <span className="ml-2">({totalCount.toLocaleString()} total)</span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page >= totalPages}
          onClick={() => void executeSearch(page + 1)}
          className="cursor-pointer border-[var(--border)]"
        >
          {t("common.next")}
          <CaretRight size={14} className="ml-1" />
        </Button>
      </div>

      {/* Selective Track Tree Modal */}
      <Dialog
        open={modalWork !== null}
        onOpenChange={(open) => {
          if (!open) {
            modalReqIdRef.current += 1;
            setModalWork(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]">
          <DialogHeader className="min-w-0 pr-8">
            <DialogTitle className="font-display text-base font-semibold flex items-center gap-2 min-w-0">
              {modalWork && (
                <span className="shrink-0 px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] font-mono tabular-nums text-xs text-[var(--accent)]">
                  {modalWork.rj_id}
                </span>
              )}
              <span className="truncate min-w-0" title={modalWork?.title}>
                {modalWork?.title ?? "Select Tracks"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--text-muted)]">
              Choose the specific tracks or folders to queue for download.
            </DialogDescription>
          </DialogHeader>

          {modalLoading ? (
            <div className="h-72 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <ArrowsClockwise
                size={16}
                className={`${shouldReduceMotion ? "" : "animate-spin "}text-[var(--accent)]`}
              />
              Loading remote file tree...
            </div>
          ) : modalError ? (
            <div className="h-48 flex flex-col items-center justify-center gap-2 text-center">
              <p className="text-xs text-[var(--error)]">{modalError}</p>
            </div>
          ) : (
            <div className="space-y-3 min-w-0">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setModalSelectedPaths(collectLeafPaths(modalTracks))}
                  className="cursor-pointer border-[var(--border)]"
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setModalSelectedPaths(collectLeafPaths(modalTracks, "audio"))}
                  className="cursor-pointer border-[var(--border)]"
                >
                  Audio Only
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setModalSelectedPaths(new Set())}
                  className="cursor-pointer border-[var(--border)]"
                >
                  Clear
                </Button>
              </div>
              <div className="h-80">
                <TrackTreeSelector
                  tree={modalTracks}
                  selectedPaths={modalSelectedPaths}
                  onSelectionChange={setModalSelectedPaths}
                />
              </div>
            </div>
          )}

          <DialogFooter className="bg-[var(--bg)]/60 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalWork(null)}
              className="cursor-pointer border-[var(--border)]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={modalLoading || modalQueueing || modalSelectedPaths.size === 0}
              onClick={() => void handleQueueSelectedFiles()}
              className="bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-medium cursor-pointer"
            >
              <DownloadSimple size={14} className="mr-1.5" />
              {modalQueueing
                ? "Queueing..."
                : `Queue Selected (${modalSelectedPaths.size})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Multi-Folder Streaming & Media Explorer Modal */}
      <WorkInspectorModal
        work={inspectorWork}
        initialPlayHistory={
          inspectorWork ? (playHistoryMap.get(formatWorkCode(inspectorWork.rj_id)) ?? null) : null
        }
        onClose={() => setInspectorWork(null)}
        onFavoriteToggle={(rjId, nextFav) => {
          setInspectorWork((prev) =>
            prev && prev.rj_id === rjId ? { ...prev, is_favorite: nextFav } : prev,
          );
        }}
        onPlayedToggle={(rjId, nextPlayed) => {
          setInspectorWork((prev) =>
            prev && prev.rj_id === rjId ? { ...prev, is_played: nextPlayed } : prev,
          );
          setWorks((prev) =>
            prev.map((w) => (w.rj_id === rjId ? { ...w, is_played: nextPlayed } : w)),
          );
          void loadPlayHistory();
        }}
        onTagClick={(tagName, displayLabel) => {
          setInspectorWork(null);
          handleToggleFacet("tag", tagName, "include", displayLabel);
        }}
      />

      {/* Enlarged Cover Artwork Preview Lightbox */}
      <CoverPreviewModal
        target={previewCoverTarget}
        onClose={() => setPreviewCoverTarget(null)}
      />
    </div>
  );
}

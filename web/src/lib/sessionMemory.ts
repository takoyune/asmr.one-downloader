import type { PlayHistoryItem } from "@/lib/api";
import {
  formatPlayerTime,
  normalizeWorkKey,
  PLAYBACK_RATES,
  type PlaybackRate,
} from "@/lib/format";
import type { StreamQualityMode } from "@/lib/trackUtils";

export const PLAYER_SNAPSHOT_STORAGE_KEY = "asmr_player_snapshot_v1";
export const WORK_VARIANT_FOLDERS_STORAGE_KEY = "asmr_work_variant_folders_v1";
export const LIBRARY_PREFS_STORAGE_KEY = "asmr_library_prefs_v1";
export const DISCOVER_STATE_STORAGE_KEY = "asmr_discover_state_v1";
export const TRANSLATION_MEMORY_STORAGE_KEY = "asmr_translation_memory_v1";
export const DOWNLOAD_DRAFT_STORAGE_KEY = "asmr_download_draft_v1";
export const SEARCH_RECIPES_STORAGE_KEY = "asmr_search_recipes_v1";
export const TAG_TRANSLATION_CACHE_STORAGE_KEY = "asmr_tag_translations_v1";

const PLAYER_VOLUME_STORAGE_KEY = "asmr_player_volume";
const PLAYER_MUTE_STORAGE_KEY = "asmr_player_muted";
const PLAYER_QUALITY_STORAGE_KEY = "asmr_player_stream_quality";

const MAX_PLAYER_SNAPSHOT_TRACKS = 250;
const MAX_WORK_VARIANT_FOLDERS = 200;
const MAX_DISCOVER_FACETS = 100;
const MAX_TRANSLATION_OVERRIDES = 300;
const MAX_DOWNLOAD_SELECTED_PATHS = 2000;
const MAX_SAVED_SEARCH_RECIPES = 30;
const MAX_CACHED_TAG_TRANSLATIONS = 500;

export type PlayerLoopMode = "none" | "one" | "all";

export interface SavedPlayerTrack {
  id: string;
  title: string;
  workCode?: string;
  workTitle?: string;
  coverUrl?: string;
  streamUrl: string;
  originalStreamUrl?: string;
  lowQualityStreamUrl?: string;
  lyricsUrl?: string;
  relPath?: string;
  folderPath?: string;
  durationHint?: number;
  source?: "local" | "online";
}

export interface PlayerSnapshot<T = SavedPlayerTrack> {
  playlist: T[];
  currentIndex: number;
  currentTime: number;
  playbackRate: PlaybackRate;
  loopMode: PlayerLoopMode;
  isDrawerOpen: boolean;
  savedAt: number;
}

export type LibraryViewMode = "grid" | "table";
export type LibrarySortField = "downloaded_at" | "title" | "circle" | "size_bytes" | "rj_id";
export type LibrarySortOrder = "asc" | "desc";
export type LibraryFilterStatus = "all" | "unheard" | "in_progress" | "heard";

export interface LibraryPrefs {
  view: LibraryViewMode;
  sortField: LibrarySortField;
  sortOrder: LibrarySortOrder;
  favoritesOnly: boolean;
  filterStatus: LibraryFilterStatus;
  query: string;
  selectedTags?: string[];
  excludedTags?: string[];
  selectedCv?: string;
  selectedCircle?: string;
  filtersOpen?: boolean;
}

export type DiscoverSavedMode = "keyword" | "tag" | "va" | "circle" | "custom";
export type DiscoverSavedWorkType = "" | "0" | "2";

export type DiscoverFacetKind =
  | "tag"
  | "va"
  | "circle"
  | "rate"
  | "sell"
  | "duration"
  | "age"
  | "lang"
  | "price";

export interface DiscoverSavedFacet {
  kind: DiscoverFacetKind;
  value: string;
  label: string;
  polarity: "include" | "exclude";
  strict?: boolean;
}

export interface SavedSearchRecipe {
  id: string;
  name: string;
  query: string;
}

export interface DiscoverSavedState {
  mode: DiscoverSavedMode;
  query: string;
  page: number;
  sort: string;
  workType: DiscoverSavedWorkType;
  subtitledOnly: boolean;
  hideHeard: boolean;
  selectedFacets: DiscoverSavedFacet[];
  tagBoxOpen: boolean;
}

export interface TranslationMemoryState {
  translateAllActive: boolean;
  overrides: Array<[string, boolean]>;
}

export type DownloadDraftMode = "selective" | "batch";

export interface DownloadDraftState {
  mode: DownloadDraftMode;
  batchText: string;
  skipInLibrary: boolean;
  selectiveCode: string | null;
  selectedPaths: string[];
}

const VALID_LOOP_MODES: readonly PlayerLoopMode[] = ["none", "one", "all"];
const VALID_LIBRARY_VIEWS: readonly LibraryViewMode[] = ["grid", "table"];
const VALID_LIBRARY_SORT_FIELDS: readonly LibrarySortField[] = [
  "downloaded_at",
  "title",
  "circle",
  "size_bytes",
  "rj_id",
];
const VALID_LIBRARY_SORT_ORDERS: readonly LibrarySortOrder[] = ["asc", "desc"];
const VALID_LIBRARY_FILTER_STATUSES: readonly LibraryFilterStatus[] = [
  "all",
  "unheard",
  "in_progress",
  "heard",
];
const VALID_DISCOVER_MODES: readonly DiscoverSavedMode[] = [
  "keyword",
  "tag",
  "va",
  "circle",
  "custom",
];
const VALID_DISCOVER_WORK_TYPES: readonly DiscoverSavedWorkType[] = ["", "0", "2"];
const VALID_FACET_KINDS: readonly DiscoverFacetKind[] = [
  "tag",
  "va",
  "circle",
  "rate",
  "sell",
  "duration",
  "age",
  "lang",
  "price",
];
const VALID_FACET_POLARITIES: readonly DiscoverSavedFacet["polarity"][] = ["include", "exclude"];
const VALID_DOWNLOAD_MODES: readonly DownloadDraftMode[] = ["selective", "batch"];

const DEFAULT_LIBRARY_PREFS: LibraryPrefs = {
  view: "grid",
  sortField: "downloaded_at",
  sortOrder: "desc",
  favoritesOnly: false,
  filterStatus: "all",
  query: "",
  selectedTags: [],
  excludedTags: [],
  selectedCv: "",
  selectedCircle: "",
  filtersOpen: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStringStorage(key: string): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStringStorage(key: string, value: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore quota exceeded or restricted private storage errors
  }
}

function readJsonStorage(key: string): unknown {
  const raw = readStringStorage(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    writeStringStorage(key, JSON.stringify(value));
  } catch {
    // Ignore serialization errors
  }
}

function removeStorageKey(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function normalizePlaybackRate(value: unknown): PlaybackRate {
  if (typeof value === "number" && (PLAYBACK_RATES as readonly number[]).includes(value)) {
    return value as PlaybackRate;
  }
  return 1;
}

function normalizeBoundedIndex(index: unknown, length: number): number {
  if (length <= 0) return -1;
  if (typeof index !== "number" || !Number.isFinite(index)) return 0;
  const truncated = Math.trunc(index);
  return Math.min(length - 1, Math.max(0, truncated));
}

function isValidSavedTrack(track: unknown): track is SavedPlayerTrack {
  if (!isRecord(track)) return false;
  return (
    typeof track.id === "string" &&
    track.id.length > 0 &&
    typeof track.streamUrl === "string" &&
    track.streamUrl.length > 0
  );
}

function normalizePlayerSnapshot<T = SavedPlayerTrack>(raw: unknown): PlayerSnapshot<T> | null {
  if (!isRecord(raw) || !Array.isArray(raw.playlist)) {
    return null;
  }

  const rawIndex =
    typeof raw.currentIndex === "number" && Number.isFinite(raw.currentIndex)
      ? Math.trunc(raw.currentIndex)
      : 0;

  const validTracks: T[] = [];
  let mappedIndex = -1;
  for (let i = 0; i < raw.playlist.length; i += 1) {
    const item = raw.playlist[i];
    if (!isValidSavedTrack(item)) continue;
    const normalizedTrack = {
      ...item,
      title:
        typeof item.title === "string" && item.title.length > 0
          ? item.title
          : "Untitled",
    } as T;
    if (i === rawIndex) {
      mappedIndex = validTracks.length;
    }
    validTracks.push(normalizedTrack);
  }

  if (validTracks.length === 0) {
    return null;
  }

  const boundedFullIndex = normalizeBoundedIndex(
    mappedIndex >= 0 ? mappedIndex : rawIndex,
    validTracks.length,
  );

  let playlist = validTracks;
  let currentIndex = boundedFullIndex;
  if (validTracks.length > MAX_PLAYER_SNAPSHOT_TRACKS) {
    const start =
      boundedFullIndex < MAX_PLAYER_SNAPSHOT_TRACKS
        ? 0
        : Math.min(
            validTracks.length - MAX_PLAYER_SNAPSHOT_TRACKS,
            Math.max(0, boundedFullIndex - Math.floor(MAX_PLAYER_SNAPSHOT_TRACKS / 2)),
          );
    playlist = validTracks.slice(start, start + MAX_PLAYER_SNAPSHOT_TRACKS);
    currentIndex = boundedFullIndex - start;
  }

  const currentTime =
    typeof raw.currentTime === "number" && Number.isFinite(raw.currentTime) && raw.currentTime >= 0
      ? raw.currentTime
      : 0;
  const playbackRate = normalizePlaybackRate(raw.playbackRate);
  const loopMode = isOneOf(raw.loopMode, VALID_LOOP_MODES) ? raw.loopMode : "none";
  const isDrawerOpen = Boolean(raw.isDrawerOpen);
  const savedAt =
    typeof raw.savedAt === "number" && Number.isFinite(raw.savedAt) && raw.savedAt > 0
      ? raw.savedAt
      : Date.now();

  return {
    playlist,
    currentIndex,
    currentTime,
    playbackRate,
    loopMode,
    isDrawerOpen,
    savedAt,
  };
}

function normalizeLruEntries<V>(
  raw: unknown,
  maxEntries: number,
  isValidValue: (value: unknown) => value is V,
  normalizeKey: (rawKey: string) => string = normalizeWorkKey,
): Array<[string, V]> {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, V>();
  for (const entry of raw) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const rawKey = entry[0];
    const value = entry[1];
    if (typeof rawKey !== "string" || !isValidValue(value)) continue;
    const key = normalizeKey(rawKey);
    if (!key) continue;
    if (deduped.has(key)) {
      deduped.delete(key);
    }
    deduped.set(key, value);
  }
  const entries = Array.from(deduped.entries());
  return entries.length > maxEntries ? entries.slice(entries.length - maxEntries) : entries;
}

const isNonEmptyString = (val: unknown): val is string =>
  typeof val === "string" && val.trim().length > 0;

const isBoolean = (val: unknown): val is boolean => typeof val === "boolean";

/**
 * Formats seconds into H:MM:SS (>= 1 hour) or MM:SS, clamping invalid/negative inputs to 00:00.
 */
export function formatResumeClock(totalSec: number): string {
  return formatPlayerTime(totalSec);
}

/**
 * Returns true when a play history record has a track path and meaningful playback progress (> 5s).
 */
export function isResumableHistoryItem(
  item: Pick<PlayHistoryItem, "track_path" | "position_sec"> | null | undefined,
): boolean {
  return Boolean(
    item &&
      typeof item.track_path === "string" &&
      item.track_path.length > 0 &&
      Number.isFinite(item.position_sec) &&
      item.position_sec > 5,
  );
}

/**
 * Loads the persisted player snapshot, validating track shapes, bounds, and capping the slice to 250 items.
 */
export function loadPlayerSnapshot<T = SavedPlayerTrack>(): PlayerSnapshot<T> | null {
  return normalizePlayerSnapshot<T>(readJsonStorage(PLAYER_SNAPSHOT_STORAGE_KEY));
}

/**
 * Saves a bounded player snapshot (max 250 playlist items, bounds-checked currentIndex).
 */
export function savePlayerSnapshot<T = SavedPlayerTrack>(snapshot: PlayerSnapshot<T>): void {
  const normalized = normalizePlayerSnapshot<T>(snapshot);
  if (!normalized) {
    clearPlayerSnapshot();
    return;
  }
  writeJsonStorage(PLAYER_SNAPSHOT_STORAGE_KEY, normalized);
}

/**
 * Clears the persisted player snapshot from localStorage.
 */
export function clearPlayerSnapshot(): void {
  removeStorageKey(PLAYER_SNAPSHOT_STORAGE_KEY);
}

export function loadPlayerVolume(): number {
  const raw = readStringStorage(PLAYER_VOLUME_STORAGE_KEY);
  if (raw !== null) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      return parsed;
    }
  }
  return 0.85;
}

export function savePlayerVolume(volume: number): void {
  const clamped = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.85;
  writeStringStorage(PLAYER_VOLUME_STORAGE_KEY, String(clamped));
}

export function loadPlayerMuted(): boolean {
  return readStringStorage(PLAYER_MUTE_STORAGE_KEY) === "true";
}

export function savePlayerMuted(muted: boolean): void {
  writeStringStorage(PLAYER_MUTE_STORAGE_KEY, String(Boolean(muted)));
}

export function loadPlayerStreamQuality(): StreamQualityMode {
  const raw = readStringStorage(PLAYER_QUALITY_STORAGE_KEY);
  return raw === "fast" || raw === "original" ? raw : "original";
}

export function savePlayerStreamQuality(quality: StreamQualityMode): void {
  writeStringStorage(PLAYER_QUALITY_STORAGE_KEY, quality);
}

function readVariantFolderEntries(): Array<[string, string]> {
  return normalizeLruEntries(
    readJsonStorage(WORK_VARIANT_FOLDERS_STORAGE_KEY),
    MAX_WORK_VARIANT_FOLDERS,
    isNonEmptyString,
  );
}

/**
 * Returns the last selected variant folder path for a work code, or null if none is stored.
 */
export function getWorkVariantFolder(rjId: string): string | null {
  const key = normalizeWorkKey(rjId);
  if (!key) return null;

  const entries = readVariantFolderEntries();
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    if (entries[i][0] === key) {
      return entries[i][1];
    }
  }
  return null;
}

/**
 * Stores the selected variant folder for a work code in a bounded 200-entry LRU list.
 */
export function setWorkVariantFolder(rjId: string, folderPath: string): void {
  const key = normalizeWorkKey(rjId);
  if (!key || !isNonEmptyString(folderPath)) {
    return;
  }

  const entries = readVariantFolderEntries().filter(([existingKey]) => existingKey !== key);
  entries.push([key, folderPath]);
  const trimmed =
    entries.length > MAX_WORK_VARIANT_FOLDERS
      ? entries.slice(entries.length - MAX_WORK_VARIANT_FOLDERS)
      : entries;

  writeJsonStorage(WORK_VARIANT_FOLDERS_STORAGE_KEY, trimmed);
}

function normalizeStringArray(raw: unknown, maxLen = 50): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function normalizeLibraryPrefs(raw: unknown): LibraryPrefs {
  if (!isRecord(raw)) {
    return { ...DEFAULT_LIBRARY_PREFS };
  }
  return {
    view: isOneOf(raw.view, VALID_LIBRARY_VIEWS) ? raw.view : DEFAULT_LIBRARY_PREFS.view,
    sortField: isOneOf(raw.sortField, VALID_LIBRARY_SORT_FIELDS)
      ? raw.sortField
      : DEFAULT_LIBRARY_PREFS.sortField,
    sortOrder: isOneOf(raw.sortOrder, VALID_LIBRARY_SORT_ORDERS)
      ? raw.sortOrder
      : DEFAULT_LIBRARY_PREFS.sortOrder,
    favoritesOnly:
      typeof raw.favoritesOnly === "boolean"
        ? raw.favoritesOnly
        : DEFAULT_LIBRARY_PREFS.favoritesOnly,
    filterStatus: isOneOf(raw.filterStatus, VALID_LIBRARY_FILTER_STATUSES)
      ? raw.filterStatus
      : DEFAULT_LIBRARY_PREFS.filterStatus,
    query: typeof raw.query === "string" ? raw.query : DEFAULT_LIBRARY_PREFS.query,
    selectedTags: normalizeStringArray(raw.selectedTags),
    excludedTags: normalizeStringArray(raw.excludedTags),
    selectedCv: typeof raw.selectedCv === "string" ? raw.selectedCv.trim() : "",
    selectedCircle: typeof raw.selectedCircle === "string" ? raw.selectedCircle.trim() : "",
    filtersOpen: typeof raw.filtersOpen === "boolean" ? raw.filtersOpen : false,
  };
}

/**
 * Loads validated library view, sort, and filter preferences with safe defaults.
 */
export function loadLibraryPrefs(): LibraryPrefs {
  return normalizeLibraryPrefs(readJsonStorage(LIBRARY_PREFS_STORAGE_KEY));
}

/**
 * Persists library UI preferences to localStorage.
 */
export function saveLibraryPrefs(prefs: LibraryPrefs): void {
  writeJsonStorage(LIBRARY_PREFS_STORAGE_KEY, normalizeLibraryPrefs(prefs));
}

function normalizeDiscoverFacets(raw: unknown): DiscoverSavedFacet[] {
  if (!Array.isArray(raw)) return [];
  const facets: DiscoverSavedFacet[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (!isOneOf(item.kind, VALID_FACET_KINDS)) continue;
    if (!isOneOf(item.polarity, VALID_FACET_POLARITIES)) continue;
    if (typeof item.value !== "string" || item.value.length === 0) continue;
    const label = typeof item.label === "string" ? item.label : item.value;
    facets.push({
      kind: item.kind,
      value: item.value,
      label,
      polarity: item.polarity,
      strict: typeof item.strict === "boolean" ? item.strict : undefined,
    });
    if (facets.length >= MAX_DISCOVER_FACETS) break;
  }
  return facets;
}

function normalizeDiscoverState(raw: unknown): DiscoverSavedState | null {
  if (!isRecord(raw) || !isOneOf(raw.mode, VALID_DISCOVER_MODES)) {
    return null;
  }
  const page =
    typeof raw.page === "number" && Number.isFinite(raw.page) && raw.page >= 1
      ? Math.floor(raw.page)
      : 1;

  return {
    mode: raw.mode,
    query: typeof raw.query === "string" ? raw.query : "",
    page,
    sort: typeof raw.sort === "string" && raw.sort.trim().length > 0 ? raw.sort : "dl_count:desc",
    workType: isOneOf(raw.workType, VALID_DISCOVER_WORK_TYPES) ? raw.workType : "",
    subtitledOnly: Boolean(raw.subtitledOnly),
    hideHeard: Boolean(raw.hideHeard),
    selectedFacets: normalizeDiscoverFacets(raw.selectedFacets),
    tagBoxOpen: Boolean(raw.tagBoxOpen),
  };
}

/**
 * Loads the persisted Discover browse state, returning null if absent or invalid.
 */
export function loadDiscoverState(): DiscoverSavedState | null {
  return normalizeDiscoverState(readJsonStorage(DISCOVER_STATE_STORAGE_KEY));
}

/**
 * Persists the current Discover browse state to localStorage.
 */
export function saveDiscoverState(state: DiscoverSavedState): void {
  const normalized = normalizeDiscoverState(state);
  if (!normalized) return;
  writeJsonStorage(DISCOVER_STATE_STORAGE_KEY, normalized);
}

/**
 * Clears the persisted Discover browse state from localStorage.
 */
export function clearDiscoverState(): void {
  removeStorageKey(DISCOVER_STATE_STORAGE_KEY);
}

/**
 * Updates persisted Discover state so navigating to /discover opens with a single tag facet active.
 */
export function openDiscoverWithTagFacet(tagName: string, displayLabel?: string): void {
  const cleanName = tagName.trim();
  if (!cleanName) return;
  const existing = loadDiscoverState();
  saveDiscoverState({
    mode: "keyword",
    query: "",
    page: 1,
    sort: existing?.sort ?? "dl_count:desc",
    workType: existing?.workType ?? "",
    subtitledOnly: existing?.subtitledOnly ?? false,
    hideHeard: existing?.hideHeard ?? false,
    selectedFacets: [
      {
        kind: "tag",
        value: cleanName,
        label: displayLabel && displayLabel.trim() ? displayLabel.trim() : cleanName,
        polarity: "include",
      },
    ],
    tagBoxOpen: existing?.tagBoxOpen ?? false,
  });
}

function normalizeTranslationOverrides(raw: unknown): Array<[string, boolean]> {
  return normalizeLruEntries(raw, MAX_TRANSLATION_OVERRIDES, isBoolean);
}

/**
 * Loads persisted translation toggles and per-work overrides (bounded to 300 entries).
 */
export function loadTranslationMemory(): TranslationMemoryState {
  const parsed = readJsonStorage(TRANSLATION_MEMORY_STORAGE_KEY);
  if (!isRecord(parsed)) {
    return { translateAllActive: false, overrides: [] };
  }
  return {
    translateAllActive: Boolean(parsed.translateAllActive),
    overrides: normalizeTranslationOverrides(parsed.overrides),
  };
}

/**
 * Persists translation toggles and bounded per-work overrides (max 300 entries).
 */
export function saveTranslationMemory(state: TranslationMemoryState): void {
  writeJsonStorage(TRANSLATION_MEMORY_STORAGE_KEY, {
    translateAllActive: Boolean(state.translateAllActive),
    overrides: normalizeTranslationOverrides(state.overrides),
  });
}

function normalizeDownloadDraft(raw: unknown): DownloadDraftState | null {
  if (!isRecord(raw) || !isOneOf(raw.mode, VALID_DOWNLOAD_MODES)) {
    return null;
  }
  const selectiveCode =
    typeof raw.selectiveCode === "string" && raw.selectiveCode.trim().length > 0
      ? normalizeWorkKey(raw.selectiveCode)
      : null;

  const selectedPaths = Array.isArray(raw.selectedPaths)
    ? raw.selectedPaths
        .filter((item): item is string => typeof item === "string" && item.length > 0)
        .slice(0, MAX_DOWNLOAD_SELECTED_PATHS)
    : [];

  return {
    mode: raw.mode,
    batchText: typeof raw.batchText === "string" ? raw.batchText : "",
    skipInLibrary: typeof raw.skipInLibrary === "boolean" ? raw.skipInLibrary : true,
    selectiveCode,
    selectedPaths,
  };
}

/**
 * Loads the persisted Download draft state, returning null if absent or invalid.
 */
export function loadDownloadDraft(): DownloadDraftState | null {
  return normalizeDownloadDraft(readJsonStorage(DOWNLOAD_DRAFT_STORAGE_KEY));
}

/**
 * Persists the Download draft state to localStorage.
 */
export function saveDownloadDraft(draft: DownloadDraftState): void {
  const normalized = normalizeDownloadDraft(draft);
  if (!normalized) return;
  writeJsonStorage(DOWNLOAD_DRAFT_STORAGE_KEY, normalized);
}

/**
 * Clears the persisted Download draft state from localStorage.
 */
export function clearDownloadDraft(): void {
  removeStorageKey(DOWNLOAD_DRAFT_STORAGE_KEY);
}

export function loadSavedSearchRecipes(): SavedSearchRecipe[] {
  const raw = readJsonStorage(SEARCH_RECIPES_STORAGE_KEY);
  if (!Array.isArray(raw)) return [];
  const recipes: SavedSearchRecipe[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (!isNonEmptyString(item.id) || !isNonEmptyString(item.name) || !isNonEmptyString(item.query)) {
      continue;
    }
    recipes.push({
      id: item.id.trim(),
      name: item.name.trim(),
      query: item.query.trim(),
    });
    if (recipes.length >= MAX_SAVED_SEARCH_RECIPES) break;
  }
  return recipes;
}

export function saveSearchRecipes(recipes: SavedSearchRecipe[]): void {
  const clean = recipes
    .filter((r) => isNonEmptyString(r.id) && isNonEmptyString(r.name) && isNonEmptyString(r.query))
    .slice(0, MAX_SAVED_SEARCH_RECIPES);
  writeJsonStorage(SEARCH_RECIPES_STORAGE_KEY, clean);
}

function getTagTranslationCacheKey(locale = "en"): string {
  return locale === "en" || !locale
    ? TAG_TRANSLATION_CACHE_STORAGE_KEY
    : `${TAG_TRANSLATION_CACHE_STORAGE_KEY}::${locale}`;
}

export function loadCachedTagTranslations(locale = "en"): Record<string, string> {
  const entries = normalizeLruEntries(
    readJsonStorage(getTagTranslationCacheKey(locale)),
    MAX_CACHED_TAG_TRANSLATIONS,
    isNonEmptyString,
    (rawKey) => rawKey.trim(),
  );
  return Object.fromEntries(entries);
}

export function saveCachedTagTranslations(map: Record<string, string>, locale = "en"): void {
  const entries = Object.entries(map)
    .map(([k, v]) => [k.trim(), typeof v === "string" ? v.trim() : v] as const)
    .filter(([k, v]) => isNonEmptyString(k) && isNonEmptyString(v))
    .slice(-MAX_CACHED_TAG_TRANSLATIONS);
  writeJsonStorage(getTagTranslationCacheKey(locale), entries);
}

export class ApiError extends Error {
  code: string;
  details: unknown;
  status?: number;

  constructor(message: string, code: string, details: unknown = null, status?: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export interface WorkMetadata {
  id?: string | number;
  rj_id: string;
  track_lookup_id?: string;
  title: string;
  circle: string;
  cv: string[];
  tags: string[];
  tag_items?: WorkTagItem[];
  price: number;
  source_url: string;
  dl_count: number;
  rating: number;
  release_date: string;
  cover_url: string;
  total_size?: number;
  is_favorite?: boolean;
  in_library?: boolean;
}

export interface DLsiteWorkInfo {
  work_code: string;
  locale: string;
  site: string;
  store_url: string;
  title: string;
  circle: string;
  cv: string[];
  series: string;
  genres: string[];
  age_category: string;
  work_type: string;
  release_date: string;
  price: number;
  official_price: number;
  discount_rate: number;
  rating: number;
  rate_count: number;
  dl_count: number;
  intro: string;
  description: string;
  cover_url: string;
  sample_images: string[];
  file_size: string;
  fetched_at: string;
  cached?: boolean;
}

export interface TrackItem {
  id: string;
  title: string;
  type: "folder" | "audio" | "image" | "text" | "video" | "other";
  url?: string;
  stream_url?: string;
  low_quality_url?: string;
  download_url?: string;
  duration?: number;
  size?: number;
  save_path: string;
  rel_path?: string;
  level: number;
  has_lyrics?: boolean;
  lyrics_url?: string;
  children?: TrackItem[];
}

export interface LibraryItem {
  rj_id: string;
  title: string;
  circle: string;
  downloaded_at: string;
  size_bytes: number;
  local_path: string;
  cover_url?: string;
  rating?: number;
  tags?: string;
  tag_items?: WorkTagItem[];
  cv?: string;
  is_favorite?: boolean;
  is_played?: boolean;
  favorited_at?: string;
  source?: "local" | "online";
}

export interface LocalWorksResponse {
  items: LibraryItem[];
  total: number;
}

export interface LocalWorksParams {
  query?: string;
  sort?: string;
  order?: "asc" | "desc";
  favorites_only?: boolean;
  status?: "unheard" | "in_progress" | "heard";
  tag?: string[];
  exclude_tag?: string[];
  cv?: string;
  circle?: string;
  limit?: number;
  offset?: number;
}

export interface LocalFacetsResponse {
  tags: CatalogTagItem[];
  vas: CatalogVaItem[];
  circles: CatalogCircleItem[];
}

export interface BugReportBundle {
  filename: string;
  report_text: string;
  markdown_snippet: string;
  line_count: number;
  error_count: number;
}

export interface WorkFileNode {
  id?: string;
  name: string;
  title?: string;
  rel_path: string;
  type: "folder" | "audio" | "image" | "video" | "text" | "other";
  size?: number;
  ext?: string;
  duration?: number;
  stream_url?: string;
  low_quality_url?: string;
  download_url?: string;
  has_lyrics?: boolean;
  lyrics_url?: string;
  children?: WorkFileNode[];
}

export interface WorkFileCounts {
  audio: number;
  image: number;
  video: number;
  text: number;
  other: number;
}

export interface WorkFilesResponse {
  rj_id: string;
  local_path: string | null;
  source?: "local" | "online";
  tree: WorkFileNode[];
  counts: WorkFileCounts;
}

export interface LyricsLine {
  ms: number;
  text: string;
}

export interface LyricsResponse {
  found: boolean;
  source_file: string | null;
  lines: LyricsLine[];
  text?: string;
}

export interface PlayHistoryItem {
  rj_id: string;
  title: string;
  cover_url: string;
  track_path: string;
  track_title: string;
  position_sec: number;
  updated_at: string;
}

export interface ToolStatusEntry {
  running: boolean;
  current?: number;
  total?: number;
  rj_id?: string;
  file?: string;
  result?: unknown;
  error?: string | null;
}

export interface WorkTagItem {
  name: string;
  en: string;
  ja?: string;
  zh_cn?: string;
  zh_tw?: string;
  label: string;
}

export interface SearchWorkItem {
  id: number | string;
  rj_id: string;
  title: string;
  circle: string;
  cv: string[];
  tags: string[];
  tag_items?: WorkTagItem[];
  cover_url: string;
  rating: number;
  price: number;
  dl_count: number;
  release_date: string;
  has_subtitle: boolean;
  in_library: boolean;
  is_played?: boolean;
}

export interface SearchResponse {
  works: SearchWorkItem[];
  total_count: number;
  page: number;
  total_pages: number;
}

export interface CatalogTagItem {
  id: number | string;
  name: string;
  en?: string;
  ja?: string;
  zh_cn?: string;
  zh_tw?: string;
  category?: string;
  count: number;
}

export interface CatalogVaItem {
  id: number | string;
  name: string;
  count: number;
}

export interface CatalogCircleItem {
  id: number | string;
  name: string;
  count: number;
}

export interface SearchParams {
  keyword?: string;
  page?: number;
  sort?: string;
  order?: "asc" | "desc";
  subtitled?: boolean;
  work_type?: string;
  min_price?: number;
  max_price?: number;
}

export interface SearchHistoryItem {
  query: string;
  searched_at: string;
}

export interface PreviewStreamItem {
  title: string;
  url: string;
}

export interface QueueItem {
  rj_id: string;
  priority: number;
  status: string;
  added_at: string;
}

export interface BatchParseResponse {
  codes: string[];
  already_in_library: string[];
}

export interface SettingsData {
  output_dir: string;
  max_concurrent: number;
  proxy: string | null;
  mirror: string;
  tag_audio: boolean;
  sort_files: boolean;
  dir_template: string;
  timeout: number;
  dns: string | null;
  bandwidth_limit_mbps: number;
  create_playlist: boolean;
  audio_language_priority: string[];
  tag_language_priority: string[];
  format_priority: string[];
  segmented_download_threshold_mb: number;
  segmented_download_chunks: number;
  auto_extract_archives: boolean;
  throttle_enabled: boolean;
  throttle_active_hours: string;
  throttle_limit_mbps: number;
  auto_transcode_enabled: boolean;
  transcode_format: string;
  transcode_bitrate: string;
  normalize_loudness: boolean;
  target_lufs: number;
  delete_original_after_transcode: boolean;
  use_aria2: boolean;
  aria2_connections: number;
  aria2_split: number;
  aria2_min_split_size: string;
  translate_target_lang: string;
  translate_cjk_only: boolean;
  translate_fields: string[];
  translate_auto_page: boolean;
}

export interface TopCircleStat {
  name: string;
  count: number;
  total_size: number;
}

export interface TopTagStat {
  name: string;
  count: number;
}

export interface StatsData {
  total_works: number;
  total_size: number;
  queue_length: number;
  avg_size: number;
  favorites_count: number;
  top_circles: TopCircleStat[];
  top_tags: TopTagStat[];
}

export interface MirrorData {
  url: string;
  latency_ms: number;
  error: string | null;
  status: string;
}

export interface SystemInfo {
  version: string;
  capabilities: {
    aria2c: boolean;
    ffmpeg: boolean;
    mutagen: boolean;
    pillow: boolean;
    rapidfuzz: boolean;
    pygame: boolean;
    [key: string]: boolean;
  };
}

export interface HealthAuditEntry {
  rj_id: string;
  title: string;
  local_path: string;
}

export interface HealthAuditReport {
  missing: HealthAuditEntry[];
  corrupted: HealthAuditEntry[];
  duplicates: [string, string, string][];
}

export interface QualityUpgradeItem {
  rj_id: string;
  title: string;
  local_path: string;
  current_formats: string[];
  available_lossless: string[];
}

export interface SmartPlaylistRequest {
  keyword?: string;
  favorites_only?: boolean;
  rating_min?: number;
  output_name?: string;
}

export interface TranscoderStatus {
  ffmpeg_available: boolean;
  transcode_format: string;
  transcode_bitrate: string;
  normalize_loudness: boolean;
  target_lufs: number;
  delete_original_after_transcode: boolean;
}

export interface TranscodeRunRequest {
  path_or_code: string;
  target_format?: string;
  bitrate?: string;
  normalize?: boolean;
  target_lufs?: number;
  delete_original?: boolean;
}

export interface CacheScanResult {
  file_count: number;
  total_size: number;
}

export interface UpdateReleaseItem {
  tag: string;
  name: string;
  published_at: string;
  url: string;
  notes: string;
  zip_url: string;
  prerelease?: boolean;
  is_current?: boolean;
  is_newer?: boolean;
}

export interface UpdateCheckResult {
  current_version: string;
  has_update: boolean;
  latest_version: string | null;
  release_name?: string | null;
  published_at?: string | null;
  release_url?: string | null;
  release_notes: string | null;
  zip_url: string | null;
  reachable?: boolean;
  error?: string | null;
  releases?: UpdateReleaseItem[];
}

function formatErrorDetail(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const record = item as { loc?: unknown; msg?: unknown };
          const msg = typeof record.msg === "string" ? record.msg : "";
          const loc = Array.isArray(record.loc)
            ? record.loc
                .filter((seg) => seg !== "body" && seg !== "query" && seg !== "path")
                .map(String)
                .join(".")
            : "";
          if (loc && msg) return `${loc}: ${msg}`;
          if (msg) return msg;
        }
        return "";
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join("; ");
  }
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(endpoint, {
    ...options,
    headers: {
      ...headers,
      ...(options?.headers as Record<string, string> | undefined),
    },
  });

  if (!response.ok) {
    let errorData: {
      error?: { code?: string; message?: string; details?: unknown };
      detail?: unknown;
    } | null = null;
    try {
      errorData = await response.json();
    } catch {
      throw new ApiError(`HTTP Error ${response.status}`, "unknown_error", null, response.status);
    }

    if (errorData?.error) {
      throw new ApiError(
        errorData.error.message || `HTTP Error ${response.status}`,
        errorData.error.code || "unknown_error",
        errorData.error.details ?? null,
        response.status,
      );
    }
    if (errorData?.detail !== undefined && errorData.detail !== null) {
      throw new ApiError(
        formatErrorDetail(errorData.detail) || `HTTP Error ${response.status}`,
        "http_error",
        errorData.detail,
        response.status,
      );
    }
    throw new ApiError(`HTTP Error ${response.status}`, "unknown_error", null, response.status);
  }

  return response.json() as Promise<T>;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  // Search & Discovery
  searchWorks: (params: SearchParams = {}) =>
    fetchApi<SearchResponse>(
      `/api/search${buildQuery({
        keyword: params.keyword,
        page: params.page,
        sort: params.sort,
        order: params.order,
        subtitled: params.subtitled ? "true" : undefined,
        work_type: params.work_type,
        min_price: params.min_price,
        max_price: params.max_price,
      })}`,
    ),
  getSearchHistory: (limit = 15) =>
    fetchApi<{ history: SearchHistoryItem[] }>(`/api/search/history?limit=${limit}`),
  getCatalogTags: () => fetchApi<{ tags: CatalogTagItem[] }>(`/api/tags`),
  getCatalogVas: () => fetchApi<{ vas: CatalogVaItem[] }>(`/api/vas`),
  getCatalogCircles: () => fetchApi<{ circles: CatalogCircleItem[] }>(`/api/circles`),

  // Works & Library
  getWorkMetadata: (rjId: string) =>
    fetchApi<WorkMetadata>(`/api/works/${encodeURIComponent(rjId)}`),
  getWorkDLsiteInfo: (rjId: string, locale = "ja", refresh = false) =>
    fetchApi<DLsiteWorkInfo>(
      `/api/works/${encodeURIComponent(rjId)}/dlsite${buildQuery({
        locale,
        refresh: refresh ? "true" : undefined,
      })}`,
    ),
  getWorkTracks: (rjId: string, mode: "download" | "stream" = "download") =>
    fetchApi<TrackItem[]>(
      `/api/works/${encodeURIComponent(rjId)}/tracks${mode === "stream" ? "?mode=stream" : ""}`,
    ),
  getWorkStreamTree: (rjId: string) =>
    fetchApi<WorkFilesResponse>(`/api/works/${encodeURIComponent(rjId)}/stream-tree`),
  getWorkPreview: (rjId: string) =>
    fetchApi<{ streams: PreviewStreamItem[] }>(`/api/works/${encodeURIComponent(rjId)}/preview`),
  getLocalWorkFacets: () => fetchApi<LocalFacetsResponse>(`/api/works/local/facets`),
  getLocalWorks: (params?: string | LocalWorksParams) => {
    const normalized: LocalWorksParams =
      typeof params === "string" ? { query: params } : (params ?? {});
    const search = new URLSearchParams();
    if (normalized.query) search.set("query", normalized.query);
    if (normalized.sort) search.set("sort", normalized.sort);
    if (normalized.order) search.set("order", normalized.order);
    if (normalized.favorites_only) search.set("favorites_only", "true");
    if (normalized.status) search.set("status", normalized.status);
    if (normalized.cv) search.set("cv", normalized.cv);
    if (normalized.circle) search.set("circle", normalized.circle);
    for (const tag of normalized.tag ?? []) {
      if (tag) search.append("tag", tag);
    }
    for (const exTag of normalized.exclude_tag ?? []) {
      if (exTag) search.append("exclude_tag", exTag);
    }
    if (normalized.limit !== undefined) search.set("limit", String(normalized.limit));
    if (normalized.offset !== undefined) search.set("offset", String(normalized.offset));
    const qs = search.toString();
    return fetchApi<LocalWorksResponse>(`/api/works/local${qs ? `?${qs}` : ""}`);
  },
  scanLibrary: () =>
    fetchApi<{ status: string; added: number; message: string }>(`/api/works/scan`, {
      method: "POST",
    }),
  deleteLocalWork: (rjId: string, deleteFiles = false) =>
    fetchApi<{ status: string; rj_id: string; deleted_files: boolean }>(
      `/api/works/${encodeURIComponent(rjId)}?delete_files=${deleteFiles}`,
      { method: "DELETE" },
    ),
  batchDeleteLocalWorks: (rjIds: string[], deleteFiles = false) =>
    fetchApi<{
      status: string;
      deleted: string[];
      failed: Array<{ rj_id: string; error: string }>;
      deleted_files: boolean;
    }>(`/api/works/batch-delete`, {
      method: "POST",
      body: JSON.stringify({ rj_ids: rjIds, delete_files: deleteFiles }),
    }),

  // Multi-Media Files & Streaming (Local + Online Proxy)
  getWorkFiles: (rjId: string) =>
    fetchApi<WorkFilesResponse>(`/api/works/${encodeURIComponent(rjId)}/files`),
  getMediaStreamUrl: (workCode: string, relPath: string) =>
    `/api/media/stream?work_code=${encodeURIComponent(workCode)}&rel_path=${encodeURIComponent(relPath)}`,
  getOnlineProxyUrl: (rawUrl: string) =>
    `/api/media/proxy?url=${encodeURIComponent(rawUrl)}`,
  getMediaLyrics: (workCode: string, relPath: string) =>
    fetchApi<LyricsResponse>(
      `/api/media/lyrics?work_code=${encodeURIComponent(workCode)}&rel_path=${encodeURIComponent(relPath)}`,
    ),
  getOnlineMediaLyrics: (rawUrl: string) =>
    fetchApi<LyricsResponse>(`/api/media/online-lyrics?url=${encodeURIComponent(rawUrl)}`),
  getPlayHistory: (limit = 100) =>
    fetchApi<{ items: PlayHistoryItem[] }>(`/api/history/play?limit=${limit}`),
  savePlayHistory: (payload: {
    rj_id: string;
    title?: string;
    cover_url?: string;
    track_path?: string;
    track_title?: string;
    position_sec?: number;
  }) =>
    fetchApi<{ status: string; rj_id: string; is_played?: boolean }>(`/api/history/play`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  removePlayHistory: (rjId: string) =>
    fetchApi<{ status: string; rj_id: string; is_played?: boolean }>(
      `/api/history/play/${encodeURIComponent(rjId)}`,
      { method: "DELETE" },
    ),
  openWorkFolder: (rjId: string) =>
    fetchApi<{ status: string; path: string }>(
      `/api/works/${encodeURIComponent(rjId)}/open-folder`,
      { method: "POST" },
    ),

  // Favorites
  addFavorite: (rjId: string) =>
    fetchApi<{ status: string; rj_id: string; is_favorite: boolean }>(
      `/api/favorites/${encodeURIComponent(rjId)}`,
      { method: "POST" },
    ),
  removeFavorite: (rjId: string) =>
    fetchApi<{ status: string; rj_id: string; is_favorite: boolean }>(
      `/api/favorites/${encodeURIComponent(rjId)}`,
      { method: "DELETE" },
    ),

  // Queue & Batch Download
  parseBatch: (text: string) =>
    fetchApi<BatchParseResponse>(`/api/download/parse-batch`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  addToQueue: (rjIds: string[], selectedPaths?: Record<string, string[]>) =>
    fetchApi<{ status: string; added: number }>(`/api/queue`, {
      method: "POST",
      body: JSON.stringify(
        selectedPaths ? { rj_ids: rjIds, selected_paths: selectedPaths } : { rj_ids: rjIds },
      ),
    }),
  getQueue: () => fetchApi<QueueItem[]>(`/api/queue`),
  updateQueuePriority: (rjId: string, priority: number) =>
    fetchApi<{ status: string }>(`/api/queue/${encodeURIComponent(rjId)}`, {
      method: "PATCH",
      body: JSON.stringify({ priority }),
    }),
  removeFromQueue: (rjId: string) =>
    fetchApi<{ status: string }>(`/api/queue/${encodeURIComponent(rjId)}`, {
      method: "DELETE",
    }),
  retryQueueItem: (rjId: string) =>
    fetchApi<{ status: string }>(`/api/queue/${encodeURIComponent(rjId)}/retry`, {
      method: "POST",
    }),
  clearQueue: () => fetchApi<{ status: string }>(`/api/queue`, { method: "DELETE" }),
  startQueue: () =>
    fetchApi<{ status: string; resumed?: boolean }>(`/api/queue/start`, { method: "POST" }),
  pauseQueue: () => fetchApi<{ status: string }>(`/api/queue/pause`, { method: "POST" }),

  // Library Tools & Transcoder
  getToolsStatus: () =>
    fetchApi<{ tools: Record<string, ToolStatusEntry> }>(`/api/tools/status`),
  syncMetadata: () =>
    fetchApi<{ status: string; tool: string }>(`/api/tools/sync-metadata`, { method: "POST" }),
  auditHealth: () => fetchApi<HealthAuditReport>(`/api/tools/audit-health`),
  autoImport: (directory: string) =>
    fetchApi<{ status: string; tool: string }>(`/api/tools/auto-import`, {
      method: "POST",
      body: JSON.stringify({ directory }),
    }),
  smartPlaylist: (req: SmartPlaylistRequest) =>
    fetchApi<{ status: string; tracks_count: number; path: string }>(`/api/tools/smart-playlist`, {
      method: "POST",
      body: JSON.stringify(req),
    }),
  losslessScan: () =>
    fetchApi<{ status: string; tool: string }>(`/api/tools/lossless-scan`, { method: "POST" }),
  getTranscoderStatus: () => fetchApi<TranscoderStatus>(`/api/transcoder/status`),
  runTranscoder: (req: TranscodeRunRequest) =>
    fetchApi<{ status: string; tool: string }>(`/api/transcoder/run`, {
      method: "POST",
      body: JSON.stringify(req),
    }),

  // Settings, Stats & System
  getSettings: () => fetchApi<SettingsData>(`/api/settings`),
  updateSettings: (settings: Partial<SettingsData>) =>
    fetchApi<SettingsData>(`/api/settings`, {
      method: "POST",
      body: JSON.stringify(settings),
    }),
  getStats: () => fetchApi<StatsData>(`/api/stats`),
  getMirrors: () => fetchApi<MirrorData[]>(`/api/mirrors`),
  selectFastestMirror: () =>
    fetchApi<{ status: string; fastest?: string; message?: string; mirrors?: MirrorData[] }>(
      `/api/mirrors/select-fastest`,
      { method: "POST" },
    ),
  repairDb: () =>
    fetchApi<{ status: string; message: string }>(`/api/system/db/repair`, { method: "POST" }),
  scanCache: () => fetchApi<CacheScanResult>(`/api/system/cache/scan`),
  cleanCache: () => fetchApi<{ status: string }>(`/api/system/cache/clean`, { method: "POST" }),
  getSystemInfo: () => fetchApi<SystemInfo>(`/api/system/info`),
  getSystemLogs: (lines = 200, level = "ALL") =>
    fetchApi<{ lines: string[] }>(
      `/api/system/logs?lines=${lines}&level=${encodeURIComponent(level)}`,
    ),
  getBugReportBundle: (lines = 250) =>
    fetchApi<BugReportBundle>(`/api/system/logs/report?lines=${lines}`),
  checkForUpdates: (refresh = false) =>
    fetchApi<UpdateCheckResult>(`/api/system/update-check${refresh ? "?refresh=true" : ""}`),
  applyUpdate: (force = false) =>
    fetchApi<{ status: string; installed_version: string; message: string }>(
      `/api/system/update/apply${force ? "?force=true" : ""}`,
      { method: "POST" },
    ),
  shutdownServer: () =>
    fetchApi<{ status: string; message: string }>(`/api/system/shutdown`, { method: "POST" }),
  restartServer: () =>
    fetchApi<{ status: string; host: string; port: number; message: string }>(
      `/api/system/restart`,
      { method: "POST" },
    ),
};

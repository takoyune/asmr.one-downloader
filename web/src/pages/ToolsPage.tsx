import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowsClockwise,
  Check,
  CheckCircle,
  DownloadSimple,
  FileAudio,
  FolderOpen,
  FolderPlus,
  ListPlus,
  MusicNotes,
  Play,
  ShieldCheck,
  Sliders,
  WarningCircle,
  Waveform,
} from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useI18n } from "@/contexts/LocaleContext";
import {
  api,
  type HealthAuditReport,
  type LibraryItem,
  type QualityUpgradeItem,
  type TranscoderStatus,
} from "@/lib/api";
import { formatWorkCode } from "@/lib/format";
import { wsClient } from "@/lib/ws";

type ToolTabId =
  | "sync-metadata"
  | "audit-health"
  | "lossless-scan"
  | "smart-playlist"
  | "auto-import"
  | "transcode";

interface ToolTabDef {
  id: ToolTabId;
  labelKey: "tools.tabSync" | "tools.tabAudit" | "tools.tabLossless" | "tools.tabPlaylist" | "tools.tabImport" | "tools.tabTranscode";
  shortDesc: string;
  icon: typeof ArrowsClockwise;
}

const TOOL_TABS: ReadonlyArray<ToolTabDef> = [
  {
    id: "sync-metadata",
    labelKey: "tools.tabSync",
    shortDesc: "Refresh local metadata from ASMR.ONE",
    icon: ArrowsClockwise,
  },
  {
    id: "audit-health",
    labelKey: "tools.tabAudit",
    shortDesc: "Detect missing, empty, or duplicate folders",
    icon: ShieldCheck,
  },
  {
    id: "lossless-scan",
    labelKey: "tools.tabLossless",
    shortDesc: "Find FLAC/WAV upgrades for lossy works",
    icon: Waveform,
  },
  {
    id: "smart-playlist",
    labelKey: "tools.tabPlaylist",
    shortDesc: "Generate filtered .m3u collections",
    icon: ListPlus,
  },
  {
    id: "auto-import",
    labelKey: "tools.tabImport",
    shortDesc: "Scan disk directory for existing RJ folders",
    icon: FolderPlus,
  },
  {
    id: "transcode",
    labelKey: "tools.tabTranscode",
    shortDesc: "FFmpeg conversion & EBU R128 normalization",
    icon: Sliders,
  },
];

interface SyncProgressState {
  running: boolean;
  current: number;
  total: number;
  currentCode: string;
  result: { updated?: number; failed?: number } | null;
  error: string | null;
  logs: string[];
}

interface LosslessScanState {
  running: boolean;
  current: number;
  total: number;
  currentCode: string;
  upgrades: QualityUpgradeItem[];
  hasScanned: boolean;
  error: string | null;
}

interface AutoImportState {
  running: boolean;
  currentCode: string;
  result: { imported?: number; skipped?: number; failed?: number } | null;
  error: string | null;
  discoveredCodes: string[];
}

interface TranscodeRunState {
  running: boolean;
  current: number;
  total: number;
  currentFile: string;
  result: { processed?: number; failed?: number; skipped?: number } | null;
  error: string | null;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 p-3 rounded-lg border border-hairline bg-[var(--bg)] text-left cursor-pointer hover:border-[var(--accent)]/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-[var(--text)]">{label}</div>
        {description && <div className="text-xs text-[var(--text-muted)] mt-0.5">{description}</div>}
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "bg-[var(--accent)] border-[var(--accent)]"
            : "bg-[var(--surface)] border-[var(--border)]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked
              ? "translate-x-4 bg-[var(--bg)]"
              : "translate-x-0.5 bg-[var(--text-muted)]"
          }`}
        />
      </span>
    </button>
  );
}

export function ToolsPage() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<ToolTabId>("sync-metadata");

  // 1. Metadata Sync state
  const [syncState, setSyncState] = useState<SyncProgressState>({
    running: false,
    current: 0,
    total: 0,
    currentCode: "",
    result: null,
    error: null,
    logs: [],
  });

  // 2. Health Auditor state
  const [isAuditing, setIsAuditing] = useState(false);
  const [healthReport, setHealthReport] = useState<HealthAuditReport | null>(null);

  // 3. Lossless Scanner state
  const [losslessState, setLosslessState] = useState<LosslessScanState>({
    running: false,
    current: 0,
    total: 0,
    currentCode: "",
    upgrades: [],
    hasScanned: false,
    error: null,
  });
  const [selectedUpgrades, setSelectedUpgrades] = useState<Set<string>>(new Set());
  const [isQueueingUpgrades, setIsQueueingUpgrades] = useState(false);

  // 4. Smart Playlist state
  const [playlistKeyword, setPlaylistKeyword] = useState("");
  const [playlistFavoritesOnly, setPlaylistFavoritesOnly] = useState(false);
  const [playlistRatingMin, setPlaylistRatingMin] = useState("0");
  const [playlistOutputName, setPlaylistOutputName] = useState("Smart_Collection.m3u");
  const [isGeneratingPlaylist, setIsGeneratingPlaylist] = useState(false);
  const [playlistResult, setPlaylistResult] = useState<{ tracks_count: number; path: string } | null>(
    null,
  );

  // 5. Auto-Import state
  const [importDir, setImportDir] = useState("");
  const [autoImportState, setAutoImportState] = useState<AutoImportState>({
    running: false,
    currentCode: "",
    result: null,
    error: null,
    discoveredCodes: [],
  });

  // 6. Transcoder state
  const [transcoderStatus, setTranscoderStatus] = useState<TranscoderStatus | null>(null);
  const [isLoadingTranscoderStatus, setIsLoadingTranscoderStatus] = useState(true);
  const [localWorks, setLocalWorks] = useState<LibraryItem[]>([]);
  const [pathOrCode, setPathOrCode] = useState("");
  const [targetFormat, setTargetFormat] = useState("mp3");
  const [bitrate, setBitrate] = useState("320k");
  const [normalizeLoudness, setNormalizeLoudness] = useState(true);
  const [targetLufs, setTargetLufs] = useState("-16.0");
  const [deleteOriginal, setDeleteOriginal] = useState(false);
  const [transcodeRun, setTranscodeRun] = useState<TranscodeRunState>({
    running: false,
    current: 0,
    total: 0,
    currentFile: "",
    result: null,
    error: null,
  });

  const transcoderDefaultsApplied = useRef(false);

  const loadTranscoderContext = useCallback(async () => {
    setIsLoadingTranscoderStatus(true);
    try {
      const [status, worksRes] = await Promise.all([
        api.getTranscoderStatus(),
        api.getLocalWorks({ limit: 500, sort: "downloaded_at", order: "desc" }),
      ]);
      setTranscoderStatus(status);
      setLocalWorks(worksRes.items ?? []);
      if (!transcoderDefaultsApplied.current) {
        setTargetFormat(status.transcode_format || "mp3");
        setBitrate(status.transcode_bitrate || "320k");
        setNormalizeLoudness(Boolean(status.normalize_loudness));
        setTargetLufs(String(status.target_lufs ?? -16.0));
        setDeleteOriginal(Boolean(status.delete_original_after_transcode));
        transcoderDefaultsApplied.current = true;
      }
    } catch {
      toast.error("Failed to fetch transcoder status.");
    } finally {
      setIsLoadingTranscoderStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadTranscoderContext();
  }, [loadTranscoderContext]);

  // Recover active background tool jobs on mount
  useEffect(() => {
    api
      .getToolsStatus()
      .then((res) => {
        const tools = res.tools ?? {};
        const sync = tools["sync-metadata"];
        if (sync?.running) {
          setSyncState((prev) => ({
            ...prev,
            running: true,
            current: sync.current ?? prev.current,
            total: sync.total ?? prev.total,
            currentCode: sync.rj_id ? formatWorkCode(sync.rj_id) : prev.currentCode,
          }));
        }
        const lossless = tools["lossless-scan"];
        if (lossless?.running) {
          setLosslessState((prev) => ({
            ...prev,
            running: true,
            current: lossless.current ?? prev.current,
            total: lossless.total ?? prev.total,
            currentCode: lossless.rj_id ? formatWorkCode(lossless.rj_id) : prev.currentCode,
          }));
        }
        const autoImport = tools["auto-import"];
        if (autoImport?.running) {
          setAutoImportState((prev) => ({
            ...prev,
            running: true,
          }));
        }
        const transcode = tools["transcoder"] ?? tools["transcode"];
        if (transcode) {
          setTranscodeRun((prev) => ({
            ...prev,
            running: Boolean(transcode.running),
            current: transcode.current ?? prev.current,
            total: transcode.total ?? prev.total,
            currentFile: transcode.file ?? prev.currentFile,
            result:
              (transcode.result as { processed?: number; failed?: number; skipped?: number } | null) ??
              prev.result,
            error: transcode.error ?? prev.error,
          }));
        }
      })
      .catch(() => {
        // Ignore transient status lookup failures
      });
  }, []);

  // Global WS listener for Tools & Transcoder events
  useEffect(() => {
    return wsClient.subscribe((event) => {
      if (event.type === "tool_progress") {
        if (event.tool === "sync-metadata") {
          const cur = event.current ?? 0;
          const tot = event.total ?? 0;
          const code = event.rj_id ? formatWorkCode(event.rj_id) : "";
          setSyncState((prev) => ({
            ...prev,
            running: true,
            current: cur,
            total: tot,
            currentCode: code,
            logs: code
              ? [`[${cur}/${tot}] Syncing ${code}`, ...prev.logs].slice(0, 40)
              : prev.logs,
          }));
        } else if (event.tool === "lossless-scan") {
          const cur = event.current ?? 0;
          const tot = event.total ?? 0;
          const code = event.rj_id ? formatWorkCode(event.rj_id) : "";
          setLosslessState((prev) => ({
            ...prev,
            running: true,
            current: cur,
            total: tot,
            currentCode: code,
          }));
        } else if (event.tool === "auto-import") {
          const code = event.rj_id ? formatWorkCode(event.rj_id) : "";
          setAutoImportState((prev) => ({
            ...prev,
            running: true,
            currentCode: code,
            discoveredCodes: code ? [code, ...prev.discoveredCodes].slice(0, 50) : prev.discoveredCodes,
          }));
        } else if (event.tool === "transcoder" || event.tool === "transcode") {
          setTranscodeRun((prev) => ({
            ...prev,
            running: true,
            current: event.current ?? prev.current,
            total: event.total ?? prev.total,
            currentFile: event.file || prev.currentFile,
          }));
        }
      } else if (event.type === "tool_completed") {
        if (event.tool === "sync-metadata") {
          if (event.error) {
            setSyncState((prev) => ({ ...prev, running: false, error: event.error || "Sync failed" }));
            toast.error(`Metadata sync failed: ${event.error}`);
          } else {
            const res = (event.result ?? {}) as { updated?: number; failed?: number };
            setSyncState((prev) => ({
              ...prev,
              running: false,
              result: res,
              error: null,
            }));
            toast.success(
              `Metadata sync complete: ${res.updated ?? 0} updated, ${res.failed ?? 0} failed.`,
            );
          }
        } else if (event.tool === "lossless-scan") {
          if (event.error) {
            setLosslessState((prev) => ({
              ...prev,
              running: false,
              hasScanned: true,
              error: event.error || "Lossless scan failed",
            }));
            toast.error(`Lossless scan failed: ${event.error}`);
          } else {
            const list = Array.isArray(event.result)
              ? (event.result as QualityUpgradeItem[])
              : [];
            setLosslessState((prev) => ({
              ...prev,
              running: false,
              hasScanned: true,
              upgrades: list,
              error: null,
            }));
            setSelectedUpgrades(new Set(list.map((u) => formatWorkCode(u.rj_id))));
            toast.success(`Lossless scan finished: ${list.length} upgradeable work(s) found.`);
          }
        } else if (event.tool === "auto-import") {
          if (event.error) {
            setAutoImportState((prev) => ({
              ...prev,
              running: false,
              error: event.error || "Auto-import failed",
            }));
            toast.error(`Auto-import failed: ${event.error}`);
          } else {
            const res = (event.result ?? {}) as {
              imported?: number;
              skipped?: number;
              failed?: number;
            };
            setAutoImportState((prev) => ({
              ...prev,
              running: false,
              result: res,
              error: null,
            }));
            toast.success(
              `Auto-import finished: ${res.imported ?? 0} imported, ${res.skipped ?? 0} skipped.`,
            );
          }
        } else if (event.tool === "transcoder" || event.tool === "transcode") {
          if (event.error) {
            setTranscodeRun((prev) => ({
              ...prev,
              running: false,
              error: event.error || "Transcode failed",
            }));
            toast.error(`Transcoder failed: ${event.error}`);
          } else {
            const res = (event.result ?? {}) as {
              processed?: number;
              failed?: number;
              skipped?: number;
            };
            setTranscodeRun((prev) => ({
              ...prev,
              running: false,
              result: res,
              error: null,
            }));
            toast.success(
              `Transcode finished: ${res.processed ?? 0} processed, ${res.skipped ?? 0} skipped, ${res.failed ?? 0} failed.`,
            );
          }
        }
      } else if (event.type === "transcode_progress") {
        setTranscodeRun((prev) => ({
          ...prev,
          running: true,
          current: event.current ?? 0,
          total: event.total ?? 0,
          currentFile: event.file || "",
        }));
      } else if (event.type === "transcode_completed") {
        if (event.error) {
          setTranscodeRun((prev) => ({
            ...prev,
            running: false,
            error: event.error || "Transcode failed",
          }));
          toast.error(`Transcoder failed: ${event.error}`);
        } else {
          const res = (event.result ?? {}) as {
            processed?: number;
            failed?: number;
            skipped?: number;
          };
          setTranscodeRun((prev) => ({
            ...prev,
            running: false,
            result: res,
            error: null,
          }));
          toast.success(
            `Transcode finished: ${res.processed ?? 0} processed, ${res.skipped ?? 0} skipped, ${res.failed ?? 0} failed.`,
          );
        }
      }
    });
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleStartSync = async () => {
    try {
      setSyncState({
        running: true,
        current: 0,
        total: 0,
        currentCode: "",
        result: null,
        error: null,
        logs: [],
      });
      const res = await api.syncMetadata();
      if (res.status === "already_running") {
        toast.info("Metadata sync is already running in the background.");
      } else {
        toast.info("Metadata sync started.");
      }
    } catch (err) {
      setSyncState((prev) => ({ ...prev, running: false }));
      toast.error(err instanceof Error ? err.message : "Failed to start metadata sync.");
    }
  };

  const handleRunAudit = async () => {
    setIsAuditing(true);
    try {
      const report = await api.auditHealth();
      setHealthReport(report);
      const totalIssues =
        report.missing.length + report.corrupted.length + report.duplicates.length;
      if (totalIssues === 0) {
        toast.success("Library health audit passed with zero issues.");
      } else {
        toast.info(`Health audit detected ${totalIssues} issue(s).`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Health audit failed.");
    } finally {
      setIsAuditing(false);
    }
  };

  const handleStartLosslessScan = async () => {
    try {
      setLosslessState({
        running: true,
        current: 0,
        total: 0,
        currentCode: "",
        upgrades: [],
        hasScanned: false,
        error: null,
      });
      setSelectedUpgrades(new Set());
      const res = await api.losslessScan();
      if (res.status === "already_running") {
        toast.info("Lossless scan is already running.");
      } else {
        toast.info("Lossless quality upgrade scan started.");
      }
    } catch (err) {
      setLosslessState((prev) => ({ ...prev, running: false }));
      toast.error(err instanceof Error ? err.message : "Failed to start lossless scan.");
    }
  };

  const toggleUpgradeSelection = (code: string) => {
    setSelectedUpgrades((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  const allUpgradesSelected = useMemo(() => {
    if (losslessState.upgrades.length === 0) return false;
    return losslessState.upgrades.every((u) => selectedUpgrades.has(formatWorkCode(u.rj_id)));
  }, [losslessState.upgrades, selectedUpgrades]);

  const handleToggleAllUpgrades = () => {
    if (allUpgradesSelected) {
      setSelectedUpgrades(new Set());
    } else {
      setSelectedUpgrades(new Set(losslessState.upgrades.map((u) => formatWorkCode(u.rj_id))));
    }
  };

  const handleQueueSelectedUpgrades = async () => {
    const codes = Array.from(selectedUpgrades);
    if (codes.length === 0) return;
    setIsQueueingUpgrades(true);
    try {
      const res = await api.addToQueue(codes);
      toast.success(`Queued ${res.added} work(s) for lossless upgrade.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue upgrades.");
    } finally {
      setIsQueueingUpgrades(false);
    }
  };

  const handleGeneratePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGeneratingPlaylist(true);
    setPlaylistResult(null);
    try {
      const parsedMin = parseFloat(playlistRatingMin);
      const res = await api.smartPlaylist({
        keyword: playlistKeyword.trim(),
        favorites_only: playlistFavoritesOnly,
        rating_min: Number.isFinite(parsedMin) ? parsedMin : 0,
        output_name: playlistOutputName.trim() || "Smart_Collection.m3u",
      });
      setPlaylistResult({ tracks_count: res.tracks_count, path: res.path });
      if (res.tracks_count > 0) {
        toast.success(`Generated playlist with ${res.tracks_count} track(s).`);
      } else {
        toast.info("No matching local tracks found for this playlist filter.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate smart playlist.");
    } finally {
      setIsGeneratingPlaylist(false);
    }
  };

  const handleStartAutoImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const dir = importDir.trim();
    if (!dir) {
      toast.error("Enter a directory path to scan.");
      return;
    }
    try {
      setAutoImportState({
        running: true,
        currentCode: "",
        result: null,
        error: null,
        discoveredCodes: [],
      });
      const res = await api.autoImport(dir);
      if (res.status === "already_running") {
        toast.info("Auto-import is already running.");
      } else {
        toast.info("Auto-import scan started.");
      }
    } catch (err) {
      setAutoImportState((prev) => ({ ...prev, running: false }));
      toast.error(err instanceof Error ? err.message : "Failed to start auto-import.");
    }
  };

  const handleRunTranscoder = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = pathOrCode.trim();
    if (!target) {
      toast.error("Select a work or enter a target path.");
      return;
    }
    const parsedLufs = parseFloat(targetLufs);
    try {
      setTranscodeRun({
        running: true,
        current: 0,
        total: 0,
        currentFile: "",
        result: null,
        error: null,
      });
      const res = await api.runTranscoder({
        path_or_code: target,
        target_format: targetFormat,
        bitrate,
        normalize: normalizeLoudness,
        target_lufs: Number.isFinite(parsedLufs) ? parsedLufs : -16.0,
        delete_original: deleteOriginal,
      });
      if (res.status === "already_running") {
        toast.info("A transcode job is already running.");
      } else {
        toast.info("Audio transcode job started.");
      }
    } catch (err) {
      setTranscodeRun((prev) => ({ ...prev, running: false }));
      toast.error(err instanceof Error ? err.message : "Failed to start transcoder.");
    }
  };

  const syncPercent =
    syncState.total > 0 ? Math.min(100, Math.round((syncState.current / syncState.total) * 100)) : 0;
  const losslessPercent =
    losslessState.total > 0
      ? Math.min(100, Math.round((losslessState.current / losslessState.total) * 100))
      : 0;
  const transcodePercent =
    transcodeRun.total > 0
      ? Math.min(100, Math.round((transcodeRun.current / transcodeRun.total) * 100))
      : 0;

  return (
    <div className="flex flex-col h-full p-6 md:p-8 overflow-y-auto">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]">
            {t("tools.title")}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {t("tools.subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-hairline bg-surface">
          <span
            className={`inline-block w-2 h-2 rounded-full ${
              transcoderStatus?.ffmpeg_available ? "bg-[var(--accent-cool)]" : "bg-[var(--error)]"
            }`}
          />
          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            FFMPEG: {isLoadingTranscoderStatus ? "..." : transcoderStatus?.ffmpeg_available ? "READY" : "MISSING"}
          </span>
        </div>
      </div>

      {/* Studio Tab Bar */}
      <div
        role="tablist"
        aria-label="Library Tools"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-6"
      >
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-start gap-1 p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                isActive
                  ? "bg-surface border-[var(--accent)] text-[var(--text)]"
                  : "bg-[var(--bg)] border-hairline text-[var(--text-muted)] hover:bg-surface hover:text-[var(--text)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon
                  size={16}
                  weight={isActive ? "fill" : "regular"}
                  className={isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}
                />
                <span className="text-xs font-semibold tracking-tight">{t(tab.labelKey)}</span>
              </div>
              <span className="text-[11px] leading-snug text-[var(--text-muted)] line-clamp-1">
                {tab.shortDesc}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Tool Panel */}
      <div className="max-w-5xl w-full pb-12">
        {/* 1. Online Metadata Sync */}
        {activeTab === "sync-metadata" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Online Metadata Sync</h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Refresh titles, circles, tags, voice actors, ratings, and cover art for every work in your local library.
                </p>
              </div>
              <Button
                type="button"
                onClick={handleStartSync}
                disabled={syncState.running}
                className="cursor-pointer"
              >
                <ArrowsClockwise
                  size={16}
                  className={syncState.running && !shouldReduceMotion ? "animate-spin" : ""}
                />
                {syncState.running ? "Syncing..." : "Start Metadata Sync"}
              </Button>
            </div>

            {(syncState.running || syncState.total > 0) && (
              <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[var(--text)]">
                    {syncState.currentCode ? `Processing ${syncState.currentCode}` : "Initializing..."}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {syncState.current} / {syncState.total} ({syncPercent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface border border-hairline overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: `${syncPercent}%` }}
                  />
                </div>
              </div>
            )}

            {syncState.result && (
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Updated Works</div>
                  <div className="text-xl font-mono font-semibold text-[var(--success)] tabular-nums mt-1">
                    {syncState.result.updated ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Failed Lookups</div>
                  <div className="text-xl font-mono font-semibold text-[var(--error)] tabular-nums mt-1">
                    {syncState.result.failed ?? 0}
                  </div>
                </div>
              </div>
            )}

            {syncState.error && (
              <div className="p-3 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs text-[var(--error)] font-mono">
                {syncState.error}
              </div>
            )}

            {syncState.logs.length > 0 && (
              <div className="border border-hairline rounded-lg bg-[var(--bg)] p-3 max-h-52 overflow-y-auto font-mono text-xs tabular-nums space-y-1">
                {syncState.logs.map((entry, idx) => (
                  <div key={`${entry}-${idx}`} className="text-[var(--text-muted)]">
                    {entry}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 2. Library Health Auditor */}
        {activeTab === "audit-health" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Library Health Auditor</h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Verify database entries against physical disk folders to identify missing paths, empty directories, and duplicates.
                </p>
              </div>
              <Button
                type="button"
                onClick={handleRunAudit}
                disabled={isAuditing}
                className="cursor-pointer"
              >
                <ShieldCheck size={16} />
                {isAuditing ? "Auditing..." : "Run Health Audit"}
              </Button>
            </div>

            {healthReport ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                    <div className="text-xs text-[var(--text-muted)]">Missing Folders</div>
                    <div
                      className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
                        healthReport.missing.length > 0 ? "text-[var(--error)]" : "text-[var(--success)]"
                      }`}
                    >
                      {healthReport.missing.length}
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                    <div className="text-xs text-[var(--text-muted)]">Empty / No Audio</div>
                    <div
                      className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
                        healthReport.corrupted.length > 0 ? "text-[var(--accent)]" : "text-[var(--success)]"
                      }`}
                    >
                      {healthReport.corrupted.length}
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                    <div className="text-xs text-[var(--text-muted)]">Duplicate Paths</div>
                    <div
                      className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
                        healthReport.duplicates.length > 0 ? "text-[var(--accent)]" : "text-[var(--success)]"
                      }`}
                    >
                      {healthReport.duplicates.length}
                    </div>
                  </div>
                </div>

                {healthReport.missing.length === 0 &&
                healthReport.corrupted.length === 0 &&
                healthReport.duplicates.length === 0 ? (
                  <div className="flex items-center gap-3 p-4 rounded-lg border border-[var(--success)]/30 bg-[var(--success)]/10 text-sm text-[var(--text)]">
                    <CheckCircle size={18} className="text-[var(--success)] shrink-0" weight="fill" />
                    <span>All registered library folders exist on disk with valid audio files and unique paths.</span>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {healthReport.missing.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--error)]">
                          Missing Folders ({healthReport.missing.length})
                        </h3>
                        <div className="border border-hairline rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader className="bg-[var(--bg)]">
                              <TableRow className="border-b border-hairline">
                                <TableHead className="w-[120px]">Code</TableHead>
                                <TableHead>Title</TableHead>
                                <TableHead>Expected Path</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {healthReport.missing.map((row) => (
                                <TableRow key={`missing-${row.rj_id}`} className="border-b border-hairline last:border-0">
                                  <TableCell className="font-mono text-xs tabular-nums">
                                    {formatWorkCode(row.rj_id)}
                                  </TableCell>
                                  <TableCell className="text-sm max-w-[260px] truncate">{row.title}</TableCell>
                                  <TableCell className="font-mono text-xs text-[var(--text-muted)] max-w-[340px] truncate">
                                    {row.local_path}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {healthReport.corrupted.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
                          Empty or Missing Audio ({healthReport.corrupted.length})
                        </h3>
                        <div className="border border-hairline rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader className="bg-[var(--bg)]">
                              <TableRow className="border-b border-hairline">
                                <TableHead className="w-[120px]">Code</TableHead>
                                <TableHead>Title</TableHead>
                                <TableHead>Local Path</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {healthReport.corrupted.map((row) => (
                                <TableRow key={`corrupted-${row.rj_id}`} className="border-b border-hairline last:border-0">
                                  <TableCell className="font-mono text-xs tabular-nums">
                                    {formatWorkCode(row.rj_id)}
                                  </TableCell>
                                  <TableCell className="text-sm max-w-[260px] truncate">{row.title}</TableCell>
                                  <TableCell className="font-mono text-xs text-[var(--text-muted)] max-w-[340px] truncate">
                                    {row.local_path}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {healthReport.duplicates.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
                          Duplicate Paths ({healthReport.duplicates.length})
                        </h3>
                        <div className="border border-hairline rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader className="bg-[var(--bg)]">
                              <TableRow className="border-b border-hairline">
                                <TableHead className="w-[120px]">Primary Code</TableHead>
                                <TableHead className="w-[120px]">Duplicate Code</TableHead>
                                <TableHead>Shared Path</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {healthReport.duplicates.map(([firstId, secondId, dupPath], idx) => (
                                <TableRow key={`dup-${firstId}-${secondId}-${idx}`} className="border-b border-hairline last:border-0">
                                  <TableCell className="font-mono text-xs tabular-nums">
                                    {formatWorkCode(firstId)}
                                  </TableCell>
                                  <TableCell className="font-mono text-xs tabular-nums">
                                    {formatWorkCode(secondId)}
                                  </TableCell>
                                  <TableCell className="font-mono text-xs text-[var(--text-muted)] max-w-[360px] truncate">
                                    {dupPath}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 rounded-lg border border-dashed border-hairline text-center text-sm text-[var(--text-muted)]">
                Run an audit to inspect your local library database against disk storage.
              </div>
            )}
          </section>
        )}

        {/* 3. Lossless Quality Upgrade Scanner */}
        {activeTab === "lossless-scan" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  Lossless Quality Upgrade Scanner
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Compare local lossy-only works (MP3, M4A, OGG, AAC) against remote ASMR.ONE tracks to find available FLAC/WAV masters.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {losslessState.upgrades.length > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleQueueSelectedUpgrades}
                    disabled={selectedUpgrades.size === 0 || isQueueingUpgrades}
                    className="cursor-pointer"
                  >
                    <DownloadSimple size={16} />
                    Queue Selected Upgrades ({selectedUpgrades.size})
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={handleStartLosslessScan}
                  disabled={losslessState.running}
                  className="cursor-pointer"
                >
                  <Waveform size={16} />
                  {losslessState.running ? "Scanning..." : "Scan for Upgrades"}
                </Button>
              </div>
            </div>

            {(losslessState.running || losslessState.total > 0) && (
              <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[var(--text)]">
                    {losslessState.currentCode
                      ? `Checking ${losslessState.currentCode}`
                      : "Preparing scan..."}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {losslessState.current} / {losslessState.total} ({losslessPercent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface border border-hairline overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-cool)] transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: `${losslessPercent}%` }}
                  />
                </div>
              </div>
            )}

            {losslessState.error && (
              <div className="p-3 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs text-[var(--error)] font-mono">
                {losslessState.error}
              </div>
            )}

            {losslessState.upgrades.length > 0 ? (
              <div className="border border-hairline rounded-lg overflow-hidden">
                <Table>
                  <TableHeader className="bg-[var(--bg)]">
                    <TableRow className="border-b border-hairline">
                      <TableHead className="w-[44px]">
                        <Checkbox
                          checked={allUpgradesSelected}
                          onCheckedChange={handleToggleAllUpgrades}
                          aria-label="Select all upgradeable works"
                          className="cursor-pointer"
                        />
                      </TableHead>
                      <TableHead className="w-[120px]">Code</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead className="w-[160px]">Current Formats</TableHead>
                      <TableHead className="w-[160px]">Available Lossless</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {losslessState.upgrades.map((item) => {
                      const code = formatWorkCode(item.rj_id);
                      const checked = selectedUpgrades.has(code);
                      return (
                        <TableRow
                          key={code}
                          onClick={() => toggleUpgradeSelection(code)}
                          className="border-b border-hairline last:border-0 cursor-pointer hover:bg-[var(--bg)]/60"
                        >
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleUpgradeSelection(code)}
                              aria-label={`Select ${code}`}
                              className="cursor-pointer"
                            />
                          </TableCell>
                          <TableCell className="font-mono text-xs tabular-nums">{code}</TableCell>
                          <TableCell className="text-sm max-w-[300px] truncate">{item.title}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {item.current_formats.map((fmt) => (
                                <span
                                  key={fmt}
                                  className="px-1.5 py-0.5 rounded border border-hairline bg-[var(--bg)] font-mono text-[10px] uppercase text-[var(--text-muted)]"
                                >
                                  {fmt}
                                </span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {item.available_lossless.map((fmt) => (
                                <span
                                  key={fmt}
                                  className="px-1.5 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 font-mono text-[10px] uppercase text-[var(--accent-cool)]"
                                >
                                  {fmt}
                                </span>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : losslessState.hasScanned && !losslessState.running ? (
              <div className="p-6 rounded-lg border border-hairline bg-[var(--bg)] text-sm text-[var(--text-muted)] flex items-center gap-3">
                <Check size={18} className="text-[var(--success)]" />
                <span>No lossy works with pending FLAC/WAV upgrades were found.</span>
              </div>
            ) : (
              <div className="p-8 rounded-lg border border-dashed border-hairline text-center text-sm text-[var(--text-muted)]">
                Start a scan to check if any lossy works in your library have lossless masters online.
              </div>
            )}
          </section>
        )}

        {/* 4. Smart .m3u Playlist Generator */}
        {activeTab === "smart-playlist" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">
                Smart .m3u Playlist Generator
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Build a local `.m3u` playlist from your library filtered by keyword, favorites status, and minimum rating.
              </p>
            </div>

            <form onSubmit={handleGeneratePlaylist} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tools-playlist-keyword"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Keyword Filter (optional)
                  </label>
                  <Input
                    id="tools-playlist-keyword"
                    value={playlistKeyword}
                    onChange={(e) => setPlaylistKeyword(e.target.value)}
                    placeholder="Title, circle, CV, tag, or RJ code..."
                    className="bg-[var(--bg)] border-hairline"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tools-playlist-output"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Output Filename
                  </label>
                  <Input
                    id="tools-playlist-output"
                    value={playlistOutputName}
                    onChange={(e) => setPlaylistOutputName(e.target.value)}
                    placeholder="Smart_Collection.m3u"
                    className="bg-[var(--bg)] border-hairline font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div>
                  <label
                    htmlFor="tools-playlist-rating"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Minimum Rating (0.0 – 5.0)
                  </label>
                  <Input
                    id="tools-playlist-rating"
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    value={playlistRatingMin}
                    onChange={(e) => setPlaylistRatingMin(e.target.value)}
                    className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                  />
                </div>
                <div className="pt-5">
                  <ToggleSwitch
                    checked={playlistFavoritesOnly}
                    onChange={setPlaylistFavoritesOnly}
                    label="Favorites Only"
                    description="Restrict tracks to works marked as favorite"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={isGeneratingPlaylist}
                  className="cursor-pointer"
                >
                  <MusicNotes size={16} />
                  {isGeneratingPlaylist ? "Generating..." : "Generate .m3u Playlist"}
                </Button>
              </div>
            </form>

            {playlistResult && (
              <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] space-y-1.5">
                <div className="text-xs text-[var(--text-muted)]">Playlist Output</div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[var(--text)] break-all">
                    {playlistResult.path}
                  </span>
                  <span className="px-2 py-0.5 rounded border border-hairline bg-surface font-mono text-xs tabular-nums text-[var(--accent)]">
                    {playlistResult.tracks_count} tracks
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* 5. Local Storage Auto-Import */}
        {activeTab === "auto-import" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">
                Local Storage Auto-Import
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Scan any existing directory on disk for RJ-prefixed folders, resolve metadata from ASMR.ONE, and register them in your library database.
              </p>
            </div>

            <form onSubmit={handleStartAutoImport} className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[260px]">
                <Input
                  id="tools-auto-import-dir"
                  value={importDir}
                  onChange={(e) => setImportDir(e.target.value)}
                  placeholder="Folder path containing RJ/VJ directories"
                  aria-label="Folder path to scan"
                  className="bg-[var(--bg)] border-hairline font-mono"
                  disabled={autoImportState.running}
                />
              </div>
              <Button
                type="submit"
                disabled={autoImportState.running || !importDir.trim()}
                className="cursor-pointer"
              >
                <FolderOpen size={16} />
                {autoImportState.running ? "Importing..." : "Scan & Import"}
              </Button>
            </form>

            {autoImportState.running && (
              <div className="p-3 rounded-lg border border-hairline bg-[var(--bg)] font-mono text-xs text-[var(--text)] flex items-center gap-2">
                <ArrowsClockwise
                  size={14}
                  className={`text-[var(--accent)] ${shouldReduceMotion ? "" : "animate-spin"}`}
                />
                <span>
                  {autoImportState.currentCode
                    ? `Importing ${autoImportState.currentCode}...`
                    : "Scanning directory..."}
                </span>
              </div>
            )}

            {autoImportState.result && (
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Imported</div>
                  <div className="text-xl font-mono font-semibold text-[var(--success)] tabular-nums mt-1">
                    {autoImportState.result.imported ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Skipped (Existing)</div>
                  <div className="text-xl font-mono font-semibold text-[var(--text)] tabular-nums mt-1">
                    {autoImportState.result.skipped ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Failed</div>
                  <div className="text-xl font-mono font-semibold text-[var(--error)] tabular-nums mt-1">
                    {autoImportState.result.failed ?? 0}
                  </div>
                </div>
              </div>
            )}

            {autoImportState.error && (
              <div className="p-3 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs text-[var(--error)] font-mono">
                {autoImportState.error}
              </div>
            )}

            {autoImportState.discoveredCodes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {autoImportState.discoveredCodes.map((code) => (
                  <span
                    key={code}
                    className="px-2 py-0.5 rounded border border-hairline bg-[var(--bg)] font-mono text-xs tabular-nums text-[var(--text-muted)]"
                  >
                    {code}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 6. FFmpeg Audio Transcoder & EBU R128 Normalizer */}
        {activeTab === "transcode" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  FFmpeg Audio Transcoder &amp; EBU R128 Normalizer
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Batch transcode a library work or folder inside your output directory with optional loudness normalization.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-xs ${
                    transcoderStatus?.ffmpeg_available
                      ? "border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 text-[var(--accent-cool)]"
                      : "border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]"
                  }`}
                >
                  {transcoderStatus?.ffmpeg_available ? (
                    <CheckCircle size={14} weight="fill" />
                  ) : (
                    <WarningCircle size={14} weight="fill" />
                  )}
                  {transcoderStatus?.ffmpeg_available ? "ffmpeg available" : "ffmpeg missing"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={loadTranscoderContext}
                  className="cursor-pointer"
                >
                  <ArrowsClockwise size={14} />
                  Refresh
                </Button>
              </div>
            </div>

            {transcoderStatus && !transcoderStatus.ffmpeg_available && (
              <div className="p-3 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs text-[var(--error)]">
                FFmpeg binary was not found on PATH. Install FFmpeg to enable audio transcoding and EBU R128 loudness normalization.
              </div>
            )}

            <form onSubmit={handleRunTranscoder} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tools-transcode-pick"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Pick from Library
                  </label>
                  <select
                    id="tools-transcode-pick"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setPathOrCode(e.target.value);
                    }}
                    className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <option value="">Select a downloaded work...</option>
                    {localWorks.map((w) => {
                      const code = formatWorkCode(w.rj_id);
                      return (
                        <option key={w.rj_id} value={code}>
                          {code} — {w.title}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tools-transcode-target"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Target Work Code or Relative Path
                  </label>
                  <Input
                    id="tools-transcode-target"
                    value={pathOrCode}
                    onChange={(e) => setPathOrCode(e.target.value)}
                    placeholder="RJ01234567 or folder name"
                    className="bg-[var(--bg)] border-hairline font-mono"
                    disabled={transcodeRun.running}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="tools-transcode-format"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Target Format
                  </label>
                  <select
                    id="tools-transcode-format"
                    value={targetFormat}
                    onChange={(e) => setTargetFormat(e.target.value)}
                    className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm font-mono text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <option value="mp3">mp3</option>
                    <option value="aac">aac</option>
                    <option value="flac">flac</option>
                    <option value="wav">wav</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tools-transcode-bitrate"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Bitrate
                  </label>
                  <select
                    id="tools-transcode-bitrate"
                    value={bitrate}
                    onChange={(e) => setBitrate(e.target.value)}
                    disabled={targetFormat === "flac" || targetFormat === "wav"}
                    className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm font-mono tabular-nums text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="320k">320k</option>
                    <option value="256k">256k</option>
                    <option value="192k">192k</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tools-transcode-lufs"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Target Loudness (LUFS)
                  </label>
                  <Input
                    id="tools-transcode-lufs"
                    type="number"
                    step="0.5"
                    min="-30"
                    max="-5"
                    value={targetLufs}
                    onChange={(e) => setTargetLufs(e.target.value)}
                    disabled={!normalizeLoudness}
                    className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ToggleSwitch
                  checked={normalizeLoudness}
                  onChange={setNormalizeLoudness}
                  label="EBU R128 Loudness Normalization"
                  description="Two-pass loudnorm filter targeting consistent LUFS"
                />
                <ToggleSwitch
                  checked={deleteOriginal}
                  onChange={setDeleteOriginal}
                  label="Delete Original Source Files"
                  description="Remove source files after successful transcode"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={
                    transcodeRun.running ||
                    !pathOrCode.trim() ||
                    transcoderStatus?.ffmpeg_available === false
                  }
                  className="cursor-pointer"
                >
                  <Play size={16} weight="fill" />
                  {transcodeRun.running ? "Transcoding..." : "Run Transcoder"}
                </Button>
              </div>
            </form>

            {(transcodeRun.running || transcodeRun.total > 0) && (
              <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] space-y-2">
                <div className="flex items-center justify-between gap-4 text-xs font-mono tabular-nums">
                  <span className="flex items-center gap-2 text-[var(--text)] truncate">
                    <FileAudio size={14} className="text-[var(--accent)] shrink-0" />
                    <span className="truncate">
                      {transcodeRun.currentFile || "Preparing FFmpeg pipeline..."}
                    </span>
                  </span>
                  <span className="text-[var(--text-muted)] shrink-0">
                    {transcodeRun.current} / {transcodeRun.total} ({transcodePercent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface border border-hairline overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: `${transcodePercent}%` }}
                  />
                </div>
              </div>
            )}

            {transcodeRun.result && (
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Processed</div>
                  <div className="text-xl font-mono font-semibold text-[var(--success)] tabular-nums mt-1">
                    {transcodeRun.result.processed ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Skipped</div>
                  <div className="text-xl font-mono font-semibold text-[var(--text)] tabular-nums mt-1">
                    {transcodeRun.result.skipped ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)]">
                  <div className="text-xs text-[var(--text-muted)]">Failed</div>
                  <div className="text-xl font-mono font-semibold text-[var(--error)] tabular-nums mt-1">
                    {transcodeRun.result.failed ?? 0}
                  </div>
                </div>
              </div>
            )}

            {transcodeRun.error && (
              <div className="p-3 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs text-[var(--error)] font-mono">
                {transcodeRun.error}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

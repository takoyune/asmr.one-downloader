import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowSquareOut,
  ArrowsClockwise,
  Bug,
  CheckCircle,
  CloudArrowDown,
  Copy,
  Cpu,
  Database,
  DownloadSimple,
  HardDrive,
  Lightning,
  TerminalWindow,
  Trash,
  Warning,
  XCircle,
  GlobeSimple,
} from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  api,
  type CacheScanResult,
  type MirrorData,
  type SystemInfo,
  type UpdateCheckResult,
} from "@/lib/api";
import { formatBytes } from "@/lib/format";

type LogLevelFilter = "ALL" | "INFO" | "WARNING" | "ERROR" | "DEBUG";

const LOG_LEVELS: ReadonlyArray<LogLevelFilter> = ["ALL", "INFO", "WARNING", "ERROR", "DEBUG"];

function getLogLineClass(line: string): string {
  if (/\|\s*(ERROR|CRITICAL)\s*\|/i.test(line)) {
    return "text-[var(--error)]";
  }
  if (/\|\s*WARNING\s*\|/i.test(line)) {
    return "text-[var(--accent)]";
  }
  if (/\|\s*DEBUG\s*\|/i.test(line)) {
    return "text-[var(--text-muted)]";
  }
  if (/\|\s*INFO\s*\|/i.test(line)) {
    return "text-[var(--text)]";
  }
  return "text-[var(--text)]";
}

export function SystemPage() {
  const shouldReduceMotion = useReducedMotion() ?? false;

  // Mirrors & Cache
  const [mirrors, setMirrors] = useState<MirrorData[]>([]);
  const [isLoadingMirrors, setIsLoadingMirrors] = useState(false);
  const [isTestingMirrors, setIsTestingMirrors] = useState(false);
  const [cacheData, setCacheData] = useState<CacheScanResult | null>(null);
  const [isCleaningCache, setIsCleaningCache] = useState(false);
  const [isRepairingDb, setIsRepairingDb] = useState(false);

  // Runtime Capabilities & Update Check
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(true);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  // Live singularity.log Viewer
  const [logLines, setLogLines] = useState<string[]>([]);
  const [logLevel, setLogLevel] = useState<LogLevelFilter>("ALL");
  const [logCount, setLogCount] = useState<number>(200);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [autoPollLogs, setAutoPollLogs] = useState(true);
  const [autoScrollLogs, setAutoScrollLogs] = useState(true);
  const [isExportingLogs, setIsExportingLogs] = useState(false);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  // Confirm Dialog
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    desc: string;
    destructive: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: "",
    desc: "",
    destructive: false,
    onConfirm: () => {},
  });

  const fetchMirrors = useCallback(async () => {
    setIsLoadingMirrors(true);
    try {
      const data = await api.getMirrors();
      setMirrors(data);
    } catch {
      toast.error("Failed to load mirrors.");
    } finally {
      setIsLoadingMirrors(false);
    }
  }, []);

  const fetchCache = useCallback(async () => {
    try {
      const data = await api.scanCache();
      setCacheData(data);
    } catch {
      // Ignore cache scan failure on startup
    }
  }, []);

  const fetchSystemInfo = useCallback(async () => {
    setIsLoadingInfo(true);
    try {
      const info = await api.getSystemInfo();
      setSystemInfo(info);
    } catch {
      toast.error("Failed to fetch runtime capabilities.");
    } finally {
      setIsLoadingInfo(false);
    }
  }, []);

  const fetchLogs = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoadingLogs(true);
      try {
        const res = await api.getSystemLogs(logCount, logLevel);
        setLogLines(res.lines ?? []);
      } catch {
        if (!silent) toast.error("Failed to fetch system logs.");
      } finally {
        if (!silent) setIsLoadingLogs(false);
      }
    },
    [logCount, logLevel],
  );

  useEffect(() => {
    void fetchMirrors();
    void fetchCache();
    void fetchSystemInfo();
  }, [fetchMirrors, fetchCache, fetchSystemInfo]);

  useEffect(() => {
    void fetchLogs(false);
  }, [fetchLogs]);

  useEffect(() => {
    if (!autoPollLogs) return;
    const timer = setInterval(() => {
      void fetchLogs(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [autoPollLogs, fetchLogs]);

  useEffect(() => {
    if (autoScrollLogs && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logLines, autoScrollLogs]);

  const handleTestMirrors = async () => {
    setIsTestingMirrors(true);
    toast.info("Testing mirrors...");
    try {
      const res = await api.selectFastestMirror();
      if (res.status === "ok") {
        toast.success(`Selected fastest mirror: ${res.fastest}`);
        await fetchMirrors();
      } else {
        toast.error(res.message || "Failed to select fastest mirror.");
      }
    } catch {
      toast.error("Error testing mirrors.");
    } finally {
      setIsTestingMirrors(false);
    }
  };

  const handleCheckUpdates = async () => {
    setIsCheckingUpdate(true);
    try {
      const res = await api.checkForUpdates();
      setUpdateResult(res);
      if (res.has_update) {
        toast.info(`Update available: ${res.latest_version ?? "new release"}`);
      } else {
        toast.success(`Up to date (${res.current_version}).`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to check for updates.");
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleRepairDb = () => {
    setConfirmState({
      open: true,
      title: "Repair Database",
      desc: "This runs SQLite integrity checks and VACUUM to optimize space. The database may lock briefly during repair.",
      destructive: false,
      onConfirm: async () => {
        setIsRepairingDb(true);
        toast.info("Repairing database...");
        try {
          const res = await api.repairDb();
          if (res.status === "ok") {
            toast.success(res.message);
          } else {
            toast.error(res.message);
          }
        } catch {
          toast.error("Database repair failed.");
        } finally {
          setIsRepairingDb(false);
        }
      },
    });
  };

  const handleCleanCache = () => {
    setConfirmState({
      open: true,
      title: "Clear Temporary Cache",
      desc: "This will permanently remove all temporary files in .cache. Downloaded library works will not be affected.",
      destructive: true,
      onConfirm: async () => {
        setIsCleaningCache(true);
        try {
          await api.cleanCache();
          toast.success("Cache cleared.");
          await fetchCache();
        } catch {
          toast.error("Failed to clear cache.");
        } finally {
          setIsCleaningCache(false);
        }
      },
    });
  };

  const handleCopyVisibleLogs = async () => {
    if (logLines.length === 0) {
      toast.info("No log lines to copy.");
      return;
    }
    try {
      await navigator.clipboard.writeText(logLines.join("\n"));
      toast.success(`Copied ${logLines.length} log line(s) to clipboard.`);
    } catch {
      toast.error("Failed to access clipboard.");
    }
  };

  const handleCopyGitHubReport = async () => {
    setIsExportingLogs(true);
    try {
      const bundle = await api.getBugReportBundle(250);
      await navigator.clipboard.writeText(bundle.markdown_snippet);
      toast.success(
        `Copied GitHub Issue snippet (${bundle.line_count} log lines, paths redacted).`,
      );
    } catch {
      toast.error("Failed to copy diagnostic report.");
    } finally {
      setIsExportingLogs(false);
    }
  };

  const handleDownloadDebugReport = async () => {
    setIsExportingLogs(true);
    try {
      const bundle = await api.getBugReportBundle(500);
      const blob = new Blob([bundle.report_text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = bundle.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${bundle.filename} — drag & drop it onto a GitHub issue.`);
    } catch {
      toast.error("Failed to export debug report.");
    } finally {
      setIsExportingLogs(false);
    }
  };

  const capabilityEntries = systemInfo ? Object.entries(systemInfo.capabilities) : [];

  return (
    <div className="flex flex-col h-full p-6 md:p-8 overflow-y-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]">
            System &amp; Diagnostics
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Runtime capabilities, release updates, API mirrors, database maintenance, and live logs.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleCheckUpdates}
          disabled={isCheckingUpdate}
          className="cursor-pointer"
        >
          <CloudArrowDown size={16} />
          {isCheckingUpdate ? "Checking GitHub..." : "Check for Updates"}
        </Button>
      </div>

      <div className="space-y-6 max-w-6xl pb-12">
        {/* Runtime Capabilities + Update Check */}
        <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Cpu size={18} className="text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">
                Runtime &amp; Binary Capabilities
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded border border-hairline bg-[var(--bg)] font-mono text-xs tabular-nums text-[var(--text)]">
                {systemInfo?.version ?? "--"}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={fetchSystemInfo}
                aria-label="Refresh capabilities"
                className="cursor-pointer"
              >
                <ArrowsClockwise size={14} />
              </Button>
            </div>
          </div>

          {isLoadingInfo ? (
            <div className="text-xs font-mono text-[var(--text-muted)]">Inspecting runtime...</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {capabilityEntries.map(([name, available]) => (
                <div
                  key={name}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border ${
                    available
                      ? "border-[var(--accent-cool)]/35 bg-[var(--accent-cool)]/10"
                      : "border-hairline bg-[var(--bg)]"
                  }`}
                >
                  <span className="font-mono text-xs text-[var(--text)]">{name}</span>
                  {available ? (
                    <CheckCircle
                      size={15}
                      weight="fill"
                      className="text-[var(--accent-cool)] shrink-0"
                    />
                  ) : (
                    <XCircle
                      size={15}
                      weight="fill"
                      className="text-[var(--text-muted)] shrink-0"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {updateResult && (
            <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
                  {updateResult.has_update ? (
                    <CloudArrowDown size={18} className="text-[var(--accent)]" />
                  ) : (
                    <CheckCircle size={18} weight="fill" className="text-[var(--success)]" />
                  )}
                  <span>
                    {updateResult.has_update
                      ? `New release available: ${updateResult.latest_version ?? "unknown"}`
                      : `Running latest release (${updateResult.current_version})`}
                  </span>
                </div>
                {updateResult.has_update && updateResult.zip_url && (
                  <a
                    href={updateResult.zip_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--accent)] text-xs font-mono text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
                  >
                    Download Release
                    <ArrowSquareOut size={13} />
                  </a>
                )}
              </div>
              {updateResult.release_notes && (
                <pre className="text-xs font-mono text-[var(--text-muted)] whitespace-pre-wrap max-h-36 overflow-y-auto border-t border-hairline pt-2">
                  {updateResult.release_notes}
                </pre>
              )}
            </div>
          )}
        </section>

        {/* Network Mirrors + Maintenance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* API Mirrors */}
          <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GlobeSimple size={18} className="text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--text)]">API Mirrors</h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestMirrors}
                disabled={isTestingMirrors || isLoadingMirrors}
                className="cursor-pointer"
              >
                <Lightning
                  size={14}
                  className={isTestingMirrors && !shouldReduceMotion ? "animate-pulse" : ""}
                />
                {isTestingMirrors ? "Testing..." : "Find Fastest"}
              </Button>
            </div>

            {isLoadingMirrors ? (
              <div className="py-6 text-center text-xs font-mono text-[var(--text-muted)]">
                Probing mirrors...
              </div>
            ) : (
              <div className="space-y-2">
                {mirrors.map((m) => (
                  <div
                    key={m.url}
                    className="flex items-center justify-between gap-3 p-3 rounded-md border border-hairline bg-[var(--bg)]"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-[var(--text)] truncate">{m.url}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5 truncate">
                        Status:{" "}
                        <span
                          className={
                            m.status === "UP" ? "text-[var(--success)]" : "text-[var(--error)]"
                          }
                        >
                          {m.status}
                        </span>
                        {m.error ? ` — ${m.error}` : ""}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        m.latency_ms > 0 && m.latency_ms < 500
                          ? "text-[var(--success)]"
                          : m.latency_ms > 0
                            ? "text-[var(--accent)]"
                            : "text-[var(--error)]"
                      }`}
                    >
                      {m.latency_ms > 0 ? `${m.latency_ms} ms` : "FAIL"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Maintenance */}
          <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HardDrive size={18} className="text-[var(--accent-cool)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">Maintenance</h2>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 p-4 rounded-md border border-hairline bg-[var(--bg)]">
                <div>
                  <h3 className="text-sm font-medium text-[var(--text)] flex items-center gap-2">
                    <Database size={16} className="text-[var(--text-muted)]" />
                    Database Optimization
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Run SQLite integrity check and VACUUM compaction.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRepairDb}
                  disabled={isRepairingDb}
                  className="cursor-pointer shrink-0"
                >
                  <ArrowsClockwise
                    size={14}
                    className={isRepairingDb && !shouldReduceMotion ? "animate-spin" : ""}
                  />
                  Repair
                </Button>
              </div>

              <div className="flex items-center justify-between gap-4 p-4 rounded-md border border-hairline border-l-4 border-l-[var(--error)]/60 bg-[var(--bg)]">
                <div>
                  <h3 className="text-sm font-medium text-[var(--text)] flex items-center gap-2">
                    <Warning size={16} className="text-[var(--error)]" />
                    Clear Temporary Cache
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] font-mono tabular-nums mt-1">
                    {cacheData
                      ? `${cacheData.file_count} file(s) — ${formatBytes(cacheData.total_size)}`
                      : "0 B"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleCleanCache}
                  disabled={isCleaningCache || !cacheData || cacheData.file_count === 0}
                  className="cursor-pointer shrink-0"
                >
                  <Trash size={14} />
                  Clear
                </Button>
              </div>
            </div>
          </section>
        </div>

        {/* Live singularity.log Viewer */}
        <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TerminalWindow size={18} className="text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">
                Live singularity.log Viewer
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Level Filter */}
              <div className="flex items-center rounded-md border border-hairline bg-[var(--bg)] p-0.5">
                {LOG_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLogLevel(lvl)}
                    className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                      logLevel === lvl
                        ? "bg-surface text-[var(--accent)] border border-hairline"
                        : "text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <select
                value={logCount}
                onChange={(e) => setLogCount(Number(e.target.value))}
                aria-label="Log line limit"
                className="h-7 rounded-md border border-hairline bg-[var(--bg)] px-2 text-xs font-mono tabular-nums text-[var(--text)] cursor-pointer"
              >
                <option value={100}>100 lines</option>
                <option value={200}>200 lines</option>
                <option value={500}>500 lines</option>
              </select>

              <button
                type="button"
                onClick={() => setAutoPollLogs((v) => !v)}
                className={`px-2.5 py-1 rounded-md border text-xs font-mono cursor-pointer transition-colors ${
                  autoPollLogs
                    ? "border-[var(--accent-cool)]/50 bg-[var(--accent-cool)]/10 text-[var(--accent-cool)]"
                    : "border-hairline bg-[var(--bg)] text-[var(--text-muted)]"
                }`}
              >
                Auto-Poll: {autoPollLogs ? "ON" : "OFF"}
              </button>

              <button
                type="button"
                onClick={() => setAutoScrollLogs((v) => !v)}
                className={`px-2.5 py-1 rounded-md border text-xs font-mono cursor-pointer transition-colors ${
                  autoScrollLogs
                    ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent)]"
                    : "border-hairline bg-[var(--bg)] text-[var(--text-muted)]"
                }`}
              >
                Follow Tail: {autoScrollLogs ? "ON" : "OFF"}
              </button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyVisibleLogs()}
                disabled={logLines.length === 0}
                title="Copy visible log lines to clipboard"
                className="cursor-pointer"
              >
                <Copy size={14} />
                Copy Logs
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyGitHubReport()}
                disabled={isExportingLogs}
                title="Copy redacted environment + logs formatted for GitHub Issues"
                className="cursor-pointer"
              >
                <Bug size={14} />
                Copy for GitHub Issue
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleDownloadDebugReport()}
                disabled={isExportingLogs}
                title="Download sanitized .txt debug report ready to attach to GitHub Issues"
                className="cursor-pointer"
              >
                <DownloadSimple size={14} />
                Download Report
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fetchLogs(false)}
                disabled={isLoadingLogs}
                className="cursor-pointer"
              >
                <ArrowsClockwise size={14} />
                Refresh
              </Button>
            </div>
          </div>

          <div
            ref={logContainerRef}
            className="h-80 overflow-y-auto rounded-md border border-hairline bg-[var(--bg)] p-3 font-mono text-xs tabular-nums leading-relaxed space-y-0.5"
          >
            {logLines.length === 0 ? (
              <div className="text-[var(--text-muted)] py-8 text-center">
                No log entries match the current filter.
              </div>
            ) : (
              logLines.map((line, idx) => (
                <div key={idx} className={`${getLogLineClass(line)} break-all`}>
                  {line}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmState.open}
        onOpenChange={(open) => setConfirmState((prev) => ({ ...prev, open }))}
        title={confirmState.title}
        description={confirmState.desc}
        onConfirm={confirmState.onConfirm}
        confirmText="Confirm"
        destructive={confirmState.destructive}
      />
    </div>
  );
}

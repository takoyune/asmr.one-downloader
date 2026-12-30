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
  Power,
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
import { useI18n } from "@/contexts/LocaleContext";
import {
  api,
  type CacheScanResult,
  type MirrorData,
  type SystemInfo,
  type UpdateCheckResult,
} from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { useServerRestarting, useServerStopped, wsClient } from "@/lib/ws";

type LogLevelFilter = "ALL" | "INFO" | "WARNING" | "ERROR" | "DEBUG";

const LOG_LEVELS: ReadonlyArray<LogLevelFilter> = ["ALL", "INFO", "WARNING", "ERROR", "DEBUG"];

interface ReleaseNoteBlock {
  kind: "heading" | "bullet" | "text";
  title?: string;
  body: string;
}

function cleanInlineMarkdown(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .trim();
}

function parseReleaseNotes(markdown: string): ReleaseNoteBlock[] {
  const blocks: ReleaseNoteBlock[] = [];
  let inFencedBlock = false;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (/^(?:```|~~~)/.test(trimmed)) {
      inFencedBlock = !inFencedBlock;
      continue;
    }
    if (inFencedBlock) continue;
    if (!trimmed || trimmed === "---") continue;
    if (/^!\[[^\]]*\]\([^)]+\)$/.test(trimmed) || /^<img\b/i.test(trimmed)) {
      continue;
    }
    if (/^#{1,4}\s+/.test(trimmed)) {
      const headingText = cleanInlineMarkdown(trimmed.replace(/^#{1,4}\s+/, ""));
      if (headingText) {
        blocks.push({ kind: "heading", body: headingText });
      }
      continue;
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      const itemRaw = trimmed.replace(/^[-*•]\s+/, "");
      const boldSplit = itemRaw.match(/^\*\*([^*]+):\*\*\s*(.*)$/);
      if (boldSplit) {
        blocks.push({
          kind: "bullet",
          title: cleanInlineMarkdown(boldSplit[1]),
          body: cleanInlineMarkdown(boldSplit[2]),
        });
      } else {
        blocks.push({ kind: "bullet", body: cleanInlineMarkdown(itemRaw) });
      }
      continue;
    }
    if (
      /^\*\*Full Changelog\*\*/i.test(trimmed) ||
      /^Full Changelog:/i.test(trimmed)
    ) {
      continue;
    }
    blocks.push({ kind: "text", body: cleanInlineMarkdown(trimmed) });
  }
  return blocks;
}

function computeLogLineClasses(lines: string[]): string[] {
  let activeClass = "text-[var(--text)]";
  return lines.map((line) => {
    if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}|^\d{2}:\d{2}:\d{2}\s+\|/.test(line)) {
      if (/\|\s*(ERROR|CRITICAL)\s*\|/i.test(line)) {
        activeClass = "text-[var(--error)]";
      } else if (/\|\s*WARNING\s*\|/i.test(line)) {
        activeClass = "text-[var(--accent)]";
      } else if (/\|\s*DEBUG\s*\|/i.test(line)) {
        activeClass = "text-[var(--text-muted)]";
      } else {
        activeClass = "text-[var(--text)]";
      }
    }
    return activeClass;
  });
}

export function SystemPage() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { t } = useI18n();

  // Mirrors & Cache
  const [mirrors, setMirrors] = useState<MirrorData[]>([]);
  const [isLoadingMirrors, setIsLoadingMirrors] = useState(false);
  const [isTestingMirrors, setIsTestingMirrors] = useState(false);
  const [cacheData, setCacheData] = useState<CacheScanResult | null>(null);
  const [isCleaningCache, setIsCleaningCache] = useState(false);
  const [isRepairingDb, setIsRepairingDb] = useState(false);

  // Runtime Capabilities & Update Check
  const isServerStopped = useServerStopped();
  const isServerRestarting = useServerRestarting();
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(true);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [selectedReleaseTag, setSelectedReleaseTag] = useState<string>("");
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [isStoppingServer, setIsStoppingServer] = useState(false);
  const [isRestartingServer, setIsRestartingServer] = useState(false);

  // Live singularity.log Viewer
  const [logLines, setLogLines] = useState<string[]>([]);
  const [logLevel, setLogLevel] = useState<LogLevelFilter>("ALL");
  const [logCount, setLogCount] = useState<number>(200);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [autoPollLogs, setAutoPollLogs] = useState(true);
  const [autoScrollLogs, setAutoScrollLogs] = useState(true);
  const [isExportingLogs, setIsExportingLogs] = useState(false);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const logsReqIdRef = useRef(0);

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
      const reqId = ++logsReqIdRef.current;
      if (!silent) setIsLoadingLogs(true);
      try {
        const res = await api.getSystemLogs(logCount, logLevel);
        if (reqId !== logsReqIdRef.current) return;
        setLogLines(res.lines ?? []);
      } catch {
        if (!silent && reqId === logsReqIdRef.current) {
          toast.error("Failed to fetch system logs.");
        }
      } finally {
        if (!silent && reqId === logsReqIdRef.current) {
          setIsLoadingLogs(false);
        }
      }
    },
    [logCount, logLevel],
  );

  const handleCheckUpdates = useCallback(async (forceRefresh = true) => {
    setIsCheckingUpdate(true);
    try {
      const res = await api.checkForUpdates(forceRefresh);
      setUpdateResult(res);
      const firstTag = res.releases?.[0]?.tag || res.latest_version || "";
      setSelectedReleaseTag(firstTag);
      if (forceRefresh) {
        if (res.reachable === false) {
          toast.error(res.error || "Could not reach GitHub Releases.");
        } else if (res.has_update) {
          toast.info(`New version available: ${res.latest_version ?? "new release"}`);
        } else {
          toast.success(`Up to date (${res.current_version}).`);
        }
      }
    } catch (err) {
      if (forceRefresh) {
        toast.error(err instanceof Error ? err.message : "Failed to check for updates.");
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  }, []);

  useEffect(() => {
    void fetchMirrors();
    void fetchCache();
    void fetchSystemInfo();
    void handleCheckUpdates(false);
  }, [fetchMirrors, fetchCache, fetchSystemInfo, handleCheckUpdates]);

  useEffect(() => {
    const onRestarted = () => {
      setIsRestartingServer(false);
      void fetchSystemInfo();
      void handleCheckUpdates(false);
      void fetchMirrors();
      void fetchLogs(false);
    };
    window.addEventListener("asmr:server-restarted", onRestarted);
    return () => window.removeEventListener("asmr:server-restarted", onRestarted);
  }, [fetchSystemInfo, handleCheckUpdates, fetchMirrors, fetchLogs]);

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
      if (res.mirrors) {
        setMirrors(res.mirrors);
      }
      if (res.status === "ok") {
        toast.success(`Selected fastest mirror: ${res.fastest}`);
      } else {
        toast.error(res.message || "Failed to select fastest mirror.");
      }
      if (!res.mirrors) {
        await fetchMirrors();
      }
    } catch {
      toast.error("Error testing mirrors.");
      void fetchMirrors();
    } finally {
      setIsTestingMirrors(false);
    }
  };

  const handleRestartServer = () => {
    setConfirmState({
      open: true,
      title: "Restart Local Server",
      desc: "Restart the local ASMR.ONE Web Workstation backend? Any running downloads will pause and this page will reconnect automatically once it finishes booting.",
      destructive: false,
      onConfirm: async () => {
        setIsRestartingServer(true);
        try {
          await api.restartServer();
          wsClient.markRestarting();
          toast.info("Restarting local server...");
        } catch (err) {
          setIsRestartingServer(false);
          toast.error(err instanceof Error ? err.message : "Failed to restart server.");
        }
      },
    });
  };

  const handleStopServer = () => {
    setConfirmState({
      open: true,
      title: "Stop Local Server",
      desc: "Shut down the local ASMR.ONE Web Workstation backend? Any running downloads will pause and this browser tab will disconnect.",
      destructive: true,
      onConfirm: async () => {
        setIsStoppingServer(true);
        try {
          await api.shutdownServer();
          wsClient.markShuttingDown();
          toast.success("Server stopped cleanly. You can close this browser tab.");
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed to stop server.");
        } finally {
          setIsStoppingServer(false);
        }
      },
    });
  };

  const handleInstallUpdate = () => {
    const targetTag = updateResult?.latest_version || "latest release";
    setConfirmState({
      open: true,
      title: `Install ${targetTag}`,
      desc: `Download and apply ${targetTag} from GitHub? Your config.json and history.db are automatically backed up to .update_backup/ before extracting. Stop and relaunch the server after installation completes.`,
      destructive: false,
      onConfirm: async () => {
        setIsApplyingUpdate(true);
        toast.info(`Downloading ${targetTag}...`);
        try {
          const res = await api.applyUpdate(false);
          toast.success(res.message);
          void handleCheckUpdates(true);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Update installation failed.");
        } finally {
          setIsApplyingUpdate(false);
        }
      },
    });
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
  const releasesList = updateResult?.releases ?? [];
  const activeRelease =
    releasesList.find((r) => r.tag === selectedReleaseTag) ?? releasesList[0] ?? null;
  const activeReleaseBlocks = activeRelease
    ? parseReleaseNotes(activeRelease.notes)
    : updateResult?.release_notes
      ? parseReleaseNotes(updateResult.release_notes)
      : [];

  const logLineClasses = computeLogLineClasses(logLines);

  return (
    <div className="flex flex-col h-full p-6 md:p-8 overflow-y-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]">
            {t("system.title")}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {t("system.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleCheckUpdates(true)}
            disabled={isCheckingUpdate || isServerStopped || isServerRestarting}
            className="cursor-pointer"
          >
            <CloudArrowDown size={16} />
            {isCheckingUpdate ? t("system.checkingUpdates") : t("system.checkUpdates")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleRestartServer}
            disabled={isRestartingServer || isServerRestarting || isServerStopped || isStoppingServer}
            className="cursor-pointer"
          >
            <ArrowsClockwise
              size={16}
              className={
                (isRestartingServer || isServerRestarting) && !shouldReduceMotion
                  ? "animate-spin"
                  : ""
              }
            />
            {isRestartingServer || isServerRestarting
              ? t("system.restartingServer")
              : t("system.restartServer")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleStopServer}
            disabled={isStoppingServer || isServerStopped || isRestartingServer || isServerRestarting}
            className="cursor-pointer"
          >
            <Power size={16} weight="bold" />
            {isServerStopped
              ? t("system.serverStopped")
              : isStoppingServer
                ? t("system.stoppingServer")
                : t("system.stopServer")}
          </Button>
        </div>
      </div>

      <div className="space-y-6 max-w-6xl pb-12">
        {/* Updates & What's Updated */}
        <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CloudArrowDown size={18} className="text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">
                {t("system.updatesTitle")}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded border border-hairline bg-[var(--bg)] font-mono text-xs tabular-nums text-[var(--text)]">
                {t("system.installed")}: {updateResult?.current_version ?? systemInfo?.version ?? "--"}
              </span>
              {updateResult?.reachable === false ? (
                <span className="px-2.5 py-0.5 rounded border border-[var(--error)]/40 bg-[var(--error)]/10 font-mono text-xs text-[var(--error)]">
                  {t("system.offline")}
                </span>
              ) : updateResult?.has_update ? (
                <span className="px-2.5 py-0.5 rounded border border-[var(--accent)]/60 bg-[var(--accent)]/15 font-mono text-xs text-[var(--accent)] font-medium">
                  {t("system.updateAvailable")}: {updateResult.latest_version}
                </span>
              ) : updateResult ? (
                <span className="px-2.5 py-0.5 rounded border border-[var(--success)]/50 bg-[var(--success)]/15 font-mono text-xs text-[var(--success)] font-medium">
                  {t("system.upToDate")}
                </span>
              ) : null}
            </div>
          </div>

          {!updateResult ? (
            <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
              <span>
                {isCheckingUpdate
                  ? "Checking GitHub for new releases and changelog notes..."
                  : "Click Check for Updates to fetch the latest version and changelog."}
              </span>
            </div>
          ) : updateResult.reachable === false ? (
            <div className="p-4 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[var(--text)]">
                <Warning size={16} className="text-[var(--error)] shrink-0" />
                <span>
                  {updateResult.error ||
                    "Could not reach GitHub Releases API. Check your connection or proxy settings."}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCheckUpdates(true)}
                disabled={isCheckingUpdate}
                className="cursor-pointer"
              >
                Retry
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--text)]">
                  {updateResult.has_update ? (
                    <CloudArrowDown size={20} className="text-[var(--accent)] shrink-0" />
                  ) : (
                    <CheckCircle size={20} weight="fill" className="text-[var(--success)] shrink-0" />
                  )}
                  <div>
                    <div>
                      {updateResult.has_update
                        ? `New version available: ${updateResult.release_name || updateResult.latest_version}`
                        : `You are running the latest version (${updateResult.current_version})`}
                    </div>
                    {updateResult.has_update && (
                      <div className="text-xs font-normal text-[var(--text-muted)] mt-0.5">
                        Installed {updateResult.current_version} → Latest{" "}
                        {updateResult.latest_version}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {updateResult.has_update && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleInstallUpdate}
                      disabled={isApplyingUpdate || isServerStopped}
                      className="cursor-pointer bg-[var(--accent)] text-[var(--bg)] hover:bg-[var(--accent)]/90"
                    >
                      <DownloadSimple size={14} />
                      {isApplyingUpdate ? t("system.installing") : t("system.installUpdate")}
                    </Button>
                  )}
                  {updateResult.zip_url && (
                    <a
                      href={updateResult.zip_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-hairline bg-[var(--surface)] text-xs font-mono text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
                    >
                      {t("system.downloadZip")}
                      <ArrowSquareOut size={13} />
                    </a>
                  )}
                  {updateResult.release_url && (
                    <a
                      href={updateResult.release_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-hairline bg-[var(--surface)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      {t("system.githubRelease")}
                      <ArrowSquareOut size={13} />
                    </a>
                  )}
                </div>
              </div>

              {/* Recent Releases Selector + Formatted What's Updated List */}
              {(releasesList.length > 0 || activeReleaseBlocks.length > 0) && (
                <div className="rounded-lg border border-hairline bg-[var(--bg)] overflow-hidden">
                  {releasesList.length > 0 && (
                    <div className="md:hidden px-4 py-3 border-b border-hairline flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-muted)] shrink-0">
                        {t("system.whatsUpdated")} ({releasesList.length})
                      </span>
                      <select
                        value={activeRelease?.tag ?? ""}
                        onChange={(e) => setSelectedReleaseTag(e.target.value)}
                        aria-label={t("system.whatsUpdated")}
                        className="h-8 max-w-[65%] rounded-md border border-hairline bg-[var(--surface)] px-2.5 text-xs font-mono tabular-nums text-[var(--text)] cursor-pointer"
                      >
                        {releasesList.map((rel) => {
                          const statusSuffix = rel.is_current
                            ? " (current)"
                            : rel.is_newer
                              ? " (new)"
                              : "";
                          const dateSuffix = rel.published_at
                            ? ` · ${rel.published_at.slice(0, 10)}`
                            : "";
                          return (
                            <option key={rel.tag} value={rel.tag}>
                              {`${rel.tag}${statusSuffix}${dateSuffix}`}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div
                    className={
                      releasesList.length > 0
                        ? "grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)]"
                        : "flex flex-col"
                    }
                  >
                    {releasesList.length > 0 && (
                      <div className="hidden md:flex md:flex-col md:border-r border-hairline bg-[var(--surface)]/30">
                        <div className="h-9 px-3 border-b border-hairline flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--text-muted)]">
                            {t("system.whatsUpdated")}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                            {releasesList.length}
                          </span>
                        </div>
                        <div
                          role="listbox"
                          aria-label={t("system.whatsUpdated")}
                          className="max-h-72 overflow-y-auto p-1.5 space-y-1"
                        >
                          {releasesList.map((rel) => {
                            const selected = (activeRelease?.tag ?? "") === rel.tag;
                            const dotColor = rel.is_newer
                              ? "bg-[var(--accent)]"
                              : rel.is_current
                                ? "bg-[var(--success)]"
                                : "bg-[var(--text-muted)]/35";
                            return (
                              <button
                                key={rel.tag}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                onClick={() => setSelectedReleaseTag(rel.tag)}
                                className={`h-9 w-full px-2.5 rounded-md border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                                  selected
                                    ? "bg-[var(--surface)] border-hairline text-[var(--text)]"
                                    : "border-transparent text-[var(--text-muted)] hover:bg-[var(--surface)]/60 hover:text-[var(--text)]"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    aria-hidden="true"
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`}
                                  />
                                  <span
                                    className={`font-mono text-xs tabular-nums truncate ${
                                      selected ? "font-medium text-[var(--text)]" : ""
                                    }`}
                                  >
                                    {rel.tag}
                                  </span>
                                </span>
                                <span className="shrink-0 font-mono text-[11px] tabular-nums">
                                  {rel.is_current ? (
                                    <span className="text-[var(--success)]">current</span>
                                  ) : rel.is_newer ? (
                                    <span className="text-[var(--accent)]">new</span>
                                  ) : rel.published_at ? (
                                    <span className="text-[var(--text-muted)]">
                                      {rel.published_at.slice(0, 10)}
                                    </span>
                                  ) : null}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col min-w-0">
                      {activeRelease && (
                        <div className="min-h-9 px-4 py-2 border-b border-hairline flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--text)] truncate">
                            {activeRelease.name}
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            {activeRelease.published_at && (
                              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                                {activeRelease.published_at.slice(0, 10)}
                              </span>
                            )}
                            {activeRelease.url && (
                              <a
                                href={activeRelease.url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Open ${activeRelease.tag} on GitHub`}
                                title={`Open ${activeRelease.tag} on GitHub`}
                                className="inline-flex items-center text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
                              >
                                <ArrowSquareOut size={13} />
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {activeReleaseBlocks.length > 0 ? (
                        <div className="p-4 space-y-2 max-h-72 overflow-y-auto text-xs leading-relaxed">
                          {activeReleaseBlocks.map((block, idx) => {
                            if (block.kind === "heading") {
                              return (
                                <div
                                  key={idx}
                                  className="pt-2 first:pt-0 text-xs font-medium text-[var(--accent)]"
                                >
                                  {block.body}
                                </div>
                              );
                            }
                            if (block.kind === "bullet") {
                              return (
                                <div
                                  key={idx}
                                  className="flex items-start gap-2.5 text-[var(--text-muted)]"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0"
                                  />
                                  <span>
                                    {block.title ? (
                                      <>
                                        <strong className="text-[var(--text)] font-medium">
                                          {block.title}:
                                        </strong>{" "}
                                        {block.body}
                                      </>
                                    ) : (
                                      block.body
                                    )}
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <p key={idx} className="text-[var(--text-muted)]">
                                {block.body}
                              </p>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-4 text-xs text-[var(--text-muted)]">
                          No changelog notes provided for this release.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Runtime Capabilities */}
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
                            m.status === "UP"
                              ? "text-[var(--success)]"
                              : m.status === "DOWN" || Boolean(m.error)
                                ? "text-[var(--error)]"
                                : "text-[var(--text-muted)]"
                          }
                        >
                          {m.status}
                        </span>
                        {m.error ? ` — ${m.error}` : ""}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        m.latency_ms >= 0 && m.latency_ms < 500
                          ? "text-[var(--success)]"
                          : m.latency_ms >= 0
                            ? "text-[var(--accent)]"
                            : "text-[var(--error)]"
                      }`}
                    >
                      {m.latency_ms >= 0 ? `${m.latency_ms} ms` : "FAIL"}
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
                <ArrowsClockwise
                  size={14}
                  className={isLoadingLogs && !shouldReduceMotion ? "animate-spin" : ""}
                />
                Refresh
              </Button>
            </div>
          </div>

          <div
            ref={logContainerRef}
            onScroll={() => {
              const el = logContainerRef.current;
              if (!el || !autoScrollLogs) return;
              const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
              if (distanceFromBottom > 36) {
                setAutoScrollLogs(false);
              }
            }}
            className="h-80 overflow-y-auto rounded-md border border-hairline bg-[var(--bg)] p-3 font-mono text-xs tabular-nums leading-relaxed space-y-0.5"
          >
            {logLines.length === 0 ? (
              <div className="text-[var(--text-muted)] py-8 text-center">
                No log entries match the current filter.
              </div>
            ) : (
              logLines.map((line, idx) => (
                <div
                  key={idx}
                  className={`${logLineClasses[idx]} whitespace-pre-wrap [overflow-wrap:anywhere]`}
                >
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

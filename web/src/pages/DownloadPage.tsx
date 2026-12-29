import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  ArrowsClockwise,
  CheckCircle,
  DownloadSimple,
  FileText,
  ListDashes,
  Pause,
  Play,
  Plus,
  Trash,
  UploadSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { LiveProgressPanel } from "@/components/download/LiveProgressPanel";
import { RjCodeInput } from "@/components/download/RjCodeInput";
import {
  TrackTreeSelector,
  type TrackItem as SelectorTrackItem,
} from "@/components/download/TrackTreeSelector";
import { WorkMetadataCard } from "@/components/download/WorkMetadataCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/contexts/LocaleContext";
import {
  api,
  type BatchParseResponse,
  type QueueItem,
  type WorkMetadata,
} from "@/lib/api";
import { formatWorkCode } from "@/lib/format";
import {
  clearDownloadDraft,
  loadDownloadDraft,
  saveDownloadDraft,
} from "@/lib/sessionMemory";
import { collectLeafPaths, toSelectorTracks } from "@/lib/trackUtils";
import { wsClient } from "@/lib/ws";

type DownloadMode = "selective" | "batch";

export function DownloadPage() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { t } = useI18n();
  const initialDraft = useMemo(() => loadDownloadDraft(), []);
  const [mode, setMode] = useState<DownloadMode>(() => initialDraft?.mode ?? "selective");

  // Single / Selective Work state
  const [fetchingCode, setFetchingCode] = useState<string | null>(
    () => initialDraft?.selectiveCode ?? null,
  );
  const [workMeta, setWorkMeta] = useState<WorkMetadata | null>(null);
  const [trackTree, setTrackTree] = useState<SelectorTrackItem[]>([]);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isSubmittingSelective, setIsSubmittingSelective] = useState(false);

  // Batch Import state
  const [batchText, setBatchText] = useState(() => initialDraft?.batchText ?? "");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isParsingBatch, setIsParsingBatch] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchParseResponse | null>(null);
  const [selectedBatchCodes, setSelectedBatchCodes] = useState<Set<string>>(new Set());
  const [skipInLibrary, setSkipInLibrary] = useState(() => initialDraft?.skipInLibrary ?? true);
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live Queue state
  const [queueItems, setQueueItems] = useState<QueueItem[]>([]);
  const [isQueueActionBusy, setIsQueueActionBusy] = useState(false);
  const fetchReqIdRef = useRef(0);
  const pendingDraftRestoreCodeRef = useRef<string | null>(initialDraft?.selectiveCode ?? null);
  const pendingDraftSelectedPathsRef = useRef<string[]>(initialDraft?.selectedPaths ?? []);
  const selectiveSubmittedRef = useRef(false);
  const batchSubmittedRef = useRef(false);
  const hasMountedDraftSyncRef = useRef(false);

  const persistCurrentDraft = useCallback(
    (overrides?: {
      selectiveCode?: string | null;
      selectedPaths?: string[];
      batchText?: string;
    }) => {
      const nextSelectiveCode =
        overrides && "selectiveCode" in overrides
          ? overrides.selectiveCode ?? null
          : selectiveSubmittedRef.current
            ? null
            : workMeta
              ? formatWorkCode(workMeta.rj_id)
              : pendingDraftRestoreCodeRef.current;

      const nextSelectedPaths =
        overrides && "selectedPaths" in overrides
          ? overrides.selectedPaths ?? []
          : selectiveSubmittedRef.current
            ? []
            : workMeta
              ? Array.from(selectedPaths)
              : pendingDraftRestoreCodeRef.current
                ? pendingDraftSelectedPathsRef.current
                : [];

      const nextBatchText =
        overrides && "batchText" in overrides
          ? overrides.batchText ?? ""
          : batchSubmittedRef.current
            ? ""
            : batchText;

      if (
        mode === "selective" &&
        !nextBatchText &&
        skipInLibrary &&
        !nextSelectiveCode &&
        nextSelectedPaths.length === 0
      ) {
        clearDownloadDraft();
        return;
      }

      saveDownloadDraft({
        mode,
        batchText: nextBatchText,
        skipInLibrary,
        selectiveCode: nextSelectiveCode,
        selectedPaths: nextSelectedPaths,
      });
    },
    [batchText, mode, selectedPaths, skipInLibrary, workMeta],
  );

  useEffect(() => {
    if (!hasMountedDraftSyncRef.current) {
      hasMountedDraftSyncRef.current = true;
      return;
    }
    persistCurrentDraft();
  }, [persistCurrentDraft]);

  useEffect(() => {
    const codeToRestore = pendingDraftRestoreCodeRef.current;
    if (!codeToRestore) return;

    const savedPaths = pendingDraftSelectedPathsRef.current;
    const reqId = ++fetchReqIdRef.current;
    let cancelled = false;

    setFetchingCode(codeToRestore);
    setFetchError(null);

    void (async () => {
      try {
        const [meta, rawTracks] = await Promise.all([
          api.getWorkMetadata(codeToRestore),
          api.getWorkTracks(codeToRestore),
        ]);
        if (cancelled || reqId !== fetchReqIdRef.current) return;

        const selectorTracks = toSelectorTracks(rawTracks);
        const allLeafPaths = collectLeafPaths(selectorTracks);
        const validSaved = savedPaths.filter((p) => allLeafPaths.has(p));
        const restoredPaths = validSaved.length > 0 ? new Set(validSaved) : allLeafPaths;

        pendingDraftRestoreCodeRef.current = null;
        pendingDraftSelectedPathsRef.current = [];
        selectiveSubmittedRef.current = false;
        setWorkMeta(meta);
        setTrackTree(selectorTracks);
        setSelectedPaths(restoredPaths);
      } catch (err) {
        if (cancelled || reqId !== fetchReqIdRef.current) return;
        pendingDraftRestoreCodeRef.current = null;
        pendingDraftSelectedPathsRef.current = [];
        const message = err instanceof Error ? err.message : `Failed to fetch ${codeToRestore}`;
        setFetchError(message);
        toast.error(message);
      } finally {
        if (!cancelled && reqId === fetchReqIdRef.current) {
          setFetchingCode(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshQueue = useCallback(async () => {
    try {
      const items = await api.getQueue();
      setQueueItems(items);
    } catch {
      // Ignore transient queue fetch errors
    }
  }, []);

  useEffect(() => {
    void refreshQueue();
    const unsubscribe = wsClient.subscribe((event) => {
      if (
        event.type === "queue_updated" ||
        event.type === "job_started" ||
        event.type === "job_completed" ||
        event.type === "job_failed" ||
        event.type === "queue_empty"
      ) {
        void refreshQueue();
      }
    });
    return unsubscribe;
  }, [refreshQueue]);

  // ── Single / Selective Handlers ───────────────────────────────────────────

  const updateSelectedPaths = useCallback((nextPaths: Set<string>) => {
    selectiveSubmittedRef.current = false;
    setSelectedPaths(nextPaths);
  }, []);

  const updateBatchText = useCallback((nextText: string) => {
    batchSubmittedRef.current = false;
    setBatchText(nextText);
  }, []);

  const handleFetchWork = async (code: string) => {
    const reqId = ++fetchReqIdRef.current;
    pendingDraftRestoreCodeRef.current = null;
    pendingDraftSelectedPathsRef.current = [];
    selectiveSubmittedRef.current = false;
    setFetchingCode(code);
    setFetchError(null);
    setWorkMeta(null);
    setTrackTree([]);
    setSelectedPaths(new Set());

    try {
      const [meta, rawTracks] = await Promise.all([
        api.getWorkMetadata(code),
        api.getWorkTracks(code),
      ]);
      if (reqId !== fetchReqIdRef.current) return;
      const selectorTracks = toSelectorTracks(rawTracks);
      setWorkMeta(meta);
      setTrackTree(selectorTracks);
      setSelectedPaths(collectLeafPaths(selectorTracks));
    } catch (err) {
      if (reqId !== fetchReqIdRef.current) return;
      const message = err instanceof Error ? err.message : `Failed to fetch ${code}`;
      setFetchError(message);
      toast.error(message);
    } finally {
      if (reqId === fetchReqIdRef.current) {
        setFetchingCode(null);
      }
    }
  };

  const handleQueueSelective = async (startImmediately: boolean) => {
    if (!workMeta || selectedPaths.size === 0) return;
    const code = workMeta.rj_id;
    const paths = Array.from(selectedPaths);

    setIsSubmittingSelective(true);
    try {
      await api.addToQueue([code], { [code]: paths });
      selectiveSubmittedRef.current = true;
      persistCurrentDraft({ selectiveCode: null, selectedPaths: [] });
      if (startImmediately) {
        await api.startQueue();
        toast.success(`Queued ${code} (${paths.length} files) and started download.`);
      } else {
        toast.success(`Added ${code} (${paths.length} files) to queue.`);
      }
      await refreshQueue();
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to queue ${code}`;
      toast.error(message);
    } finally {
      setIsSubmittingSelective(false);
    }
  };

  // ── Batch Import Handlers ─────────────────────────────────────────────────

  const runBatchParse = async (textToParse: string) => {
    if (!textToParse.trim()) {
      toast.error("Paste RJ/VJ codes, URLs, or load a .txt file first.");
      return;
    }

    setIsParsingBatch(true);
    try {
      const parsed = await api.parseBatch(textToParse);
      setBatchResult(parsed);
      const inLibSet = new Set(parsed.already_in_library);
      const initialSelected = parsed.codes.filter((c) => !(skipInLibrary && inLibSet.has(c)));
      setSelectedBatchCodes(new Set(initialSelected));

      if (parsed.codes.length === 0) {
        toast.info("No valid RJ or VJ codes found in input.");
      } else {
        toast.success(`Extracted ${parsed.codes.length} work code(s).`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to parse batch input.";
      toast.error(message);
    } finally {
      setIsParsingBatch(false);
    }
  };

  const handleBatchFile = async (file: File) => {
    try {
      const content = await file.text();
      updateBatchText(content);
      await runBatchParse(content);
    } catch {
      toast.error(`Unable to read ${file.name}.`);
    }
  };

  const handleToggleSkipInLibrary = (checked: boolean) => {
    setSkipInLibrary(checked);
    if (!batchResult) return;
    const inLibSet = new Set(batchResult.already_in_library);
    setSelectedBatchCodes((prev) => {
      const next = new Set(prev);
      for (const code of batchResult.codes) {
        if (inLibSet.has(code)) {
          if (checked) next.delete(code);
          else next.add(code);
        }
      }
      return next;
    });
  };

  const handleToggleBatchCode = (code: string) => {
    setSelectedBatchCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleQueueBatch = async (startImmediately: boolean) => {
    if (selectedBatchCodes.size === 0) return;
    const codes = Array.from(selectedBatchCodes);
    setIsSubmittingBatch(true);
    try {
      await api.addToQueue(codes);
      batchSubmittedRef.current = true;
      persistCurrentDraft({ batchText: "" });
      if (startImmediately) {
        await api.startQueue();
        toast.success(`Queued ${codes.length} work(s) and started download.`);
      } else {
        toast.success(`Added ${codes.length} work(s) to queue.`);
      }
      await refreshQueue();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to queue batch.";
      toast.error(message);
    } finally {
      setIsSubmittingBatch(false);
    }
  };

  // ── Queue Dock Actions ────────────────────────────────────────────────────

  const handleStartQueue = async () => {
    setIsQueueActionBusy(true);
    try {
      await api.startQueue();
      await refreshQueue();
      toast.success("Queue processing started.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start queue.");
    } finally {
      setIsQueueActionBusy(false);
    }
  };

  const handlePauseQueue = async () => {
    setIsQueueActionBusy(true);
    try {
      await api.pauseQueue();
      await refreshQueue();
      toast.info("Queue pause requested.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to pause queue.");
    } finally {
      setIsQueueActionBusy(false);
    }
  };

  const handleRemoveQueueItem = async (rjId: string) => {
    try {
      await api.removeFromQueue(rjId);
      await refreshQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to remove ${rjId}.`);
    }
  };

  const activeQueueItem = useMemo(
    () => queueItems.find((item) => item.status === "active"),
    [queueItems],
  );
  const pendingCount = useMemo(
    () => queueItems.filter((item) => item.status === "pending").length,
    [queueItems],
  );
  const alreadyInLibSet = useMemo(
    () => new Set(batchResult?.already_in_library ?? []),
    [batchResult],
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-4 px-8 py-5 border-b border-[var(--border)] bg-[var(--surface)]">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--text)]">
            {t("download.title")}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono tabular-nums">
            {queueItems.length === 0
              ? t("download.subtitle")
              : `${pendingCount} pending · ${activeQueueItem ? `Downloading ${activeQueueItem.rj_id}` : "Queue idle"}`}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1"
          role="tablist"
          aria-label="Download input mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "selective"}
            onClick={() => setMode("selective")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              mode === "selective"
                ? "bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)] border border-transparent"
            }`}
          >
            {t("download.modeSelective")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "batch"}
            onClick={() => setMode("batch")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              mode === "batch"
                ? "bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)] border border-transparent"
            }`}
          >
            {t("download.modeBatch")}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
        {/* Left: Primary Input & Selection Area */}
        <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
          {mode === "selective" ? (
            <div className="space-y-6 max-w-4xl">
              <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[var(--text)]">
                    {t("download.fetchTitle")}
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {t("download.supportsHint")}
                  </span>
                </div>
                <RjCodeInput onFetch={handleFetchWork} isLoading={fetchingCode !== null} />
              </section>

              {fetchingCode && (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-10 flex flex-col items-center justify-center gap-3 text-center">
                  <ArrowsClockwise
                    size={24}
                    className={`${shouldReduceMotion ? "" : "animate-spin "}text-[var(--accent)]`}
                  />
                  <p className="text-sm font-mono tabular-nums text-[var(--text-muted)]">
                    Fetching metadata and tracks for {fetchingCode}...
                  </p>
                </div>
              )}

              {fetchError && !fetchingCode && (
                <div className="rounded-lg border border-[var(--error)]/40 bg-[var(--surface)] p-5 flex items-start gap-3">
                  <WarningCircle size={18} className="text-[var(--error)] shrink-0 mt-0.5" />
                  <div className="text-xs text-[var(--text-muted)] space-y-1">
                    <p className="font-medium text-[var(--text)]">Could not load work</p>
                    <p>{fetchError}</p>
                  </div>
                </div>
              )}

              {workMeta && !fetchingCode && (
                <div className="space-y-5">
                  <WorkMetadataCard metadata={workMeta} />

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Selective Track Tree
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => updateSelectedPaths(collectLeafPaths(trackTree))}
                          className="cursor-pointer border-[var(--border)]"
                        >
                          {t("download.selectAll")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => updateSelectedPaths(collectLeafPaths(trackTree, "audio"))}
                          className="cursor-pointer border-[var(--border)]"
                        >
                          {t("download.audioOnly")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => updateSelectedPaths(new Set())}
                          className="cursor-pointer border-[var(--border)]"
                        >
                          {t("common.clear")}
                        </Button>
                      </div>
                    </div>

                    <div className="h-[340px]">
                      <TrackTreeSelector
                        tree={trackTree}
                        selectedPaths={selectedPaths}
                        onSelectionChange={updateSelectedPaths}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      disabled={isSubmittingSelective || selectedPaths.size === 0}
                      onClick={() => void handleQueueSelective(true)}
                      className="h-10 px-5 bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-semibold cursor-pointer"
                    >
                      <DownloadSimple size={16} className="mr-2" />
                      {isSubmittingSelective
                        ? "Queueing..."
                        : t("download.queueStart", { count: selectedPaths.size })}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmittingSelective || selectedPaths.size === 0}
                      onClick={() => void handleQueueSelective(false)}
                      className="h-10 px-4 border-[var(--border)] cursor-pointer"
                    >
                      <Plus size={15} className="mr-1.5" />
                      {t("download.addToQueue")}
                    </Button>
                  </div>
                </div>
              )}

              {!workMeta && !fetchingCode && !fetchError && (
                <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)]/50 p-10 text-center space-y-2">
                  <p className="text-sm font-medium text-[var(--text)]">
                    Enter an RJ/VJ code or paste an asmr.one work link above
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Preview cover art, inspect folder contents, and download only the files you want.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6 max-w-4xl">
              {/* Batch Dropzone + Textarea */}
              <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text)]">
                      Batch Import (.txt / Multi-line Paste)
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Drop a .txt list or paste lines containing RJ/VJ codes and asmr.one URLs.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,text/plain"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleBatchFile(file);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="cursor-pointer border-[var(--border)]"
                    >
                      <UploadSimple size={14} className="mr-1.5" />
                      Load .txt File
                    </Button>
                  </div>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleBatchFile(file);
                  }}
                  className={`rounded-lg border transition-colors ${
                    isDraggingFile
                      ? "border-[var(--accent)] bg-[var(--accent)]/5"
                      : "border-[var(--border)] bg-[var(--bg)]"
                  }`}
                >
                  <textarea
                    value={batchText}
                    onChange={(e) => updateBatchText(e.target.value)}
                    rows={6}
                    placeholder={
                      "Paste RJ/VJ codes, asmr.one URLs, or drop a .txt file here...\nRJ01234567\nhttps://asmr.one/work/VJ012345"
                    }
                    aria-label="Batch import text"
                    className="w-full resize-y bg-transparent px-3.5 py-3 text-sm font-mono tabular-nums text-[var(--text)] placeholder:text-[var(--text-muted)] outline-none rounded-lg focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <Button
                    type="button"
                    disabled={isParsingBatch || !batchText.trim()}
                    onClick={() => void runBatchParse(batchText)}
                    className="bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-medium cursor-pointer"
                  >
                    <FileText size={15} className="mr-1.5" />
                    {isParsingBatch ? "Parsing..." : "Parse Codes"}
                  </Button>

                  {batchText && (
                    <button
                      type="button"
                      onClick={() => {
                        updateBatchText("");
                        setBatchResult(null);
                        setSelectedBatchCodes(new Set());
                      }}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      Clear Input
                    </button>
                  )}
                </div>
              </section>

              {/* Parsed Codes Preview */}
              {batchResult && (
                <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-semibold text-[var(--text)]">
                        Extracted Work Codes
                      </h3>
                      <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                        {batchResult.codes.length} detected ·{" "}
                        {batchResult.already_in_library.length} already in library ·{" "}
                        {selectedBatchCodes.size} selected
                      </p>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer select-none">
                      <Checkbox
                        checked={skipInLibrary}
                        onCheckedChange={(checked) => handleToggleSkipInLibrary(checked === true)}
                      />
                      <span>Skip already in library</span>
                    </label>
                  </div>

                  {batchResult.codes.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      No RJ or VJ codes matched in the provided text.
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setSelectedBatchCodes(new Set(batchResult.codes))}
                          className="cursor-pointer border-[var(--border)]"
                        >
                          Select All
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setSelectedBatchCodes(new Set())}
                          className="cursor-pointer border-[var(--border)]"
                        >
                          Select None
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                        {batchResult.codes.map((code) => {
                          const inLibrary = alreadyInLibSet.has(code);
                          const isChecked = selectedBatchCodes.has(code);
                          return (
                            <label
                              key={code}
                              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                                isChecked
                                  ? "border-[var(--accent)]/60 bg-[var(--bg)]"
                                  : "border-[var(--border)] bg-[var(--bg)]/40 opacity-75"
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <Checkbox
                                  checked={isChecked}
                                  onCheckedChange={() => handleToggleBatchCode(code)}
                                />
                                <span className="font-mono tabular-nums font-semibold text-[var(--text)]">
                                  {code}
                                </span>
                              </span>
                              {inLibrary && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 text-[10px] font-mono text-[var(--accent-cool)] shrink-0">
                                  <CheckCircle size={11} />
                                  In Lib
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border)]">
                        <Button
                          type="button"
                          disabled={isSubmittingBatch || selectedBatchCodes.size === 0}
                          onClick={() => void handleQueueBatch(true)}
                          className="h-10 px-5 bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-semibold cursor-pointer"
                        >
                          <DownloadSimple size={16} className="mr-2" />
                          {isSubmittingBatch
                            ? "Queueing..."
                            : `Queue & Start (${selectedBatchCodes.size})`}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={isSubmittingBatch || selectedBatchCodes.size === 0}
                          onClick={() => void handleQueueBatch(false)}
                          className="h-10 px-4 border-[var(--border)] cursor-pointer"
                        >
                          <Plus size={15} className="mr-1.5" />
                          Queue Selected Only
                        </Button>
                      </div>
                    </>
                  )}
                </section>
              )}
            </div>
          )}
        </div>

        {/* Right: Active Queue & Live Transfer Dock */}
        <aside className="w-full lg:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border)] bg-[var(--surface)]/50 flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListDashes size={16} className="text-[var(--accent)]" />
              <h2 className="text-sm font-semibold text-[var(--text)]">Queue & Transfers</h2>
            </div>
            <Link
              href="/queue"
              className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline cursor-pointer"
            >
              Manage
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="px-5 py-3 border-b border-[var(--border)] flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={isQueueActionBusy || (pendingCount === 0 && !activeQueueItem)}
              onClick={() => void handleStartQueue()}
              className="flex-1 bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-medium cursor-pointer"
            >
              <Play size={13} weight="fill" className="mr-1.5" />
              Start Queue
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isQueueActionBusy || !activeQueueItem}
              onClick={() => void handlePauseQueue()}
              className="border-[var(--border)] cursor-pointer"
            >
              <Pause size={13} className="mr-1" />
              Pause
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <LiveProgressPanel rjId={activeQueueItem?.rj_id} />

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)]">
                <span>Queued Works ({queueItems.length})</span>
              </div>

              {queueItems.length === 0 ? (
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 text-center text-xs text-[var(--text-muted)]">
                  Queue is empty.
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {queueItems.map((item) => (
                    <li
                      key={item.rj_id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--surface)] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums font-semibold text-[var(--text)]">
                          {item.rj_id}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase ${
                            item.status === "active"
                              ? "border-[var(--accent)]/50 text-[var(--accent)] bg-[var(--accent)]/10"
                              : item.status === "error" || item.status === "failed"
                                ? "border-[var(--error)]/50 text-[var(--error)] bg-[var(--error)]/10"
                                : item.status === "completed"
                                  ? "border-[var(--success)]/50 text-[var(--success)] bg-[var(--success)]/10"
                                  : "border-[var(--border)] text-[var(--text-muted)] bg-[var(--bg)]"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      {item.status !== "active" && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveQueueItem(item.rj_id)}
                          aria-label={`Remove ${item.rj_id} from queue`}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer transition-colors"
                        >
                          <Trash size={13} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

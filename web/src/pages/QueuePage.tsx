import { useCallback, useEffect, useMemo, useState } from "react";
import { Pause, Play, Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";
import { LiveProgressPanel } from "@/components/download/LiveProgressPanel";
import { extractWorkCode } from "@/components/download/RjCodeInput";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { QueueTable } from "@/components/queue/QueueTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/contexts/LocaleContext";
import { api, type QueueItem } from "@/lib/api";
import { formatWorkCode } from "@/lib/format";
import { wsClient } from "@/lib/ws";

export function QueuePage() {
  const { t } = useI18n();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [newRjCode, setNewRjCode] = useState("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isPausing, setIsPausing] = useState(false);

  const fetchQueue = useCallback(async () => {
    try {
      const data = await api.getQueue();
      setItems(data);
    } catch {
      // Ignore transient queue fetch errors
    }
  }, []);

  useEffect(() => {
    void fetchQueue();
    const unsubscribe = wsClient.subscribe((event) => {
      if (
        event.type === "queue_updated" ||
        event.type === "job_started" ||
        event.type === "job_completed" ||
        event.type === "job_failed" ||
        event.type === "queue_empty"
      ) {
        void fetchQueue();
      }
    });
    const interval = setInterval(() => {
      void fetchQueue();
    }, 5000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [fetchQueue]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawTokens = newRjCode
      .split(/[\s,]+/)
      .map((t) => extractWorkCode(t) ?? formatWorkCode(t))
      .filter(Boolean);
    if (rawTokens.length === 0) return;

    try {
      setIsAdding(true);
      const res = await api.addToQueue(rawTokens);
      setNewRjCode("");
      toast.success(`Added ${res.added} work(s) to queue.`);
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add to queue.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleStart = async () => {
    try {
      setIsStarting(true);
      const res = await api.startQueue();
      if (res.status === "already_running") {
        toast.info("Queue processor is already running.");
      } else {
        toast.success("Queue processing started.");
      }
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start queue.");
    } finally {
      setIsStarting(false);
    }
  };

  const handlePause = async () => {
    try {
      setIsPausing(true);
      await api.pauseQueue();
      toast.info("Queue paused. Active file transfer will finish before stopping.");
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to pause queue.");
    } finally {
      setIsPausing(false);
    }
  };

  const handleClear = async () => {
    try {
      await api.clearQueue();
      toast.success("Queue cleared.");
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to clear queue.");
    }
  };

  const handleUpdatePriority = async (rjId: string, priority: number) => {
    try {
      await api.updateQueuePriority(rjId, priority);
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update priority.");
    }
  };

  const handleRetry = async (rjId: string) => {
    try {
      await api.retryQueueItem(rjId);
      toast.success(`Re-queued ${formatWorkCode(rjId)} for download.`);
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to retry queue item.");
    }
  };

  const handleRemove = async (rjId: string) => {
    try {
      await api.removeFromQueue(rjId);
      toast.success(`Removed ${formatWorkCode(rjId)} from queue.`);
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove item.");
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let active = 0;
    let completed = 0;
    let failed = 0;
    for (const item of items) {
      if (item.status === "pending") pending += 1;
      else if (item.status === "active") active += 1;
      else if (item.status === "completed") completed += 1;
      else if (item.status === "error" || item.status === "failed") failed += 1;
    }
    return { total: items.length, pending, active, completed, failed };
  }, [items]);

  const hasPending = counts.pending > 0;
  const hasActive = counts.active > 0;

  return (
    <div className="flex flex-col h-full p-6 md:p-8 overflow-y-auto">
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]">
            {t("queue.title")}
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
            <span>{t("queue.total")}: {counts.total}</span>
            <span>{t("queue.pending")}: {counts.pending}</span>
            <span className={counts.active > 0 ? "text-[var(--accent)]" : ""}>
              {t("queue.active")}: {counts.active}
            </span>
            <span className={counts.completed > 0 ? "text-[var(--success)]" : ""}>
              {t("queue.completed")}: {counts.completed}
            </span>
            {counts.failed > 0 && (
              <span className="text-[var(--error)]">{t("queue.failed")}: {counts.failed}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleAdd} className="flex gap-2 w-full sm:w-auto">
            <Input
              aria-label={t("queue.inputPlaceholder")}
              value={newRjCode}
              onChange={(e) => setNewRjCode(e.target.value)}
              placeholder={t("queue.inputPlaceholder")}
              className="flex-1 sm:flex-none sm:w-80 bg-surface border-hairline text-[var(--text)] text-xs font-mono"
              disabled={isAdding}
            />
            <Button
              type="submit"
              variant="outline"
              className="cursor-pointer"
              disabled={isAdding || !newRjCode.trim()}
            >
              <Plus size={16} />
              {t("queue.add")}
            </Button>
          </form>

          <Button
            type="button"
            onClick={handleStart}
            disabled={(!hasPending && !hasActive) || isStarting}
            className="cursor-pointer"
          >
            <Play size={15} weight="fill" />
            {t("queue.start")}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handlePause}
            disabled={(!hasActive && !hasPending) || isPausing}
            className="cursor-pointer"
          >
            <Pause size={15} weight="fill" />
            {t("queue.pause")}
          </Button>

          <Button
            type="button"
            variant="outline"
            className="text-[var(--error)] border-[var(--error)]/30 hover:bg-[var(--error)]/10 cursor-pointer"
            onClick={() => setIsConfirmOpen(true)}
            disabled={items.length === 0}
          >
            <Trash size={15} />
            {t("queue.clear")}
          </Button>
        </div>
      </div>

      {(hasActive || counts.completed > 0 || counts.failed > 0) && (
        <div className="mb-6">
          <LiveProgressPanel />
        </div>
      )}

      <div className="flex-1">
        <QueueTable
          items={items}
          onUpdatePriority={handleUpdatePriority}
          onRetry={handleRetry}
          onRemove={handleRemove}
        />
      </div>

      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title="Clear Queue"
        description="Are you sure you want to remove all items from the queue? This action cannot be undone."
        onConfirm={handleClear}
        confirmText="Clear"
        destructive={true}
      />
    </div>
  );
}

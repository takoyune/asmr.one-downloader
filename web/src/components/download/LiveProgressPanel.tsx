import { useMemo } from "react";
import { formatBytes } from "@/lib/format";
import { useProgressEvents, type ProgressEvent } from "@/lib/ws";

interface LiveProgressPanelProps {
  currentRjId?: string;
  rjId?: string;
}

export function LiveProgressPanel({ currentRjId, rjId }: LiveProgressPanelProps) {
  const targetId = currentRjId ?? rjId;
  const events = useProgressEvents();

  const progressMap = useMemo(() => {
    const map = new Map<string, ProgressEvent>();
    events.forEach((e) => {
      if ((e.type === "file_progress" || e.type === "work_progress") && e.file_id) {
        const key = `${e.type}::${e.rj_id ?? ""}::${e.file_id}`;
        map.set(key, e);
      } else if (e.type === "file_completed" && e.file_id) {
        const key = `file_progress::${e.rj_id ?? ""}::${e.file_id}`;
        map.delete(key);
      } else if (e.type === "job_completed" || e.type === "job_failed") {
        if (e.rj_id) {
          for (const [key, val] of map.entries()) {
            if (val.rj_id === e.rj_id) {
              map.delete(key);
            }
          }
        }
      } else if (e.type === "queue_empty") {
        map.clear();
      }
    });
    return map;
  }, [events]);

  const activeTransfers = Array.from(progressMap.values()).filter((p) => {
    if (targetId && p.rj_id !== targetId) return false;
    return p.bytes !== undefined && p.total !== undefined && p.bytes < p.total;
  });

  if (activeTransfers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 border border-border bg-surface rounded-md text-muted">
        <p className="text-sm font-mono">No active downloads</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 border border-border bg-surface rounded-md p-4">
      <div className="text-sm font-medium text-text mb-2">Live Progress</div>
      <div className="flex flex-col gap-3">
        {activeTransfers.map((t) => {
          const percent = t.total ? Math.min(100, (t.bytes! / t.total) * 100) : 0;
          const isAggregate = t.type === "work_progress";
          return (
            <div
              key={`${t.type}::${t.rj_id ?? ""}::${t.file_id}`}
              className="flex flex-col gap-1 font-mono text-xs"
            >
              <div className="flex justify-between text-muted-foreground truncate">
                <span className={`truncate pr-4 ${isAggregate ? "font-semibold text-[var(--accent)]" : ""}`}>
                  {t.file_id}
                </span>
                <span className="shrink-0">{percent.toFixed(1)}%</span>
              </div>
              <div className="w-full h-2 bg-bg rounded-full overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${
                    isAggregate ? "bg-[var(--accent-cool)]" : "bg-accent"
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-muted opacity-80">
                <span>
                  {formatBytes(t.bytes || 0)} / {formatBytes(t.total || 0)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

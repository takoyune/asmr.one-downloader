import { ArrowClockwise, ArrowDown, ArrowUp, Trash } from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useI18n } from "@/contexts/LocaleContext";
import type { QueueItem } from "@/lib/api";
import { formatWorkCode } from "@/lib/format";

export type { QueueItem };

interface QueueTableProps {
  items: QueueItem[];
  onUpdatePriority: (rjId: string, newPriority: number) => void;
  onRetry: (rjId: string) => void;
  onRemove: (rjId: string) => void;
}

function formatAddedTime(iso: string): string {
  if (!iso) return "--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function QueueTable({ items, onUpdatePriority, onRetry, onRemove }: QueueTableProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { t } = useI18n();

  if (items.length === 0) {
    return (
      <div className="text-center p-10 text-sm text-[var(--text-muted)] border border-dashed border-hairline rounded-lg bg-surface">
        {t("queue.empty")}
      </div>
    );
  }

  return (
    <div className="border border-hairline rounded-lg overflow-hidden bg-surface">
      <Table>
        <TableHeader className="bg-[var(--bg)]">
          <TableRow className="border-b border-[var(--border)]">
            <TableHead className="text-[var(--text)] font-medium w-[130px]">{t("queue.colWorkCode")}</TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[150px]">{t("queue.colStatus")}</TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[170px]">{t("queue.colAdded")}</TableHead>
            <TableHead className="text-[var(--text)] font-medium w-[140px]">{t("queue.colPriority")}</TableHead>
            <TableHead className="text-[var(--text)] font-medium text-right">{t("queue.colActions")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const workCode = formatWorkCode(item.rj_id);
            const isFailed = item.status === "error" || item.status === "failed";
            const isActive = item.status === "active";
            const isCompleted = item.status === "completed";

            const dotClass = isActive
              ? `bg-[var(--accent)] ${shouldReduceMotion ? "" : "animate-pulse"}`
              : isCompleted
                ? "bg-[var(--success)]"
                : isFailed
                  ? "bg-[var(--error)]"
                  : "bg-[var(--text-muted)]";

            const labelClass = isFailed
              ? "text-[var(--error)]"
              : isActive
                ? "text-[var(--accent)]"
                : isCompleted
                  ? "text-[var(--success)]"
                  : "text-[var(--text-muted)]";

            return (
              <TableRow
                key={item.rj_id}
                className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg)]/50 transition-colors"
              >
                <TableCell className="font-mono text-sm text-[var(--text)] tabular-nums">
                  {workCode}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className={`inline-block w-2 h-2 rounded-full ${dotClass}`} />
                    <span className={`capitalize text-xs font-mono ${labelClass}`}>
                      {item.status}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-[var(--text-muted)] text-xs font-mono tabular-nums">
                  {formatAddedTime(item.added_at)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm tabular-nums w-6 text-center text-[var(--text)]">
                      {item.priority}
                    </span>
                    <div className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => onUpdatePriority(item.rj_id, item.priority + 1)}
                        aria-label={`Increase priority for ${workCode}`}
                        className="text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors p-0.5 cursor-pointer"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePriority(item.rj_id, item.priority - 1)}
                        aria-label={`Decrease priority for ${workCode}`}
                        className="text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors p-0.5 cursor-pointer"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    {isFailed && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Retry ${workCode}`}
                        title={`Retry ${workCode}`}
                        className="h-8 w-8 text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
                        onClick={() => onRetry(item.rj_id)}
                      >
                        <ArrowClockwise size={16} />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${workCode} from queue`}
                      className="h-8 w-8 text-[var(--text-muted)] hover:text-[var(--error)] hover:bg-[var(--error)]/10 cursor-pointer"
                      onClick={() => onRemove(item.rj_id)}
                    >
                      <Trash size={16} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

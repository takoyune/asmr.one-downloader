import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowsClockwise,
  Books,
  Database,
  HardDrive,
  ListDashes,
  Star,
  Tag,
  UsersThree,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/LocaleContext";
import { api, type StatsData } from "@/lib/api";
import { formatBytes } from "@/lib/format";

function HorizontalBar({
  ratio,
  tone = "accent",
}: {
  ratio: number;
  tone?: "accent" | "cool";
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const fill = tone === "cool" ? "var(--accent-cool)" : "var(--accent)";
  return (
    <svg
      viewBox="0 0 100 6"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="w-full h-1.5 rounded-full bg-[var(--bg)] border border-hairline overflow-hidden"
    >
      <rect x="0" y="0" width={clamped * 100} height="6" rx="2" fill={fill} />
    </svg>
  );
}

export function StatsPage() {
  const { t } = useI18n();
  const [stats, setStats] = useState<StatsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const reqIdRef = useRef(0);

  const loadStats = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setIsLoading(true);
    try {
      const data = await api.getStats();
      if (reqId === reqIdRef.current) {
        setStats(data);
      }
    } catch {
      if (reqId === reqIdRef.current) {
        setStats(null);
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadStats();
    return () => {
      reqIdRef.current += 1;
    };
  }, [loadStats]);

  const maxCircleCount = useMemo(() => {
    if (!stats?.top_circles?.length) return 1;
    return Math.max(1, ...stats.top_circles.map((c) => c.count));
  }, [stats]);

  const maxTagCount = useMemo(() => {
    if (!stats?.top_tags?.length) return 1;
    return Math.max(1, ...stats.top_tags.map((t) => t.count));
  }, [stats]);

  const favoritesRatio = useMemo(() => {
    if (!stats || stats.total_works <= 0) return 0;
    return stats.favorites_count / stats.total_works;
  }, [stats]);

  return (
    <div className="flex flex-col h-full p-6 md:p-8 overflow-y-auto">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]">
          {t("stats.title")}
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          {t("stats.subtitle")}
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm font-mono text-[var(--text-muted)]">{t("stats.loading")}</div>
      ) : stats ? (
        <div className="space-y-6 max-w-6xl pb-12">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-surface border border-hairline rounded-lg p-5 flex items-center gap-3.5">
              <div className="p-2.5 rounded-md border border-hairline bg-[var(--bg)] text-[var(--accent)]">
                <Books size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)]">{t("stats.totalWorks")}</p>
                <p className="text-xl font-semibold text-[var(--text)] font-mono tabular-nums mt-0.5">
                  {stats.total_works}
                </p>
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg p-5 flex items-center gap-3.5">
              <div className="p-2.5 rounded-md border border-hairline bg-[var(--bg)] text-[var(--accent-cool)]">
                <Database size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)]">{t("stats.librarySize")}</p>
                <p className="text-xl font-semibold text-[var(--text)] font-mono tabular-nums mt-0.5">
                  {formatBytes(stats.total_size)}
                </p>
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg p-5 flex items-center gap-3.5">
              <div className="p-2.5 rounded-md border border-hairline bg-[var(--bg)] text-[var(--accent)]">
                <Star size={20} weight="fill" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)]">Favorites</p>
                <p className="text-xl font-semibold text-[var(--text)] font-mono tabular-nums mt-0.5">
                  {stats.favorites_count}
                  <span className="text-xs font-normal text-[var(--text-muted)] ml-1.5">
                    ({Math.round(favoritesRatio * 100)}%)
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg p-5 flex items-center gap-3.5">
              <div className="p-2.5 rounded-md border border-hairline bg-[var(--bg)] text-[var(--accent-cool)]">
                <ListDashes size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)]">Queue Length</p>
                <p className="text-xl font-semibold text-[var(--text)] font-mono tabular-nums mt-0.5">
                  {stats.queue_length}
                </p>
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg p-5 flex items-center gap-3.5">
              <div className="p-2.5 rounded-md border border-hairline bg-[var(--bg)] text-[var(--accent)]">
                <HardDrive size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)]">Avg Work Size</p>
                <p className="text-xl font-semibold text-[var(--text)] font-mono tabular-nums mt-0.5">
                  {formatBytes(stats.avg_size)}
                </p>
              </div>
            </div>
          </div>

          {/* Favorites Share Bar */}
          <div className="bg-surface border border-hairline rounded-lg p-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text)]">Favorites Coverage</span>
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                {stats.favorites_count} / {stats.total_works} works favorited
              </span>
            </div>
            <HorizontalBar ratio={favoritesRatio} tone="accent" />
          </div>

          {/* Top Circles & Top Tags */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Circles */}
            <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UsersThree size={18} className="text-[var(--accent)]" />
                  <h2 className="text-base font-semibold text-[var(--text)]">Top Circles</h2>
                </div>
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {stats.top_circles.length} shown
                </span>
              </div>

              {stats.top_circles.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)] border border-dashed border-hairline rounded-lg">
                  No circle data recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {stats.top_circles.map((circle, idx) => (
                    <div key={circle.name} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-[var(--text-muted)] w-5">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="font-medium text-[var(--text)] truncate">
                            {circle.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                          <span className="text-[var(--text-muted)]">
                            {formatBytes(circle.total_size)}
                          </span>
                          <span className="text-[var(--accent)] font-semibold">
                            {circle.count}
                          </span>
                        </div>
                      </div>
                      <HorizontalBar ratio={circle.count / maxCircleCount} tone="accent" />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Top Tags */}
            <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Tag size={18} className="text-[var(--accent-cool)]" />
                  <h2 className="text-base font-semibold text-[var(--text)]">Top Tags</h2>
                </div>
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {stats.top_tags.length} shown
                </span>
              </div>

              {stats.top_tags.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)] border border-dashed border-hairline rounded-lg">
                  No tags recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {stats.top_tags.map((tag, idx) => (
                    <div key={tag.name} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-[var(--text-muted)] w-5">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="font-medium text-[var(--text)] truncate">
                            {tag.name}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[var(--accent-cool)] font-semibold shrink-0">
                          {tag.count}
                        </span>
                      </div>
                      <HorizontalBar ratio={tag.count / maxTagCount} tone="cool" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="max-w-md rounded-lg border border-[var(--error)]/40 bg-surface p-5 space-y-3">
          <div className="text-sm text-[var(--error)]">Failed to load statistics.</div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadStats()}
            className="cursor-pointer"
          >
            <ArrowsClockwise size={14} className="mr-1.5" />
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}

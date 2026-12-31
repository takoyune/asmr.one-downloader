import { useEffect, useState, type FormEvent } from "react";
import { CaretDoubleLeft, CaretDoubleRight, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/LocaleContext";

interface PaginationFooterProps {
  page: number;
  totalPages: number;
  totalCount: number;
  isLoading: boolean;
  onPageChange: (nextPage: number) => void;
  stepSize?: number;
}

export function PaginationFooter({
  page,
  totalPages,
  totalCount,
  isLoading,
  onPageChange,
  stepSize = 5,
}: PaginationFooterProps) {
  const { t } = useI18n();
  const safeTotalPages = Math.max(1, totalPages);
  const [draft, setDraft] = useState(String(page));

  useEffect(() => {
    setDraft(String(page));
  }, [page]);

  const goTo = (target: number) => {
    const clamped = Math.min(safeTotalPages, Math.max(1, Math.trunc(target)));
    if (clamped !== page) {
      onPageChange(clamped);
    } else {
      setDraft(String(page));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(draft.trim(), 10);
    if (!Number.isFinite(parsed)) {
      setDraft(String(page));
      return;
    }
    goTo(parsed);
  };

  const showSkipControls = safeTotalPages > 2;

  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 md:px-8 py-3 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center gap-1.5">
        {showSkipControls && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || page <= 1}
            onClick={() => goTo(1)}
            aria-label="First page"
            title="First page"
            className="cursor-pointer border-[var(--border)] px-2"
          >
            <CaretDoubleLeft size={14} />
          </Button>
        )}
        {showSkipControls && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || page <= 1}
            onClick={() => goTo(page - stepSize)}
            aria-label={`Back ${stepSize} pages`}
            title={`Back ${stepSize} pages`}
            className="cursor-pointer border-[var(--border)] px-2 font-mono tabular-nums text-xs"
          >
            -{stepSize}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page <= 1}
          onClick={() => goTo(page - 1)}
          className="cursor-pointer border-[var(--border)]"
        >
          <CaretLeft size={14} className="mr-1" />
          {t("common.prev")}
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
        <label htmlFor="pagination-page-input" className="hidden sm:inline">
          Page
        </label>
        <input
          id="pagination-page-input"
          type="number"
          min={1}
          max={safeTotalPages}
          inputMode="numeric"
          value={draft}
          disabled={isLoading}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const parsed = Number.parseInt(draft.trim(), 10);
            if (!Number.isFinite(parsed) || parsed < 1 || parsed > safeTotalPages) {
              setDraft(String(page));
            }
          }}
          aria-label="Jump to page number"
          className="w-16 h-8 px-2 text-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <span>/ {safeTotalPages}</span>
        {safeTotalPages > 1 && (
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isLoading}
            className="h-8 px-2.5 cursor-pointer border-[var(--border)] text-xs"
          >
            Go
          </Button>
        )}
        <span className="hidden md:inline ml-1">({totalCount.toLocaleString()} total)</span>
      </form>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page >= safeTotalPages}
          onClick={() => goTo(page + 1)}
          className="cursor-pointer border-[var(--border)]"
        >
          {t("common.next")}
          <CaretRight size={14} className="ml-1" />
        </Button>
        {showSkipControls && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || page >= safeTotalPages}
            onClick={() => goTo(page + stepSize)}
            aria-label={`Forward ${stepSize} pages`}
            title={`Forward ${stepSize} pages`}
            className="cursor-pointer border-[var(--border)] px-2 font-mono tabular-nums text-xs"
          >
            +{stepSize}
          </Button>
        )}
        {showSkipControls && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || page >= safeTotalPages}
            onClick={() => goTo(safeTotalPages)}
            aria-label="Last page"
            title="Last page"
            className="cursor-pointer border-[var(--border)] px-2"
          >
            <CaretDoubleRight size={14} />
          </Button>
        )}
      </div>
    </div>
  );
}

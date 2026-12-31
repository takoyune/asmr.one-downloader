import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowSquareOut,
  CaretDown,
  CaretUp,
  CircleNotch,
  DownloadSimple,
  MagnifyingGlassPlus,
  Star,
  Storefront,
} from "@phosphor-icons/react";
import { useI18n } from "@/contexts/LocaleContext";
import { api, ApiError, type DLsiteWorkInfo } from "@/lib/api";
import { CoverPreviewModal } from "@/components/media/CoverPreviewModal";

interface DLsiteInfoPanelProps {
  workCode: string;
  compact?: boolean;
  onPreviewImage?: (imageUrl: string, label: string) => void;
}

function buildFallbackStoreUrl(workCode: string, locale: string): string {
  const upper = workCode.trim().toUpperCase();
  const site = upper.startsWith("VJ") ? "pro" : upper.startsWith("BJ") ? "books" : "maniax";
  const dlLocale =
    locale === "en"
      ? "en_US"
      : locale === "zh-CN"
        ? "zh_CN"
        : locale === "zh-TW"
          ? "zh_TW"
          : "ja_JP";
  return `https://www.dlsite.com/${site}/work/=/product_id/${upper}.html/?locale=${dlLocale}`;
}

export function DLsiteInfoPanel({
  workCode,
  compact = false,
  onPreviewImage,
}: DLsiteInfoPanelProps) {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<DLsiteWorkInfo | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [descExpanded, setDescExpanded] = useState(false);
  const [internalPreview, setInternalPreview] = useState<{ url: string; label: string } | null>(
    null,
  );
  const reqIdRef = useRef(0);

  const requestKey = `${workCode}:${locale}`;

  const fetchInfo = useCallback(
    async (refresh = false) => {
      if (!workCode) return;
      const reqId = ++reqIdRef.current;
      setLoading(true);
      setError(null);
      try {
        const res = await api.getWorkDLsiteInfo(workCode, locale, refresh);
        if (reqId !== reqIdRef.current) return;
        setInfo(res);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : t("dlsite.notFound");
        setError(msg || t("dlsite.notFound"));
      } finally {
        if (reqId === reqIdRef.current) {
          // Mark settled even on 404/geo-block so useEffect does not retry in a tight loop.
          setLoadedKey(requestKey);
          setLoading(false);
        }
      }
    },
    [workCode, locale, requestKey, t],
  );

  useEffect(() => {
    reqIdRef.current += 1;
    setLoading(false);
    setInfo(null);
    setLoadedKey("");
    setError(null);
    setDescExpanded(false);
    setInternalPreview(null);
  }, [workCode]);

  useEffect(() => {
    if (open && loadedKey !== requestKey && !loading) {
      void fetchInfo(false);
    }
  }, [open, loadedKey, requestKey, loading, fetchInfo]);

  const storeUrl = info?.store_url || buildFallbackStoreUrl(workCode, locale);
  const descriptionText = (info?.description || info?.intro || "").trim();
  const hasLongDescription = descriptionText.length > (compact ? 180 : 280);

  const openSampleImage = (imgUrl: string, index: number) => {
    const label = `${workCode} DLsite #${index + 1}`;
    if (onPreviewImage) {
      onPreviewImage(imgUrl, label);
    } else {
      setInternalPreview({ url: imgUrl, label });
    }
  };

  return (
    <div className="rounded-lg border border-hairline bg-[var(--bg)]/60 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex items-center gap-2 text-xs font-medium text-[var(--text)] hover:text-[var(--accent)] transition-colors cursor-pointer"
        >
          <Storefront size={14} className="text-[var(--accent)] shrink-0" />
          <span>{t("dlsite.storeLabel")}</span>
          {info ? (
            <span className="px-1.5 py-0.5 rounded border border-hairline bg-[var(--surface)] font-mono text-[10px] text-[var(--text-muted)]">
              {info.cached ? t("dlsite.cached") : t("dlsite.live")}
            </span>
          ) : null}
          {open ? (
            <CaretUp size={12} className="text-[var(--text-muted)]" />
          ) : (
            <CaretDown size={12} className="text-[var(--text-muted)]" />
          )}
        </button>

        <div className="flex items-center gap-2">
          {open && info ? (
            <button
              type="button"
              onClick={() => void fetchInfo(true)}
              disabled={loading}
              title={t("dlsite.refresh")}
              aria-label={t("dlsite.refresh")}
              className="p-1 rounded border border-hairline bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ArrowClockwise size={12} className={loading ? "animate-spin" : ""} />
            </button>
          ) : null}

          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-hairline bg-[var(--surface)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
          >
            <span>{t("dlsite.openStore")}</span>
            <ArrowSquareOut size={11} />
          </a>
        </div>
      </div>

      {open ? (
        <div className="px-3 pb-3 pt-2 border-t border-[var(--border)] space-y-2.5 text-xs">
          {loading && !info ? (
            <div className="flex items-center gap-2 py-2 text-[var(--text-muted)]">
              <CircleNotch size={14} className="animate-spin text-[var(--accent)]" />
              <span>{t("dlsite.loading")}</span>
            </div>
          ) : error && !info ? (
            <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-[var(--text-muted)]">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void fetchInfo(true)}
                className="px-2 py-1 rounded border border-hairline bg-[var(--surface)] text-[11px] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
              >
                {t("dlsite.retry")}
              </button>
            </div>
          ) : info ? (
            <>
              <div className="space-y-1">
                <div className="font-medium text-[var(--text)] leading-snug">{info.title}</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  {info.age_category ? (
                    <span className="px-1.5 py-0.5 rounded border border-hairline bg-[var(--surface)] text-[10px]">
                      {info.age_category}
                    </span>
                  ) : null}
                  {info.work_type ? <span>{info.work_type}</span> : null}
                  {info.series ? (
                    <span className="font-sans text-[var(--accent-cool)]">
                      {t("dlsite.series")}: {info.series}
                    </span>
                  ) : null}
                  {info.release_date ? <span>{info.release_date}</span> : null}
                  {info.file_size ? <span>{info.file_size}</span> : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                <span className="font-semibold text-[var(--accent)]">
                  {info.price === 0 ? "Free" : `¥${info.price.toLocaleString()}`}
                </span>
                {info.discount_rate > 0 && info.official_price > info.price ? (
                  <>
                    <span className="line-through text-[var(--text-muted)]">
                      ¥{info.official_price.toLocaleString()}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--success)]/15 text-[var(--success)] text-[10px] font-semibold">
                      -{info.discount_rate}%
                    </span>
                  </>
                ) : null}
                {info.rating > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[var(--text)]">
                    <Star size={12} weight="fill" className="text-[var(--accent)]" />
                    <span>
                      {info.rating.toFixed(2)}
                      {info.rate_count > 0 ? ` (${info.rate_count})` : ""}
                    </span>
                  </span>
                ) : null}
                {info.dl_count > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <DownloadSimple size={12} />
                    <span>{info.dl_count.toLocaleString()}</span>
                  </span>
                ) : null}
              </div>

              {info.genres.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {info.genres.slice(0, compact ? 8 : 14).map((genre) => (
                    <span
                      key={genre}
                      className="px-1.5 py-0.5 rounded border border-hairline bg-[var(--surface)] text-[11px] text-[var(--text-muted)]"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              ) : null}

              {descriptionText ? (
                <div className="space-y-1">
                  <p
                    className={`text-[12px] leading-relaxed text-[var(--text-muted)] whitespace-pre-line ${
                      !descExpanded && hasLongDescription
                        ? compact
                          ? "line-clamp-3"
                          : "line-clamp-4"
                        : ""
                    }`}
                  >
                    {descriptionText}
                  </p>
                  {hasLongDescription ? (
                    <button
                      type="button"
                      onClick={() => setDescExpanded((prev) => !prev)}
                      className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      {descExpanded ? t("dlsite.showLess") : t("dlsite.showMore")}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {info.sample_images.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    {t("dlsite.samples")} ({info.sample_images.length})
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {info.sample_images.slice(0, 10).map((imgUrl, idx) => (
                      <button
                        key={imgUrl}
                        type="button"
                        onClick={() => openSampleImage(imgUrl, idx)}
                        aria-label={`${workCode} sample image ${idx + 1}`}
                        className="group relative h-16 w-24 shrink-0 rounded border border-hairline bg-[var(--surface)] overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <img
                          src={imgUrl}
                          alt={`${info.title} sample ${idx + 1}`}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 w-5 h-5 rounded bg-black/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <MagnifyingGlassPlus size={11} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {internalPreview ? (
        <CoverPreviewModal
          target={{
            rjId: workCode,
            title: internalPreview.label,
            coverUrl: internalPreview.url,
          }}
          onClose={() => setInternalPreview(null)}
        />
      ) : null}
    </div>
  );
}

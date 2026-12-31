import { useEffect, useMemo } from "react";
import {
  Buildings,
  Check,
  CircleNotch,
  MagnifyingGlass,
  MicrophoneStage,
  Minus,
  Translate,
  X,
} from "@phosphor-icons/react";
import { ScrollingText } from "@/components/ui/ScrollingText";
import { TagTooltip, getTagShortHint } from "@/components/ui/TagTooltip";
import { useI18n } from "@/contexts/LocaleContext";
import type { CatalogCircleItem, CatalogTagItem, CatalogVaItem } from "@/lib/api";
import {
  resolveFacetDisplayLabel,
  type ActiveFacetChip,
  type FacetKind,
  type FacetPolarity,
} from "@/lib/asmrQuery";
import { hasJapaneseOrChinese } from "@/lib/cjk";
import type { I18nKey } from "@/lib/i18n";

export type TagBoxCategory = "all" | "ear" | "healing" | "roleplay" | "local" | "va" | "circle";

export const TAG_BOX_CATEGORIES: ReadonlyArray<{ id: TagBoxCategory; labelKey: I18nKey }> = [
  { id: "all", labelKey: "discover.facetAllTags" },
  { id: "ear", labelKey: "discover.facetEar" },
  { id: "healing", labelKey: "discover.facetHealing" },
  { id: "roleplay", labelKey: "discover.facetRoleplay" },
  { id: "local", labelKey: "discover.facetLocal" },
  { id: "va", labelKey: "discover.facetVa" },
  { id: "circle", labelKey: "discover.facetCircle" },
];

function formatCompactCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k >= 10 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return String(n);
}

function formatFacetAction(
  action: "include" | "exclude" | "remove" | "removeExclusion",
  label: string,
  locale: string,
): string {
  if (locale === "ja") {
    if (action === "include") return `${label} を含める`;
    if (action === "exclude") return `${label} を除外`;
    if (action === "remove") return `${label} を解除`;
    return `${label} の除外を解除`;
  }
  if (locale === "zh-CN") {
    if (action === "include") return `包含 ${label}`;
    if (action === "exclude") return `排除 ${label}`;
    if (action === "remove") return `移除 ${label}`;
    return `取消排除 ${label}`;
  }
  if (locale === "zh-TW") {
    if (action === "include") return `包含 ${label}`;
    if (action === "exclude") return `排除 ${label}`;
    if (action === "remove") return `移除 ${label}`;
    return `取消排除 ${label}`;
  }
  if (action === "include") return `Include ${label}`;
  if (action === "exclude") return `Exclude ${label}`;
  if (action === "remove") return `Remove ${label}`;
  return `Remove exclusion for ${label}`;
}

interface DiscoverFacetBoxProps {
  category: TagBoxCategory;
  onCategoryChange: (cat: TagBoxCategory) => void;
  filterText: string;
  onFilterTextChange: (value: string) => void;
  catalogTags: CatalogTagItem[];
  catalogVas: CatalogVaItem[];
  catalogCircles: CatalogCircleItem[];
  cachedTagTranslations: Record<string, string>;
  activeChipMap: Map<string, ActiveFacetChip>;
  isLoading: boolean;
  shouldReduceMotion: boolean;
  untranslatedCjkCount: number;
  isTranslatingCjk: boolean;
  extensionReady: boolean;
  onTranslateCjkTags: () => void;
  onToggleFacet: (
    kind: FacetKind,
    name: string,
    polarity?: FacetPolarity,
    label?: string,
  ) => void;
  onClose: () => void;
}

export function DiscoverFacetBox({
  category,
  onCategoryChange,
  filterText,
  onFilterTextChange,
  catalogTags,
  catalogVas,
  catalogCircles,
  cachedTagTranslations,
  activeChipMap,
  isLoading,
  shouldReduceMotion,
  untranslatedCjkCount,
  isTranslatingCjk,
  extensionReady,
  onTranslateCjkTags,
  onToggleFacet,
  onClose,
}: DiscoverFacetBoxProps) {
  const { locale, t } = useI18n();
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const filteredBoxTags = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return catalogTags.filter((item) => {
      if (category !== "all" && category !== "va" && category !== "circle") {
        if ((item.category || "all") !== category) return false;
      }
      if (!q) return true;
      const cached = cachedTagTranslations[item.name] || "";
      return (
        item.name.toLowerCase().includes(q) ||
        (item.en && item.en.toLowerCase().includes(q)) ||
        (item.ja && item.ja.toLowerCase().includes(q)) ||
        (item.zh_cn && item.zh_cn.toLowerCase().includes(q)) ||
        (item.zh_tw && item.zh_tw.toLowerCase().includes(q)) ||
        cached.toLowerCase().includes(q)
      );
    });
  }, [catalogTags, cachedTagTranslations, category, filterText]);

  const filteredBoxVas = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return catalogVas.slice(0, 200);
    return catalogVas.filter((v) => v.name.toLowerCase().includes(q)).slice(0, 200);
  }, [catalogVas, filterText]);

  const filteredBoxCircles = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return catalogCircles.slice(0, 200);
    return catalogCircles.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 200);
  }, [catalogCircles, filterText]);

  const footerCountLabel =
    category === "va"
      ? `${filteredBoxVas.length} CVs shown`
      : category === "circle"
        ? `${filteredBoxCircles.length} circles shown`
        : `${filteredBoxTags.length} tags shown`;

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border)] bg-[var(--bg)]/50">
        <div className="flex items-center gap-1 flex-wrap">
          {TAG_BOX_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-[var(--bg)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
                }`}
              >
                {t(cat.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {untranslatedCjkCount > 0 && category !== "va" && category !== "circle" && (
            <button
              type="button"
              onClick={onTranslateCjkTags}
              disabled={isTranslatingCjk}
              title={
                extensionReady
                  ? "Translate remaining Japanese & Chinese tags using Translate Web"
                  : "Connect Translate Web extension in Settings to translate remaining CJK tags"
              }
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]/60 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isTranslatingCjk ? (
                <CircleNotch
                  size={12}
                  className={shouldReduceMotion ? "" : "animate-spin"}
                />
              ) : (
                <Translate size={12} />
              )}
              <span className="tabular-nums">Translate CJK ({untranslatedCjkCount})</span>
            </button>
          )}

          <div className="relative w-48 sm:w-56">
            <MagnifyingGlass
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
            />
            <input
              type="text"
              value={filterText}
              onChange={(e) => onFilterTextChange(e.target.value)}
              placeholder={
                category === "va"
                  ? "Filter voice actors"
                  : category === "circle"
                    ? "Filter circles"
                    : "Filter tags"
              }
              aria-label="Filter items inside catalog box"
              className="w-full h-7 pl-7 pr-6 rounded border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text)] outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => onFilterTextChange("")}
                aria-label="Clear filter"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close catalog box"
            title="Close (Esc)"
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text)] hover:border-[var(--error)]/60 hover:text-[var(--error)] transition-colors cursor-pointer"
          >
            <X size={13} weight="bold" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Scrollable Grid */}
      <div className="max-h-64 overflow-y-auto p-3">
        {isLoading ? (
          <div className="py-8 text-center text-xs text-[var(--text-muted)] font-mono">
            Loading catalog facets...
          </div>
        ) : category === "va" || category === "circle" ? (
          (() => {
            const kind: FacetKind = category === "va" ? "va" : "circle";
            const rows = category === "va" ? filteredBoxVas : filteredBoxCircles;
            if (rows.length === 0) {
              return (
                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No {category === "va" ? "voice actors" : "circles"} match &ldquo;{filterText}&rdquo;.
                </div>
              );
            }
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                {rows.map((entry) => {
                  const chip = activeChipMap.get(`${kind}:${entry.name}`);
                  const isInc = chip?.polarity === "include";
                  const isExc = chip?.polarity === "exclude";
                  const Icon = kind === "va" ? MicrophoneStage : Buildings;
                  return (
                    <div
                      key={`${kind}-${entry.id}-${entry.name}`}
                      className={`group flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                        isInc
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                          : isExc
                            ? "border-[var(--error)] bg-[var(--error)]/15 text-[var(--error)]"
                            : "border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg)]"
                      }`}
                    >
                      <TagTooltip
                        className="flex-1"
                        hint={formatFacetAction(isInc ? "remove" : "include", entry.name, locale)}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleFacet(kind, entry.name, "include")}
                          aria-label={formatFacetAction(
                            isInc ? "remove" : "include",
                            entry.name,
                            locale,
                          )}
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <Icon
                            size={13}
                            className={`shrink-0 ${
                              isInc ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                            }`}
                          />
                          <span className="font-medium truncate">{entry.name}</span>
                        </button>
                      </TagTooltip>

                      <div className="flex items-center gap-1 shrink-0 ml-1.5">
                        {entry.count > 1 && (
                          <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                            {formatCompactCount(entry.count)}
                          </span>
                        )}
                        <TagTooltip
                          delayMs={350}
                          hint={formatFacetAction(
                            isExc ? "removeExclusion" : "exclude",
                            entry.name,
                            locale,
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleFacet(kind, entry.name, "exclude")}
                            aria-label={formatFacetAction(
                              isExc ? "removeExclusion" : "exclude",
                              entry.name,
                              locale,
                            )}
                            className={`w-5 h-5 rounded flex items-center justify-center transition-opacity cursor-pointer ${
                              isExc
                                ? "bg-[var(--error)]/25 text-[var(--error)] opacity-100"
                                : "text-[var(--text-muted)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:bg-[var(--error)]/15 hover:text-[var(--error)]"
                            }`}
                          >
                            <Minus size={11} weight="bold" />
                          </button>
                        </TagTooltip>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()
        ) : filteredBoxTags.length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--text-muted)]">
            No tags match &ldquo;{filterText}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
            {filteredBoxTags.map((tag) => {
              const chip = activeChipMap.get(`tag:${tag.name}`);
              const isInc = chip?.polarity === "include";
              const isExc = chip?.polarity === "exclude";
              const { primary: primaryLabel, secondary: subLabel } = resolveFacetDisplayLabel(
                tag,
                locale,
                cachedTagTranslations,
              );
              const facetLabel = primaryLabel !== tag.name ? primaryLabel : undefined;
              const subLang = !subLabel
                ? undefined
                : /[\u3040-\u30FF]/.test(subLabel)
                  ? "ja"
                  : !hasJapaneseOrChinese(subLabel)
                    ? "en"
                    : locale === "zh-TW"
                      ? "zh-Hant"
                      : "zh-Hans";
              return (
                <div
                  key={`tag-${tag.id}-${tag.name}`}
                  className={`group w-full flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                    isInc
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                      : isExc
                        ? "border-[var(--error)] bg-[var(--error)]/15 text-[var(--error)]"
                        : "border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg)]"
                  }`}
                >
                  <TagTooltip
                    className="flex-1"
                    hint={getTagShortHint(primaryLabel, tag.en, locale)}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFacet("tag", tag.name, "include", facetLabel)}
                      aria-label={formatFacetAction(
                        isInc ? "remove" : "include",
                        primaryLabel,
                        locale,
                      )}
                      className="flex flex-col min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isInc ? (
                          <Check size={12} weight="bold" className="text-[var(--accent)] shrink-0" />
                        ) : isExc ? (
                          <Minus size={12} weight="bold" className="text-[var(--error)] shrink-0" />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <ScrollingText
                            text={primaryLabel}
                            trigger="hover"
                            className={`font-medium ${isExc ? "line-through opacity-80" : ""}`}
                          />
                        </div>
                      </div>
                      {subLabel ? (
                        <div className="min-w-0 mt-0.5" style={{ lineBreak: "strict" }}>
                          <ScrollingText
                            text={subLabel}
                            trigger="hover"
                            lang={subLang}
                            className="text-[11px] text-[var(--text-muted)] leading-tight"
                          />
                        </div>
                      ) : null}
                    </button>
                  </TagTooltip>

                  <div className="flex items-center gap-1 shrink-0 ml-1.5">
                    {tag.count > 1 && (
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        {formatCompactCount(tag.count)}
                      </span>
                    )}
                    <TagTooltip
                      delayMs={350}
                      hint={formatFacetAction(
                        isExc ? "removeExclusion" : "exclude",
                        primaryLabel,
                        locale,
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFacet("tag", tag.name, "exclude", facetLabel)}
                        aria-label={formatFacetAction(
                          isExc ? "removeExclusion" : "exclude",
                          primaryLabel,
                          locale,
                        )}
                        className={`w-5 h-5 rounded flex items-center justify-center transition-opacity cursor-pointer ${
                          isExc
                            ? "bg-[var(--error)]/25 text-[var(--error)] opacity-100"
                            : "text-[var(--text-muted)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:bg-[var(--error)]/15 hover:text-[var(--error)]"
                        }`}
                      >
                        <Minus size={11} weight="bold" />
                      </button>
                    </TagTooltip>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Box Footer */}
      <div className="px-3 py-1.5 border-t border-[var(--border)] bg-[var(--bg)]/40 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-mono">
        <span>Click to include · − to exclude</span>
        <div className="flex items-center gap-3">
          <span className="tabular-nums">{footerCountLabel}</span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
          >
            <X size={11} weight="bold" />
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>
  );
}

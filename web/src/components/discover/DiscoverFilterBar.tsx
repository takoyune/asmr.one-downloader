import { useState } from "react";
import {
  BookmarkSimple,
  CaretDown,
  CaretUp,
  CircleNotch,
  ClockCounterClockwise,
  EyeSlash,
  Funnel,
  MagnifyingGlass,
  SlidersHorizontal,
  Subtitles,
  Tag,
  Translate,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollingText } from "@/components/ui/ScrollingText";
import { useI18n } from "@/contexts/LocaleContext";
import type { SearchHistoryItem } from "@/lib/api";
import {
  AGE_PRESET_OPTIONS,
  DURATION_PRESET_OPTIONS,
  LANG_PRESET_OPTIONS,
  RATING_PRESET_OPTIONS,
  SALES_PRESET_OPTIONS,
  STARTER_SEARCH_RECIPES,
  type ActiveFacetChip,
  type FacetKind,
  type FacetPolarity,
  pickTagTextForLocale,
  type SearchRecipe,
  type TagLookupEntry,
} from "@/lib/asmrQuery";
import type { SavedSearchRecipe } from "@/lib/sessionMemory";

export type SearchMode = "keyword" | "tag" | "va" | "circle" | "custom";
export type SortOption =
  | "dl_count:desc"
  | "rate_average_2dp:desc"
  | "release_date:desc"
  | "release_date:asc"
  | "price:asc"
  | "price:desc";
export type WorkTypeFilter = "" | "0" | "2";

export const SEARCH_MODES: ReadonlyArray<{
  id: SearchMode;
  label: string;
  placeholder: string;
}> = [
  {
    id: "keyword",
    label: "Keyword",
    placeholder: "Search title, keyword, or RJ code",
  },
  {
    id: "tag",
    label: "Tag",
    placeholder: "Filter by tags or paste $tag: tokens",
  },
  {
    id: "va",
    label: "Voice Actor",
    placeholder: "Search voice actor",
  },
  {
    id: "circle",
    label: "Circle",
    placeholder: "Search circle name",
  },
  {
    id: "custom",
    label: "Raw Query",
    placeholder: "Syntax query, e.g. $tagw:耳かき$ $rate:4.5$ $-tagw:被寝取/NTR$",
  },
];

export const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: "dl_count:desc", label: "Most Downloaded" },
  { value: "rate_average_2dp:desc", label: "Highest Rated" },
  { value: "release_date:desc", label: "Newest Release" },
  { value: "release_date:asc", label: "Oldest Release" },
  { value: "price:asc", label: "Price: Low to High" },
  { value: "price:desc", label: "Price: High to Low" },
];

export const WORK_TYPES: ReadonlyArray<{ value: WorkTypeFilter; label: string }> = [
  { value: "", label: "All" },
  { value: "0", label: "Audio" },
  { value: "2", label: "Video" },
];

const AGE_QUICK_FILTERS: ReadonlyArray<{
  value: string;
  labelKey: "discover.ageAll" | "discover.ageGeneral" | "discover.ageR15" | "discover.ageAdult";
}> = [
  { value: "", labelKey: "discover.ageAll" },
  { value: "general", labelKey: "discover.ageGeneral" },
  { value: "r15", labelKey: "discover.ageR15" },
  { value: "adult", labelKey: "discover.ageAdult" },
];

interface DiscoverFilterBarProps {
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  rawQuery: string;
  onRawQueryChange: (val: string) => void;
  onSubmitSearch: (e: React.FormEvent) => void;
  isLoading: boolean;
  shouldReduceMotion: boolean;
  isTagBoxOpen: boolean;
  onToggleTagBox: () => void;
  catalogTagCount: number;
  activeChips: ActiveFacetChip[];
  tagLookup: Map<string, TagLookupEntry>;
  cachedTagTranslations: Record<string, string>;
  onSetFacetPolarity: (
    kind: FacetKind,
    name: string,
    polarity: FacetPolarity | null,
    label?: string,
  ) => void;
  onToggleTagStrict: (name: string) => void;
  onClearAllChips: () => void;
  savedRecipes: SavedSearchRecipe[];
  isSavingRecipe: boolean;
  onSetIsSavingRecipe: (saving: boolean) => void;
  recipeNameInput: string;
  onRecipeNameInputChange: (val: string) => void;
  onSaveRecipe: (e: React.FormEvent) => void;
  onApplyRecipe: (recipe: SearchRecipe) => void;
  onDeleteRecipe: (recipeId: string) => void;
  sortOption: SortOption;
  onSortChange: (next: SortOption) => void;
  subtitledOnly: boolean;
  onToggleSubtitledOnly: () => void;
  hidePlayed: boolean;
  onToggleHidePlayed: () => void;
  translateAllActive: boolean;
  isTranslatingAll: boolean;
  extensionInstalled: boolean;
  extensionConfigured: boolean;
  extensionChecked: boolean;
  onToggleTranslateAll: () => void;
  workType: WorkTypeFilter;
  onWorkTypeChange: (wt: WorkTypeFilter) => void;
  isAdvancedFiltersOpen: boolean;
  onToggleAdvancedFilters: () => void;
  activeScalarFilterCount: number;
  scalarValues: {
    rate: string;
    sell: string;
    duration: string;
    age: string;
    lang: string;
    price: string;
  };
  onSetScalarModifier: (kind: FacetKind, val: string) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  onTriggerPriceSearch: () => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  history: SearchHistoryItem[];
  onHistoryClick: (query: string) => void;
  children?: React.ReactNode;
}

export function DiscoverFilterBar({
  mode,
  onModeChange,
  rawQuery,
  onRawQueryChange,
  onSubmitSearch,
  isLoading,
  shouldReduceMotion,
  isTagBoxOpen,
  onToggleTagBox,
  catalogTagCount,
  activeChips,
  tagLookup,
  cachedTagTranslations,
  onSetFacetPolarity,
  onToggleTagStrict,
  onClearAllChips,
  savedRecipes,
  isSavingRecipe,
  onSetIsSavingRecipe,
  recipeNameInput,
  onRecipeNameInputChange,
  onSaveRecipe,
  onApplyRecipe,
  onDeleteRecipe,
  sortOption,
  onSortChange,
  subtitledOnly,
  onToggleSubtitledOnly,
  hidePlayed,
  onToggleHidePlayed,
  translateAllActive,
  isTranslatingAll,
  extensionInstalled,
  extensionConfigured,
  extensionChecked,
  onToggleTranslateAll,
  workType,
  onWorkTypeChange,
  isAdvancedFiltersOpen,
  onToggleAdvancedFilters,
  activeScalarFilterCount,
  scalarValues,
  onSetScalarModifier,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  onTriggerPriceSearch,
  hasActiveFilters,
  onResetFilters,
  history,
  onHistoryClick,
  children,
}: DiscoverFilterBarProps) {
  const [isChipsExpanded, setIsChipsExpanded] = useState(false);
  const { locale, t } = useI18n();
  const activeModeDef = SEARCH_MODES.find((item) => item.id === mode) ?? SEARCH_MODES[0];
  const MODE_LABEL_KEYS: Record<SearchMode, "discover.modeKeyword" | "discover.modeTag" | "discover.modeVa" | "discover.modeCircle" | "discover.modeCustom"> = {
    keyword: "discover.modeKeyword",
    tag: "discover.modeTag",
    va: "discover.modeVa",
    circle: "discover.modeCircle",
    custom: "discover.modeCustom",
  };
  const WORK_TYPE_KEYS: Record<WorkTypeFilter, "common.all" | "common.audio" | "common.video"> = {
    "": "common.all",
    "0": "common.audio",
    "2": "common.video",
  };
  const COLLAPSED_CHIP_LIMIT = 8;
  const hasOverflowChips = activeChips.length > COLLAPSED_CHIP_LIMIT;
  const visibleChips =
    hasOverflowChips && !isChipsExpanded
      ? activeChips.slice(0, COLLAPSED_CHIP_LIMIT)
      : activeChips;

  return (
    <div className="-mx-4 sm:-mx-6 md:-mx-8 -mt-4 md:-mt-6 mb-4 md:mb-6 px-4 sm:px-6 md:px-8 py-4 border-b border-[var(--border)] bg-[var(--bg)]/60 space-y-3">
      {/* Search Mode Tabs & Catalog Box Trigger */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className="flex items-center gap-1.5 flex-wrap"
          role="tablist"
          aria-label="Search mode"
        >
          {SEARCH_MODES.map((tab) => {
            const active = mode === tab.id;
            const isFacetMode =
              tab.id === "tag" || tab.id === "va" || tab.id === "circle";
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={
                  isFacetMode
                    ? active && isTagBoxOpen
                      ? `${tab.label} — click again to close panel`
                      : `${tab.label} — click to open panel`
                    : undefined
                }
                onClick={() => onModeChange(tab.id)}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-[var(--bg)] border-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]"
                }`}
              >
                <span>{t(MODE_LABEL_KEYS[tab.id])}</span>
                {active &&
                  isFacetMode &&
                  (isTagBoxOpen ? (
                    <CaretUp size={11} weight="bold" />
                  ) : (
                    <CaretDown size={11} weight="bold" />
                  ))}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-expanded={isTagBoxOpen}
          onClick={onToggleTagBox}
          title={isTagBoxOpen ? "Close tag, voice actor, and circle browser" : "Browse all tags, voice actors, and circles"}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
            isTagBoxOpen
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
              : activeChips.length > 0
                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]"
          }`}
        >
          {isTagBoxOpen ? <X size={13} weight="bold" /> : <Tag size={13} />}
          <span>
            {isTagBoxOpen
              ? `${t("discover.closeTags")}${activeChips.length > 0 ? ` (${activeChips.length} ${t("discover.selected")})` : ""}`
              : `${t("discover.browseFacets")} (${catalogTagCount})${activeChips.length > 0 ? ` · ${activeChips.length} ${t("discover.selected")}` : ""}`}
          </span>
          {!isTagBoxOpen && <CaretDown size={12} />}
        </button>
      </div>

      {/* Active Include / Exclude Filter Chips */}
      {activeChips.length > 0 && (
        <div
          className={`flex items-center gap-1.5 flex-wrap p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] ${
            isChipsExpanded && hasOverflowChips ? "max-h-56 overflow-y-auto" : ""
          }`}
        >
          <span className="text-xs font-medium text-[var(--text-muted)] px-1.5">
            {t("discover.filters")}
          </span>
          {visibleChips.map((chip) => {
            const isInclude = chip.polarity === "include";
            const kindPrefix =
              chip.kind === "va" ? "CV: " : chip.kind === "circle" ? "Circle: " : "";
            const tagIndexed =
              chip.kind === "tag" ? tagLookup.get(chip.name.toLowerCase()) : undefined;
            const chipDisplayLabel =
              chip.kind === "tag"
                ? pickTagTextForLocale(tagIndexed, locale) ||
                  cachedTagTranslations[chip.name] ||
                  chip.label ||
                  chip.name
                : chip.label || chip.name;
            return (
              <div
                key={chip.key}
                className={`inline-flex items-center rounded-md border text-xs overflow-hidden ${
                  isInclude
                    ? "border-[var(--accent)]/50 bg-[var(--accent)]/12 text-[var(--accent)]"
                    : "border-[var(--error)]/50 bg-[var(--error)]/12 text-[var(--error)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onSetFacetPolarity(
                      chip.kind,
                      chip.name,
                      isInclude ? "exclude" : "include",
                      chip.label,
                    )
                  }
                  title={
                    isInclude
                      ? "Included (+). Click to exclude (-)"
                      : "Excluded (-). Click to include (+)"
                  }
                  className="px-1.5 py-0.5 font-mono font-semibold hover:bg-black/10 transition-colors cursor-pointer border-r border-current/20"
                >
                  {isInclude ? "+" : "-"}
                </button>
                <span className="px-2 py-0.5 font-medium">
                  {kindPrefix}
                  {chip.kind === "tag" && chipDisplayLabel.toLowerCase() !== chip.name.toLowerCase()
                    ? `${chipDisplayLabel} (${chip.name})`
                    : chipDisplayLabel}
                </span>
                {chip.kind === "tag" && (
                  <button
                    type="button"
                    onClick={() => onToggleTagStrict(chip.name)}
                    title={
                      chip.strict
                        ? `Strict tag match ($tag:${chip.name}$). Click to switch to broad $tagw:`
                        : `Broad tag match ($tagw:${chip.name}$). Click to switch to strict $tag:`
                    }
                    className={`px-1.5 py-0.5 font-mono text-[11px] border-l border-current/20 hover:bg-black/10 transition-colors cursor-pointer ${
                      chip.strict ? "font-semibold" : "opacity-75"
                    }`}
                  >
                    {chip.strict ? "exact" : "broad"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSetFacetPolarity(chip.kind, chip.name, null)}
                  aria-label={`Remove ${chip.name} filter`}
                  title="Remove filter"
                  className="px-1.5 py-0.5 hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}

          <div className="ml-auto flex items-center gap-2">
            {hasOverflowChips && (
              <button
                type="button"
                aria-expanded={isChipsExpanded}
                onClick={() => setIsChipsExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-mono text-[var(--accent)] hover:underline underline-offset-2 px-1.5 cursor-pointer"
              >
                {isChipsExpanded ? (
                  <>
                    <CaretUp size={12} />
                    <span>{t("discover.showFewerChips")}</span>
                  </>
                ) : (
                  <>
                    <CaretDown size={12} />
                    <span>
                      {t("discover.showMoreChips", {
                        count: activeChips.length - COLLAPSED_CHIP_LIMIT,
                        total: activeChips.length,
                      })}
                    </span>
                  </>
                )}
              </button>
            )}
            {isSavingRecipe ? (
              <form onSubmit={onSaveRecipe} className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={recipeNameInput}
                  onChange={(e) => onRecipeNameInputChange(e.target.value)}
                  placeholder="Recipe name"
                  aria-label="Search recipe name"
                  autoFocus
                  className="h-6 w-32 px-2 rounded border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  className="h-6 px-2 rounded bg-[var(--accent)] text-[var(--bg)] text-xs font-medium cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetIsSavingRecipe(false);
                    onRecipeNameInputChange("");
                  }}
                  aria-label="Cancel saving recipe"
                  className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X size={12} />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => onSetIsSavingRecipe(true)}
                className="inline-flex items-center gap-1 text-xs font-mono text-[var(--text-muted)] hover:text-[var(--accent)] px-1.5 cursor-pointer"
                title="Save current filters as a reusable search recipe"
              >
                <BookmarkSimple size={12} />
                <span>Save recipe</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClearAllChips}
              className="text-xs font-mono text-[var(--text-muted)] hover:text-[var(--error)] underline underline-offset-2 px-1.5 cursor-pointer"
            >
              {t("common.clearAll")}
            </button>
          </div>
        </div>
      )}

      {/* Search Recipes Bar */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] pr-1">
          <BookmarkSimple size={13} />
          Recipes
        </span>
        {STARTER_SEARCH_RECIPES.map((recipe) => (
          <button
            key={recipe.id}
            type="button"
            onClick={() => onApplyRecipe(recipe)}
            title={recipe.query}
            className="px-2.5 py-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]/60 transition-colors cursor-pointer"
          >
            {recipe.name}
          </button>
        ))}
        {savedRecipes.map((recipe) => (
          <div
            key={recipe.id}
            className="inline-flex items-center rounded-md border border-[var(--accent)]/40 bg-[var(--surface)] text-xs overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onApplyRecipe({ ...recipe, custom: true })}
              title={recipe.query}
              className="px-2 py-0.5 text-[var(--text)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              {recipe.name}
            </button>
            <button
              type="button"
              onClick={() => onDeleteRecipe(recipe.id)}
              aria-label={`Delete recipe ${recipe.name}`}
              title="Remove saved recipe"
              className="px-1.5 py-0.5 text-[var(--text-muted)] hover:text-[var(--error)] border-l border-[var(--border)] transition-colors cursor-pointer"
            >
              <X size={11} />
            </button>
          </div>
        ))}
      </div>

      {/* Expandable Catalog Box Slot */}
      {children}

      {/* Search Input Bar */}
      <form onSubmit={onSubmitSearch} className="flex items-center gap-2">
        <div className="relative flex-1">
          <MagnifyingGlass
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
          />
          <Input
            value={rawQuery}
            onChange={(e) => onRawQueryChange(e.target.value)}
            placeholder={activeModeDef.placeholder}
            aria-label="Search ASMR.ONE catalog"
            className="pl-9 pr-9 h-10 bg-[var(--surface)] border-[var(--border)] text-sm"
          />
          {rawQuery && (
            <button
              type="button"
              onClick={() => onRawQueryChange("")}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <Button
          type="submit"
          disabled={isLoading}
          className="h-10 px-5 bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-medium cursor-pointer"
        >
          <MagnifyingGlass size={15} className="mr-1.5" />
          {t("common.search")}
        </Button>
      </form>

      {/* Filter & Sort Strip */}
      <div className="flex items-center gap-3 flex-wrap pt-1">
        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <SlidersHorizontal size={14} />
          <span className="font-medium">{t("discover.sort")}</span>
          <select
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sort results"
            className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] cursor-pointer outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          aria-pressed={subtitledOnly}
          onClick={onToggleSubtitledOnly}
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
            subtitledOnly
              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          <Subtitles size={14} />
          <span>{t("discover.subtitledOnly")}</span>
        </button>

        <button
          type="button"
          aria-pressed={hidePlayed}
          onClick={onToggleHidePlayed}
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
            hidePlayed
              ? "border-[var(--success)] bg-[var(--success)]/15 text-[var(--success)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
          title="Hide works already marked as Heard / Played"
        >
          <EyeSlash size={14} />
          <span>{t("discover.hideHeard")}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTranslateAll}
          disabled={isTranslatingAll}
          aria-pressed={translateAllActive}
          title={
            !extensionInstalled
              ? "Translate Web Chrome extension not detected"
              : !extensionConfigured
                ? "Extension API key not configured"
                : translateAllActive
                  ? "Show original titles"
                  : "Translate all works on page"
          }
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
            translateAllActive
              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]/50"
          }`}
        >
          {isTranslatingAll ? (
            <CircleNotch size={14} className={shouldReduceMotion ? "" : "animate-spin"} />
          ) : (
            <Translate size={14} weight={translateAllActive ? "fill" : "regular"} />
          )}
          <span>
            {isTranslatingAll
              ? "Translating..."
              : translateAllActive
                ? "Translated (All)"
                : t("discover.translateAll")}
          </span>
          {extensionChecked && (!extensionInstalled || !extensionConfigured) && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0"
              aria-hidden="true"
            />
          )}
        </button>

        <div
          className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
          role="group"
          aria-label="Work type filter"
        >
          {WORK_TYPES.map((wt, idx) => {
            const active = workType === wt.value;
            return (
              <button
                key={wt.label}
                type="button"
                onClick={() => onWorkTypeChange(wt.value)}
                className={`h-8 px-3 text-xs font-medium transition-colors cursor-pointer ${
                  idx > 0 ? "border-l border-[var(--border)]" : ""
                } ${
                  active
                    ? "bg-[var(--accent)] text-[var(--bg)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {t(WORK_TYPE_KEYS[wt.value])}
              </button>
            );
          })}
        </div>

        <div
          className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
          role="group"
          aria-label="Age rating filter"
        >
          {AGE_QUICK_FILTERS.map((ageOpt, idx) => {
            const active = scalarValues.age === ageOpt.value;
            return (
              <button
                key={ageOpt.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => onSetScalarModifier("age", ageOpt.value)}
                title={
                  ageOpt.value ? `Filter by $age:${ageOpt.value}$` : "Show all works (no age filter)"
                }
                className={`h-8 px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  idx > 0 ? "border-l border-[var(--border)]" : ""
                } ${
                  active
                    ? "bg-[var(--accent)] text-[var(--bg)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {t(ageOpt.labelKey)}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-expanded={isAdvancedFiltersOpen}
          onClick={onToggleAdvancedFilters}
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
            isAdvancedFiltersOpen || activeScalarFilterCount > 0
              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
          title="Filter by rating, sales, duration, age, language, and price"
        >
          <Funnel size={14} />
          <span>
            More Filters
            {activeScalarFilterCount > 0 ? ` (${activeScalarFilterCount})` : ""}
          </span>
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            title={t("common.reset")}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text)] underline underline-offset-4 cursor-pointer"
          >
            {t("common.reset")}
          </button>
        )}
      </div>

      {/* Collapsible Structured Query Modifiers Drawer */}
      {isAdvancedFiltersOpen && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <label className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium">Min rating ($rate)</span>
            <select
              value={scalarValues.rate}
              onChange={(e) => onSetScalarModifier("rate", e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              {RATING_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value || "any"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium">Min sales ($sell)</span>
            <select
              value={scalarValues.sell}
              onChange={(e) => onSetScalarModifier("sell", e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              {SALES_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value || "any"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium">Duration ($duration)</span>
            <select
              value={scalarValues.duration}
              onChange={(e) => onSetScalarModifier("duration", e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              {DURATION_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value || "any"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium">Age ($age)</span>
            <select
              value={scalarValues.age}
              onChange={(e) => onSetScalarModifier("age", e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              {AGE_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value || "any"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium">Language ($lang)</span>
            <select
              value={scalarValues.lang}
              onChange={(e) => onSetScalarModifier("lang", e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              {LANG_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value || "any"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium">Price JPY</span>
            <div className="flex items-center gap-1 font-mono tabular-nums">
              <Input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => onMinPriceChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onTriggerPriceSearch();
                  }
                }}
                placeholder="Min"
                aria-label="Minimum price JPY"
                className="h-8 text-xs font-mono tabular-nums bg-[var(--bg)] border-[var(--border)]"
              />
              <span>-</span>
              <Input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => onMaxPriceChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onTriggerPriceSearch();
                  }
                }}
                placeholder="Max"
                aria-label="Maximum price JPY"
                className="h-8 text-xs font-mono tabular-nums bg-[var(--bg)] border-[var(--border)]"
              />
              <button
                type="button"
                onClick={() =>
                  onSetScalarModifier("price", scalarValues.price === "0" ? "" : "0")
                }
                aria-pressed={scalarValues.price === "0"}
                title="Filter free works ($price:0$)"
                className={`h-8 px-2 rounded-md border text-xs font-sans shrink-0 cursor-pointer transition-colors ${
                  scalarValues.price === "0"
                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] font-medium"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                Free
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent Search History Chips */}
      {history.length > 0 && (
        <div className="flex items-center gap-2 pt-1 min-w-0">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] shrink-0">
            <ClockCounterClockwise size={13} />
            {t("common.recent")}
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap min-w-0 pb-0.5">
            {history.slice(0, 5).map((item) => (
              <button
                key={`${item.query}-${item.searched_at}`}
                type="button"
                onClick={() => onHistoryClick(item.query)}
                className="group shrink-0 px-2.5 py-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] transition-colors cursor-pointer max-w-[220px] overflow-hidden text-left"
                title={item.query}
              >
                <ScrollingText text={item.query} trigger="hover" title={item.query} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

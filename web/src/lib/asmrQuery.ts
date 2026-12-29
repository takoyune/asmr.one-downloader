import type { CatalogTagItem, WorkTagItem } from "@/lib/api";
import type { LocaleCode } from "@/lib/i18n";

export type FacetKind =
  | "tag"
  | "va"
  | "circle"
  | "rate"
  | "sell"
  | "duration"
  | "age"
  | "lang"
  | "price";

export type FacetPolarity = "include" | "exclude";

export interface ActiveFacetChip {
  key: string;
  kind: FacetKind;
  name: string;
  label?: string;
  polarity: FacetPolarity;
  strict?: boolean;
}

export interface SearchRecipe {
  id: string;
  name: string;
  query: string;
  custom?: boolean;
}

export interface TagLookupEntry {
  canonicalName: string;
  en: string;
  ja?: string;
  zh_cn?: string;
  zh_tw?: string;
}

export const STARTER_SEARCH_RECIPES: ReadonlyArray<SearchRecipe> = [
  {
    id: "starter-ear-cleaning",
    name: "Top Ear Cleaning",
    query: "$tagw:耳かき$ $rate:4.6$ $sell:1000$",
  },
  {
    id: "starter-binaural-sleep",
    name: "Binaural Sleep 1h+",
    query: "$tagw:バイノーラル/ダミヘ$ $tagw:睡眠/安眠$ $duration:1h$ $rate:4.5$",
  },
  {
    id: "starter-free-rated",
    name: "Free Top Rated",
    query: "$price:0$ $rate:4.5$",
  },
  {
    id: "starter-pure-love",
    name: "Wholesome (No NTR)",
    query: "$tagw:純愛$ $-tagw:被寝取/NTR$",
  },
  {
    id: "starter-jp-whisper",
    name: "Japanese Whisper",
    query: "$tagw:ささやき$ $lang:JPN$ $rate:4.5$",
  },
];

export const RATING_PRESET_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Any rating" },
  { value: "4.0", label: "4.0+" },
  { value: "4.5", label: "4.5+" },
  { value: "4.7", label: "4.7+" },
  { value: "4.85", label: "4.85+" },
];

export const SALES_PRESET_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Any sales" },
  { value: "100", label: "100+ sales" },
  { value: "500", label: "500+ sales" },
  { value: "1000", label: "1,000+ sales" },
  { value: "5000", label: "5,000+ sales" },
];

export const DURATION_PRESET_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Any length" },
  { value: "30m", label: "30m+" },
  { value: "1h", label: "1h+" },
  { value: "2h", label: "2h+" },
  { value: "3h", label: "3h+" },
];

export const AGE_PRESET_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "All ages" },
  { value: "general", label: "General (All Ages)" },
  { value: "r15", label: "R15" },
  { value: "adult", label: "R18 / Adult" },
];

export const LANG_PRESET_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Any language" },
  { value: "JPN", label: "Japanese (JPN)" },
  { value: "CHI_HANS", label: "Chinese Simplified" },
  { value: "CHI_HANT", label: "Chinese Traditional" },
  { value: "ENG", label: "English (ENG)" },
  { value: "KO_KR", label: "Korean (KO)" },
];

const AGE_LABELS: Record<string, string> = {
  general: "All Ages",
  r15: "R15",
  adult: "R18",
};

const LANG_LABELS: Record<string, string> = {
  JPN: "Japanese",
  CHI_HANS: "ZH-Hans",
  CHI_HANT: "ZH-Hant",
  ENG: "English",
  KO_KR: "Korean",
};

const FACET_WRAP_RE = /(-?)\$(-?)(tagw|tag|va|circle):([^\n$]+?)\$/gi;
const SCALAR_MOD_RE = /(-?)\$(-?)(rate|sell|duration|age|lang|price):([^\s$]+)\$?/gi;

export function makeFacetKey(kind: FacetKind, name: string): string {
  if (kind === "rate" || kind === "sell" || kind === "duration" || kind === "age" || kind === "lang" || kind === "price") {
    return kind;
  }
  return `${kind}:${name}`;
}

export function formatModifierLabel(kind: FacetKind, value: string): string {
  switch (kind) {
    case "rate":
      return `Rating >= ${value}`;
    case "sell":
      return `Sales >= ${value}`;
    case "duration":
      return `Length >= ${value}`;
    case "age":
      return AGE_LABELS[value.toLowerCase()] ?? `Age ${value}`;
    case "lang":
      return LANG_LABELS[value.toUpperCase()] ?? `Lang ${value}`;
    case "price":
      return value === "0" ? "Free (¥0)" : `Price >= ¥${value}`;
    default:
      return value;
  }
}

export function buildTagLookupIndex(
  catalogTags: ReadonlyArray<CatalogTagItem>,
  cachedTranslations: Record<string, string> = {},
): Map<string, TagLookupEntry> {
  const index = new Map<string, TagLookupEntry>();

  const register = (
    rawKey: string,
    canonicalName: string,
    en: string,
    extra?: { ja?: string; zh_cn?: string; zh_tw?: string },
  ) => {
    const clean = rawKey.trim().toLowerCase();
    if (!clean) return;
    const existing = index.get(clean);
    if (!existing || (!existing.en && en)) {
      index.set(clean, {
        canonicalName,
        en,
        ja: extra?.ja || existing?.ja,
        zh_cn: extra?.zh_cn || existing?.zh_cn,
        zh_tw: extra?.zh_tw || existing?.zh_tw,
      });
    } else if (extra) {
      index.set(clean, {
        ...existing,
        ja: existing.ja || extra.ja,
        zh_cn: existing.zh_cn || extra.zh_cn,
        zh_tw: existing.zh_tw || extra.zh_tw,
      });
    }
  };

  for (const tag of catalogTags) {
    const en = (tag.en || cachedTranslations[tag.name] || "").trim();
    const extra = {
      ja: (tag.ja || "").trim() || undefined,
      zh_cn: (tag.zh_cn || "").trim() || undefined,
      zh_tw: (tag.zh_tw || "").trim() || undefined,
    };
    register(tag.name, tag.name, en, extra);
    if (en) {
      register(en, tag.name, en, extra);
      for (const part of en.split("/")) {
        const trimmed = part.trim();
        if (trimmed.length >= 2) {
          register(trimmed, tag.name, en, extra);
        }
      }
    }
    for (const aliasVal of [extra.ja, extra.zh_cn, extra.zh_tw]) {
      if (aliasVal) {
        register(aliasVal, tag.name, en, extra);
      }
    }
  }

  for (const [rawKey, cachedVal] of Object.entries(cachedTranslations)) {
    const trimmed = cachedVal.trim();
    if (!trimmed) continue;
    const existing = index.get(rawKey.trim().toLowerCase());
    register(rawKey, existing?.canonicalName || rawKey, trimmed);
  }

  return index;
}

export function pickTagTextForLocale(
  source: {
    name?: string;
    en?: string;
    ja?: string;
    zh_cn?: string;
    zh_tw?: string;
  } | undefined,
  locale: LocaleCode = "en",
): string {
  if (!source) return "";
  switch (locale) {
    case "ja":
      return (source.ja || "").trim();
    case "zh-CN":
      return (source.zh_cn || "").trim();
    case "zh-TW":
      return (source.zh_tw || source.zh_cn || "").trim();
    case "en":
    default:
      return (source.en || "").trim();
  }
}

export function resolveFacetDisplayLabel(
  tag: CatalogTagItem,
  locale: LocaleCode = "en",
  cachedTranslations: Record<string, string> = {},
): { primary: string; secondary: string | null } {
  const cached = (cachedTranslations[tag.name] || "").trim();
  const localeMatch = pickTagTextForLocale(tag, locale);
  const primary = localeMatch || cached || tag.name;
  let secondary: string | null = null;
  if (primary.toLowerCase() !== tag.name.toLowerCase()) {
    secondary = tag.name;
  } else if (locale !== "en" && tag.en && tag.en.toLowerCase() !== primary.toLowerCase()) {
    secondary = tag.en;
  }
  return { primary, secondary };
}

/**
 * Unified tag label & canonical query-name resolver supporting:
 * 1. Per-work extension translation override (`extTranslatedText !== rawTag`)
 * 2. Active UI locale (`ja`, `zh-CN`, `zh-TW`, `en`) from `tag_items` or `tagLookup`
 * 3. Cached tag translation map (`cachedTranslations`)
 */
export function resolveWorkTagLabel(
  rawTag: string,
  tagItem: WorkTagItem | undefined,
  extTranslatedText: string,
  cachedTranslations: Record<string, string> = {},
  tagLookup?: Map<string, TagLookupEntry>,
  locale: LocaleCode = "en",
): { queryName: string; displayLabel: string } {
  const rawName = (tagItem?.name || rawTag).trim();
  const indexed = tagLookup
    ? tagLookup.get(rawName.toLowerCase()) || tagLookup.get(rawTag.trim().toLowerCase())
    : undefined;
  const queryName = indexed?.canonicalName || rawName;
  const cached = (
    cachedTranslations[queryName] ||
    cachedTranslations[rawName] ||
    cachedTranslations[rawTag] ||
    ""
  ).trim();
  const backendLocale = pickTagTextForLocale(tagItem, locale);
  const lookupLocale = pickTagTextForLocale(indexed, locale);
  const displayLabel =
    extTranslatedText !== rawTag
      ? extTranslatedText
      : backendLocale || cached || lookupLocale || (locale === "en" ? tagItem?.label : "") || rawTag;
  return { queryName, displayLabel };
}

export function serializeFacetChips(chips: ReadonlyArray<ActiveFacetChip>): string {
  return chips
    .map((chip) => {
      const sign = chip.polarity === "exclude" ? "-" : "";
      if (chip.kind === "tag") {
        return `$${sign}${chip.strict ? "tag" : "tagw"}:${chip.name}$`;
      }
      return `$${sign}${chip.kind}:${chip.name}$`;
    })
    .join(" ");
}

export function parseAsmrTokens(
  rawInput: string,
  tagLookup?: Map<string, TagLookupEntry>,
): { chips: ActiveFacetChip[]; remainder: string } {
  const chips: ActiveFacetChip[] = [];
  const seenKeys = new Map<string, number>();

  const pushChip = (
    outerPrefix: string,
    innerPrefix: string,
    rawTokenKind: string,
    rawValue: string,
  ) => {
    const tokenKind = rawTokenKind.toLowerCase();
    const polarity: FacetPolarity =
      outerPrefix === "-" || innerPrefix === "-" ? "exclude" : "include";
    const isStrict = tokenKind === "tag";
    const kind: FacetKind = tokenKind === "tagw" || tokenKind === "tag"
      ? "tag"
      : (tokenKind as FacetKind);
    let value = rawValue.trim();
    if (!value) return;

    let label: string | undefined;
    if (kind === "tag" && tagLookup) {
      const match = tagLookup.get(value.toLowerCase());
      if (match) {
        value = match.canonicalName;
        if (match.en && match.en.toLowerCase() !== value.toLowerCase()) {
          label = match.en;
        }
      }
    } else if (
      kind === "rate" ||
      kind === "sell" ||
      kind === "duration" ||
      kind === "age" ||
      kind === "lang" ||
      kind === "price"
    ) {
      label = formatModifierLabel(kind, value);
    }

    const key = makeFacetKey(kind, value);
    const chip: ActiveFacetChip = {
      key,
      kind,
      name: value,
      label,
      polarity,
      strict: kind === "tag" ? isStrict : undefined,
    };
    const existingIdx = seenKeys.get(key);
    if (existingIdx !== undefined) {
      chips[existingIdx] = chip;
    } else {
      seenKeys.set(key, chips.length);
      chips.push(chip);
    }
  };

  let remainder = rawInput.replace(
    FACET_WRAP_RE,
    (_full, outerPrefix: string, innerPrefix: string, tokenKind: string, value: string) => {
      pushChip(outerPrefix, innerPrefix, tokenKind, value);
      return " ";
    },
  );

  remainder = remainder.replace(
    SCALAR_MOD_RE,
    (_full, outerPrefix: string, innerPrefix: string, tokenKind: string, value: string) => {
      pushChip(outerPrefix, innerPrefix, tokenKind, value);
      return " ";
    },
  );

  return {
    chips,
    remainder: remainder.replace(/\s+/g, " ").trim(),
  };
}

export function buildSearchKeyword(
  mode: "keyword" | "tag" | "va" | "circle" | "custom",
  rawInput: string,
  chips: ReadonlyArray<ActiveFacetChip> = [],
  tagLookup?: Map<string, TagLookupEntry>,
): string {
  const { chips: inlineChips, remainder } = parseAsmrTokens(rawInput, tagLookup);
  const merged = [...chips];
  const existingKeys = new Set(merged.map((c) => c.key));
  for (const parsedChip of inlineChips) {
    if (!existingKeys.has(parsedChip.key)) {
      merged.push(parsedChip);
      existingKeys.add(parsedChip.key);
    }
  }

  const chipTokens = serializeFacetChips(merged);
  if (!remainder) return chipTokens;

  let textPart = remainder;
  switch (mode) {
    case "tag": {
      const fullPhraseMatch = tagLookup?.get(remainder.toLowerCase());
      textPart = fullPhraseMatch
        ? `$tagw:${fullPhraseMatch.canonicalName}$`
        : remainder
            .split(/\s+/)
            .filter(Boolean)
            .map((token) => {
              const match = tagLookup?.get(token.toLowerCase());
              return `$tagw:${match ? match.canonicalName : token}$`;
            })
            .join(" ");
      break;
    }
    case "va":
      textPart = `$va:${remainder}$`;
      break;
    case "circle":
      textPart = `$circle:${remainder}$`;
      break;
    case "keyword":
    case "custom":
    default:
      textPart = remainder;
      break;
  }
  return [chipTokens, textPart].filter(Boolean).join(" ");
}

import type { CatalogTagItem, WorkTagItem } from "@/lib/api";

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

  const register = (rawKey: string, canonicalName: string, en: string) => {
    const clean = rawKey.trim().toLowerCase();
    if (!clean) return;
    const existing = index.get(clean);
    if (!existing || (!existing.en && en)) {
      index.set(clean, { canonicalName, en });
    }
  };

  for (const tag of catalogTags) {
    const en = (tag.en || cachedTranslations[tag.name] || "").trim();
    register(tag.name, tag.name, en);
    if (en) {
      register(en, tag.name, en);
      for (const part of en.split("/")) {
        const trimmed = part.trim();
        if (trimmed.length >= 2) {
          register(trimmed, tag.name, en);
        }
      }
    }
  }

  for (const [rawKey, enVal] of Object.entries(cachedTranslations)) {
    const trimmedEn = enVal.trim();
    if (!trimmedEn) continue;
    const existing = index.get(rawKey.trim().toLowerCase());
    register(rawKey, existing?.canonicalName || rawKey, trimmedEn);
  }

  return index;
}

/**
 * Unified tag label & canonical query-name resolver supporting:
 * 1. Per-work extension translation override (`extTranslatedText !== rawTag`)
 * 2. Backend `tag_items.en`
 * 3. Catalog lookup index (`tagLookup`)
 * 4. Cached tag translation map (`cachedTranslations`)
 */
export function resolveWorkTagLabel(
  rawTag: string,
  tagItem: WorkTagItem | undefined,
  extTranslatedText: string,
  cachedTranslations: Record<string, string> = {},
  tagLookup?: Map<string, TagLookupEntry>,
): { queryName: string; displayLabel: string } {
  const rawName = (tagItem?.name || rawTag).trim();
  const indexed = tagLookup
    ? tagLookup.get(rawName.toLowerCase()) || tagLookup.get(rawTag.trim().toLowerCase())
    : undefined;
  const queryName = indexed?.canonicalName || rawName;
  const cachedEn = (
    cachedTranslations[queryName] ||
    cachedTranslations[rawName] ||
    cachedTranslations[rawTag] ||
    ""
  ).trim();
  const backendEn = (tagItem?.en || "").trim();
  const lookupEn = (indexed?.en || "").trim();
  const displayLabel =
    extTranslatedText !== rawTag
      ? extTranslatedText
      : backendEn || cachedEn || lookupEn || tagItem?.label || rawTag;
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

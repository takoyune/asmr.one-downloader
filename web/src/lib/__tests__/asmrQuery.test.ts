import { describe, expect, it } from "vitest";
import {
  buildSearchKeyword,
  buildTagLookupIndex,
  formatModifierLabel,
  parseAsmrTokens,
  resolveFacetDisplayLabel,
  resolveWorkTagLabel,
  serializeFacetChips,
  type ActiveFacetChip,
} from "../asmrQuery";

describe("asmrQuery parser and serializer", () => {
  it("parses wrapped and bare scalar ASMR.ONE tokens preserving polarity and strictness", () => {
    const { chips, remainder } = parseAsmrTokens(
      "cozy -$tag:NTR$ $-tagw:颓废/背德$ $tagw:耳かき$ $rate:4.5$ $sell:500 $duration:1h $age:adult $lang:JPN $price:0 sleep",
    );

    expect(remainder).toBe("cozy sleep");
    expect(chips).toHaveLength(9);
    expect(chips[0]).toMatchObject({ kind: "tag", name: "NTR", polarity: "exclude", strict: true });
    expect(chips[1]).toMatchObject({ kind: "tag", name: "颓废/背德", polarity: "exclude", strict: false });
    expect(chips[2]).toMatchObject({ kind: "tag", name: "耳かき", polarity: "include", strict: false });
    expect(chips[3]).toMatchObject({ kind: "rate", name: "4.5", label: "Rating >= 4.5" });
    expect(chips[4]).toMatchObject({ kind: "sell", name: "500" });
    expect(chips[5]).toMatchObject({ kind: "duration", name: "1h", label: "Length >= 1h" });
    expect(chips[6]).toMatchObject({ kind: "age", name: "adult", label: "R18" });
    expect(chips[7]).toMatchObject({ kind: "lang", name: "JPN", label: "Japanese" });
    expect(chips[8]).toMatchObject({ kind: "price", name: "0", label: "Free (¥0)" });
  });

  it("serializes strict vs broad tag chips and scalar modifiers cleanly", () => {
    const chips: ActiveFacetChip[] = [
      { key: "tag:耳かき", kind: "tag", name: "耳かき", polarity: "include", strict: true },
      { key: "tag:NTR", kind: "tag", name: "NTR", polarity: "exclude", strict: false },
      { key: "va:CV1", kind: "va", name: "CV1", polarity: "include" },
      { key: "rate", kind: "rate", name: "4.5", polarity: "include" },
    ];

    expect(serializeFacetChips(chips)).toBe("$tag:耳かき$ $-tagw:NTR$ $va:CV1$ $rate:4.5$");
  });

  it("resolves English display labels to canonical tag names via lookup", () => {
    const lookup = buildTagLookupIndex(
      [{ id: 1, name: "耳かき", en: "Ear Cleaning", count: 18000 }],
      { 催眠: "Hypnosis Voice" },
    );

    const kw = buildSearchKeyword("tag", "Ear Cleaning", [], lookup);
    expect(kw).toContain("$tagw:耳かき$");

    const resolved = resolveWorkTagLabel("催眠", undefined, "催眠", { 催眠: "Hypnosis Voice" });
    expect(resolved.queryName).toBe("催眠");
    expect(resolved.displayLabel).toBe("Hypnosis Voice");

    expect(formatModifierLabel("price", "0")).toBe("Free (¥0)");
    expect(formatModifierLabel("age", "general")).toBe("General (SFW)");
  });

  it("switches tag display labels dynamically for en, ja, zh-CN, and zh-TW locales", () => {
    const sampleTag = {
      id: 1,
      name: "耳かき",
      en: "Ear Cleaning",
      ja: "耳かき",
      zh_cn: "掏耳",
      zh_tw: "掏耳",
      label: "Ear Cleaning (耳かき)",
      count: 18000,
    };
    const lookup = buildTagLookupIndex([sampleTag]);

    expect(resolveFacetDisplayLabel(sampleTag, "en")).toEqual({
      primary: "Ear Cleaning",
      secondary: "耳かき",
    });
    expect(resolveFacetDisplayLabel(sampleTag, "ja").primary).toBe("耳かき");
    expect(resolveFacetDisplayLabel(sampleTag, "zh-CN").primary).toBe("掏耳");
    expect(resolveFacetDisplayLabel(sampleTag, "zh-TW").primary).toBe("掏耳");

    const zhResolved = resolveWorkTagLabel("耳かき", sampleTag, "耳かき", {}, lookup, "zh-CN");
    expect(zhResolved.queryName).toBe("耳かき");
    expect(zhResolved.displayLabel).toBe("掏耳");

    const jaResolved = resolveWorkTagLabel("耳かき", sampleTag, "耳かき", {}, lookup, "ja");
    expect(jaResolved.queryName).toBe("耳かき");
    expect(jaResolved.displayLabel).toBe("耳かき");
  });
});

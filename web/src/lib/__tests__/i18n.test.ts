import { describe, expect, it } from "vitest";
import {
  EN_MESSAGES,
  JA_MESSAGES,
  SUPPORTED_LOCALES,
  ZH_CN_MESSAGES,
  ZH_TW_MESSAGES,
  normalizeLocale,
  translateMessage,
  type I18nKey,
} from "@/lib/i18n";

describe("i18n locales and translations", () => {
  it("provides full translation parity across EN, JA, zh-CN, and zh-TW", () => {
    const enKeys = Object.keys(EN_MESSAGES) as I18nKey[];
    expect(SUPPORTED_LOCALES.map((l) => l.code)).toEqual(["en", "ja", "zh-CN", "zh-TW"]);
    expect(SUPPORTED_LOCALES.map((l) => l.shortLabel)).toEqual(["EN", "日本語", "简", "繁"]);

    for (const dict of [JA_MESSAGES, ZH_CN_MESSAGES, ZH_TW_MESSAGES]) {
      expect(Object.keys(dict).length).toBe(enKeys.length);
      for (const key of enKeys) {
        expect(typeof dict[key]).toBe("string");
        expect(dict[key].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("normalizes Japanese and Chinese locale codes cleanly", () => {
    expect(normalizeLocale("ja-JP")).toBe("ja");
    expect(normalizeLocale("zh-Hans")).toBe("zh-CN");
    expect(normalizeLocale("zh-Hant")).toBe("zh-TW");
    expect(normalizeLocale("zh-HK")).toBe("zh-TW");
    expect(normalizeLocale("unknown")).toBe("en");
  });

  it("interpolates variables inside localized messages", () => {
    expect(
      translateMessage("ja", "download.queueStart", { count: 7 }),
    ).toContain("7");
    expect(
      translateMessage("zh-CN", "discover.showMoreChips", { count: 4, total: 12 }),
    ).toBe("展开其余 4 项 (共 12 项)");
  });
});

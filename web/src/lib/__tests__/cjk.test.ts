import { describe, expect, it } from "vitest";
import { hasJapaneseOrChinese, shouldTranslateText, splitTrackFilename } from "../cjk";

describe("cjk helpers", () => {
  it("detects Japanese Kana and Hanzi while ignoring plain ASCII", () => {
    expect(hasJapaneseOrChinese("耳かき")).toBe(true);
    expect(hasJapaneseOrChinese("掏耳朵")).toBe(true);
    expect(hasJapaneseOrChinese("Binaural ASMR")).toBe(false);
  });

  it("respects cjkOnly filtering and skips empty values", () => {
    expect(shouldTranslateText("  ", true)).toBe(false);
    expect(shouldTranslateText("English Title", true)).toBe(false);
    expect(shouldTranslateText("English Title", false)).toBe(true);
    expect(shouldTranslateText("癒しボイス", true)).toBe(true);
  });

  it("preserves known audio, subtitle, and image file extensions", () => {
    expect(splitTrackFilename("01_耳かき.mp3")).toEqual({ stem: "01_耳かき", ext: ".mp3" });
    expect(splitTrackFilename("script.lrc")).toEqual({ stem: "script", ext: ".lrc" });
    expect(splitTrackFilename("Folder Name")).toEqual({ stem: "Folder Name", ext: "" });
  });
});

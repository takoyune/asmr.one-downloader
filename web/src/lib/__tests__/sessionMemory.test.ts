import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearDiscoverState,
  loadCachedTagTranslations,
  loadDiscoverState,
  loadSavedSearchRecipes,
  openDiscoverWithTagFacet,
  saveCachedTagTranslations,
  saveSearchRecipes,
  setWorkVariantFolder,
  getWorkVariantFolder,
} from "../sessionMemory";

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key) {
      store.delete(key);
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: mockStorage },
    configurable: true,
    writable: true,
  });
}

describe("sessionMemory helpers", () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  afterEach(() => {
    clearDiscoverState();
  });

  it("bounds variant folders to 200 LRU entries and normalizes work keys", () => {
    for (let i = 1; i <= 205; i += 1) {
      setWorkVariantFolder(`rj${100000 + i}`, `folder_${i}`);
    }
    expect(getWorkVariantFolder("RJ100001")).toBeNull();
    expect(getWorkVariantFolder("rj100205")).toBe("folder_205");
  });

  it("persists openDiscoverWithTagFacet and saved search recipes cleanly", () => {
    openDiscoverWithTagFacet("耳かき", "Ear Cleaning");
    const state = loadDiscoverState();
    expect(state?.selectedFacets).toEqual([
      { kind: "tag", value: "耳かき", label: "Ear Cleaning", polarity: "include" },
    ]);

    saveSearchRecipes([{ id: "r1", name: "Cozy Sleep", query: "$tagw:睡眠/安眠$ $rate:4.5$" }]);
    expect(loadSavedSearchRecipes()).toHaveLength(1);
    expect(loadSavedSearchRecipes()[0]?.name).toBe("Cozy Sleep");
  });

  it("caches tag translations cleanly within bounds preserving case-sensitive keys", () => {
    saveCachedTagTranslations({
      雌小鬼: "Mesugaki",
      催眠: "Hypnosis",
      asmr: "ASMR",
      Ntr: "NTR",
      "12345": "Numeric Tag",
    });
    expect(loadCachedTagTranslations()).toEqual({
      雌小鬼: "Mesugaki",
      催眠: "Hypnosis",
      asmr: "ASMR",
      Ntr: "NTR",
      "12345": "Numeric Tag",
    });
  });

  it("validates and persists local library tag/cv/circle filter prefs", async () => {
    const { loadLibraryPrefs, saveLibraryPrefs } = await import("../sessionMemory");
    saveLibraryPrefs({
      view: "table",
      sortField: "title",
      sortOrder: "asc",
      favoritesOnly: true,
      filterStatus: "unheard",
      query: "ear",
      selectedTags: ["耳かき", "", "耳かき"],
      excludedTags: ["NTR"],
      selectedCv: "CV1",
      selectedCircle: "CircleA",
      filtersOpen: true,
    });
    const loaded = loadLibraryPrefs();
    expect(loaded.view).toBe("table");
    expect(loaded.selectedTags).toEqual(["耳かき"]);
    expect(loaded.excludedTags).toEqual(["NTR"]);
    expect(loaded.selectedCv).toBe("CV1");
    expect(loaded.selectedCircle).toBe("CircleA");
    expect(loaded.filtersOpen).toBe(true);
  });
});

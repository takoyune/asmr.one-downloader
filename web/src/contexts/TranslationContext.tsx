import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { api, type SettingsData } from "@/lib/api";
import { shouldTranslateText, splitTrackFilename } from "@/lib/cjk";
import { normalizeWorkKey } from "@/lib/format";
import { loadTranslationMemory, saveTranslationMemory } from "@/lib/sessionMemory";
import {
  clearExtensionCache,
  hasExtensionDomMarker,
  openExtensionOptions,
  pingTranslateExtension,
  saveExtensionConfig,
  testExtensionConfig,
  translateTextsViaExtension,
  type ExtensionBridgeStatus,
  type SaveExtensionConfigPayload,
  type TestExtensionConfigPayload,
} from "@/lib/translateBridge";

export type TranslationField = "title" | "circle" | "tags" | "cv" | "tracks";

export interface TranslatableWorkInput {
  rj_id: string;
  title?: string | null;
  circle?: string | null;
  tags?: string[] | null;
  cv?: string[] | null;
  trackNames?: string[] | null;
}

export interface TranslationPrefs {
  targetLang: string;
  cjkOnly: boolean;
  fields: TranslationField[];
  autoPage: boolean;
}

export interface ExtensionConfigTestResult {
  ok: boolean;
  sampleTranslation?: string;
  error?: string;
}

export interface TranslationContextValue {
  extensionStatus: ExtensionBridgeStatus;
  prefs: TranslationPrefs;
  checkExtension: () => Promise<ExtensionBridgeStatus>;
  openExtOptions: () => Promise<boolean>;
  saveExtConfig: (payload: SaveExtensionConfigPayload) => Promise<ExtensionBridgeStatus | null>;
  testExtConfig: (payload: TestExtensionConfigPayload) => Promise<ExtensionConfigTestResult>;
  clearExtCache: () => Promise<boolean>;
  translateAllActive: boolean;
  isTranslatingAll: boolean;
  toggleTranslateAll: (works: TranslatableWorkInput[]) => Promise<void>;
  isWorkTranslated: (rjId: string) => boolean;
  isWorkTranslating: (rjId: string) => boolean;
  toggleWorkTranslation: (work: TranslatableWorkInput) => Promise<void>;
  ensureWorkTranslated: (work: TranslatableWorkInput) => Promise<void>;
  ensureListTranslated: (works: TranslatableWorkInput[]) => Promise<void>;
  getFieldText: (
    rjId: string,
    field: TranslationField,
    original: string,
    opts?: { isFilename?: boolean },
  ) => string;
  navigateToTranslationSettings: () => void;
}

const VALID_FIELDS: readonly TranslationField[] = [
  "title",
  "circle",
  "tags",
  "cv",
  "tracks",
];

const DEFAULT_PREFS: TranslationPrefs = {
  targetLang: "en",
  cjkOnly: true,
  fields: ["title", "circle", "tracks"],
  autoPage: false,
};

const INITIAL_EXTENSION_STATUS: ExtensionBridgeStatus = {
  checked: false,
  checking: true,
  installed: false,
  configured: false,
};

const TranslationContext = createContext<TranslationContextValue | undefined>(undefined);

function isValidTranslationField(value: string): value is TranslationField {
  return (VALID_FIELDS as readonly string[]).includes(value);
}

function settingsToPrefs(data: Partial<SettingsData> | null | undefined): TranslationPrefs {
  const targetLang =
    typeof data?.translate_target_lang === "string" && data.translate_target_lang.trim()
      ? data.translate_target_lang.trim()
      : DEFAULT_PREFS.targetLang;

  const cjkOnly =
    typeof data?.translate_cjk_only === "boolean"
      ? data.translate_cjk_only
      : DEFAULT_PREFS.cjkOnly;

  let fields: TranslationField[] = DEFAULT_PREFS.fields;
  if (Array.isArray(data?.translate_fields)) {
    const deduped: TranslationField[] = [];
    for (const entry of data.translate_fields) {
      if (typeof entry === "string" && isValidTranslationField(entry) && !deduped.includes(entry)) {
        deduped.push(entry);
      }
    }
    fields = deduped;
  }

  const autoPage =
    typeof data?.translate_auto_page === "boolean"
      ? data.translate_auto_page
      : DEFAULT_PREFS.autoPage;

  return {
    targetLang,
    cjkOnly,
    fields,
    autoPage,
  };
}

function resolveEffectiveTarget(
  prefs: TranslationPrefs,
  extensionStatus: ExtensionBridgeStatus,
): string {
  if (prefs.targetLang === "extension") {
    return extensionStatus.defaultTargetLang || "en";
  }
  return prefs.targetLang || "en";
}

function collectWorkStrings(work: TranslatableWorkInput, prefs: TranslationPrefs): string[] {
  const activeFields = new Set<TranslationField>(prefs.fields);
  const collected: string[] = [];

  if (activeFields.has("title") && shouldTranslateText(work.title, prefs.cjkOnly)) {
    collected.push(work.title!.trim());
  }

  if (activeFields.has("circle") && shouldTranslateText(work.circle, prefs.cjkOnly)) {
    collected.push(work.circle!.trim());
  }

  if (activeFields.has("tags") && Array.isArray(work.tags)) {
    for (const tag of work.tags) {
      if (shouldTranslateText(tag, prefs.cjkOnly)) {
        collected.push(tag.trim());
      }
    }
  }

  if (activeFields.has("cv") && Array.isArray(work.cv)) {
    for (const cvName of work.cv) {
      if (shouldTranslateText(cvName, prefs.cjkOnly)) {
        collected.push(cvName.trim());
      }
    }
  }

  if (activeFields.has("tracks") && Array.isArray(work.trackNames)) {
    for (const name of work.trackNames) {
      const { stem } = splitTrackFilename(name);
      if (shouldTranslateText(stem, prefs.cjkOnly)) {
        collected.push(stem);
      }
    }
  }

  return collected;
}

/**
 * Provides global translation preferences, Chrome extension bridge status,
 * deduplicated translation caching, and per-work / page-level toggle controls.
 */
export function TranslationProvider({ children }: { children: ReactNode }) {
  const [, setLocation] = useLocation();
  const initialMemory = useMemo(() => loadTranslationMemory(), []);

  const [extensionStatus, setExtensionStatus] =
    useState<ExtensionBridgeStatus>(INITIAL_EXTENSION_STATUS);
  const [prefs, setPrefs] = useState<TranslationPrefs>(DEFAULT_PREFS);
  const [translateAllActive, setTranslateAllActive] = useState(
    () => initialMemory.translateAllActive,
  );
  const [isTranslatingAll, setIsTranslatingAll] = useState(false);
  const [workOverrides, setWorkOverrides] = useState<Map<string, boolean>>(
    () => new Map(initialMemory.overrides),
  );
  const [loadingWorkIds, setLoadingWorkIds] = useState<Set<string>>(() => new Set());
  const [cacheVersion, setCacheVersion] = useState(0);

  const mountedRef = useRef(true);
  const extensionStatusRef = useRef<ExtensionBridgeStatus>(INITIAL_EXTENSION_STATUS);
  const prefsRef = useRef<TranslationPrefs>(DEFAULT_PREFS);
  const translateAllActiveRef = useRef(initialMemory.translateAllActive);
  const translatingAllLockRef = useRef(false);
  const workOverridesRef = useRef<Map<string, boolean>>(new Map(initialMemory.overrides));
  const hadStoredOverridesOrAllRef = useRef(
    initialMemory.translateAllActive || initialMemory.overrides.length > 0,
  );
  const hasMountedTranslationSyncRef = useRef(false);
  const settingsLoadedRef = useRef(false);
  const initialAutoPageAppliedRef = useRef(false);
  const checkExtensionInFlightRef = useRef<Promise<ExtensionBridgeStatus> | null>(null);
  const translationCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightTextsRef = useRef<Map<string, Promise<void>>>(new Map());
  const loadingCountsRef = useRef<Map<string, number>>(new Map());
  const workMutationTokensRef = useRef<Map<string, number>>(new Map());
  const reportedErrorsRef = useRef<WeakSet<object>>(new WeakSet());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!hasMountedTranslationSyncRef.current) {
      hasMountedTranslationSyncRef.current = true;
      return;
    }
    saveTranslationMemory({
      translateAllActive,
      overrides: Array.from(workOverrides.entries()),
    });
  }, [translateAllActive, workOverrides]);

  const reportTranslationError = useCallback((err: unknown, fallback = "Translation failed") => {
    if (err && typeof err === "object") {
      if (reportedErrorsRef.current.has(err)) {
        return;
      }
      reportedErrorsRef.current.add(err);
    }
    toast.error(err instanceof Error ? err.message : fallback);
  }, []);

  const bumpWorkMutationToken = useCallback((code: string): number => {
    const next = (workMutationTokensRef.current.get(code) ?? 0) + 1;
    workMutationTokensRef.current.set(code, next);
    return next;
  }, []);

  const setSingleWorkOverride = useCallback((code: string, value: boolean | undefined) => {
    const nextMap = new Map(workOverridesRef.current);
    if (value === undefined) {
      nextMap.delete(code);
    } else {
      nextMap.set(code, value);
    }
    workOverridesRef.current = nextMap;
    if (mountedRef.current) {
      setWorkOverrides(nextMap);
    }
  }, []);

  const tryApplyInitialAutoPage = useCallback(() => {
    if (initialAutoPageAppliedRef.current) {
      return;
    }
    if (!settingsLoadedRef.current || !extensionStatusRef.current.checked) {
      return;
    }
    if (hadStoredOverridesOrAllRef.current) {
      initialAutoPageAppliedRef.current = true;
      return;
    }
    if (
      prefsRef.current.autoPage &&
      extensionStatusRef.current.installed &&
      extensionStatusRef.current.configured
    ) {
      initialAutoPageAppliedRef.current = true;
      translateAllActiveRef.current = true;
      setTranslateAllActive(true);
    } else if (extensionStatusRef.current.installed && extensionStatusRef.current.configured) {
      initialAutoPageAppliedRef.current = true;
    }
  }, []);

  const applyPrefs = useCallback((data: Partial<SettingsData> | null | undefined) => {
    const nextPrefs = settingsToPrefs(data);
    prefsRef.current = nextPrefs;
    settingsLoadedRef.current = true;
    setPrefs(nextPrefs);
  }, []);

  const checkExtension = useCallback(async (): Promise<ExtensionBridgeStatus> => {
    if (checkExtensionInFlightRef.current) {
      return checkExtensionInFlightRef.current;
    }

    setExtensionStatus((prev) => {
      const next = { ...prev, checking: true };
      extensionStatusRef.current = next;
      return next;
    });

    const promise = (async () => {
      try {
        const status = await pingTranslateExtension();
        if (mountedRef.current) {
          extensionStatusRef.current = status;
          setExtensionStatus(status);
          tryApplyInitialAutoPage();
        }
        return status;
      } catch (err) {
        const fallback: ExtensionBridgeStatus = {
          checked: true,
          checking: false,
          installed: false,
          configured: false,
          error: err instanceof Error ? err.message : String(err),
        };
        if (mountedRef.current) {
          extensionStatusRef.current = fallback;
          setExtensionStatus(fallback);
        }
        return fallback;
      } finally {
        checkExtensionInFlightRef.current = null;
      }
    })();

    checkExtensionInFlightRef.current = promise;
    return promise;
  }, [tryApplyInitialAutoPage]);

  useEffect(() => {
    let cancelled = false;

    const loadSettings = async () => {
      try {
        const data = await api.getSettings();
        if (cancelled || !mountedRef.current) return;
        applyPrefs(data);
        tryApplyInitialAutoPage();
      } catch {
        // Keep default preferences when settings fetch fails on startup
        if (!cancelled && mountedRef.current) {
          settingsLoadedRef.current = true;
        }
      }
    };

    void loadSettings();
    void checkExtension();

    return () => {
      cancelled = true;
    };
  }, [applyPrefs, checkExtension, tryApplyInitialAutoPage]);

  useEffect(() => {
    const onSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Partial<SettingsData> | undefined>)?.detail;
      if (detail && typeof detail === "object") {
        applyPrefs(detail);
        return;
      }

      void api
        .getSettings()
        .then((data) => {
          if (!mountedRef.current) return;
          applyPrefs(data);
        })
        .catch(() => {
          // Ignore transient settings refresh errors
        });
    };

    window.addEventListener("asmr:settings-updated", onSettingsUpdated);
    return () => {
      window.removeEventListener("asmr:settings-updated", onSettingsUpdated);
    };
  }, [applyPrefs]);

  useEffect(() => {
    const onFocus = () => {
      const current = extensionStatusRef.current;
      if (current.checking || checkExtensionInFlightRef.current) {
        return;
      }
      if (!current.installed || !current.configured) {
        void checkExtension();
      }
    };

    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, [checkExtension]);

  const navigateToTranslationSettings = useCallback(() => {
    setLocation("/settings?tab=translation");
    window.dispatchEvent(new CustomEvent("asmr:open-settings-tab", { detail: "translation" }));
  }, [setLocation]);

  const openExtOptions = useCallback(async (): Promise<boolean> => {
    try {
      await openExtensionOptions();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to open extension options");
      return false;
    }
  }, []);

  const saveExtConfig = useCallback(
    async (payload: SaveExtensionConfigPayload): Promise<ExtensionBridgeStatus | null> => {
      try {
        const status = await saveExtensionConfig(payload);
        if (mountedRef.current) {
          extensionStatusRef.current = status;
          setExtensionStatus(status);
          tryApplyInitialAutoPage();
        }
        return status;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save extension settings");
        return null;
      }
    },
    [tryApplyInitialAutoPage],
  );

  const testExtConfig = useCallback(
    async (payload: TestExtensionConfigPayload): Promise<ExtensionConfigTestResult> => {
      try {
        const res = await testExtensionConfig(payload);
        return {
          ok: true,
          sampleTranslation: res.sampleTranslation,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Connection test failed",
        };
      }
    },
    [],
  );

  const clearExtCache = useCallback(async (): Promise<boolean> => {
    try {
      await clearExtensionCache();
      translationCacheRef.current.clear();
      if (mountedRef.current) {
        setCacheVersion((v) => v + 1);
      }
      await checkExtension();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to clear extension cache");
      return false;
    }
  }, [checkExtension]);

  const ensureExtensionReady = useCallback(async (): Promise<boolean> => {
    let status = extensionStatusRef.current;
    if (
      !status.checked ||
      (status.installed && !status.configured) ||
      (!status.installed && hasExtensionDomMarker())
    ) {
      status = await checkExtension();
    }

    if (!status.installed) {
      toast.error("Translate Web Chrome extension not detected", {
        action: {
          label: "Open Settings",
          onClick: navigateToTranslationSettings,
        },
      });
      return false;
    }

    if (!status.configured) {
      toast.error("Extension API key not configured", {
        action: {
          label: "Open Settings",
          onClick: navigateToTranslationSettings,
        },
      });
      return false;
    }

    return true;
  }, [checkExtension, navigateToTranslationSettings]);

  const adjustLoadingWorkIds = useCallback((workKeys: string[], delta: 1 | -1) => {
    if (workKeys.length === 0) return;

    const counts = loadingCountsRef.current;
    for (const key of workKeys) {
      const nextCount = (counts.get(key) ?? 0) + delta;
      if (nextCount > 0) {
        counts.set(key, nextCount);
      } else {
        counts.delete(key);
      }
    }

    if (mountedRef.current) {
      setLoadingWorkIds(new Set(counts.keys()));
    }
  }, []);

  const translateWorks = useCallback(
    async (
      works: TranslatableWorkInput[],
      opts?: { throwOnError?: boolean },
    ): Promise<void> => {
      const currentExt = extensionStatusRef.current;
      if (!currentExt.installed || !currentExt.configured) {
        return;
      }

      const currentPrefs = prefsRef.current;
      const effectiveTarget = resolveEffectiveTarget(currentPrefs, currentExt);
      const targetArg =
        currentPrefs.targetLang === "extension" ? currentExt.defaultTargetLang : effectiveTarget;

      const toSendSet = new Set<string>();
      const pendingPromises = new Set<Promise<void>>();
      const activeWorkKeys = new Set<string>();

      for (const work of works) {
        const code = normalizeWorkKey(work.rj_id);
        if (!code) continue;

        const strings = collectWorkStrings(work, currentPrefs);
        let workHasPending = false;

        for (const text of strings) {
          const cacheKey = `${effectiveTarget}::${text}`;
          if (translationCacheRef.current.has(cacheKey)) {
            continue;
          }
          workHasPending = true;
          const existingInFlight = inFlightTextsRef.current.get(cacheKey);
          if (existingInFlight) {
            pendingPromises.add(existingInFlight);
          } else {
            toSendSet.add(text);
          }
        }

        if (workHasPending) {
          activeWorkKeys.add(code);
        }
      }

      const toSend = Array.from(toSendSet);
      if (toSend.length === 0 && pendingPromises.size === 0) {
        return;
      }

      const workKeysList = Array.from(activeWorkKeys);
      adjustLoadingWorkIds(workKeysList, 1);

      let batchPromise: Promise<void> | null = null;
      if (toSend.length > 0) {
        batchPromise = (async () => {
          try {
            const result = await translateTextsViaExtension(toSend, targetArg);
            for (let i = 0; i < toSend.length; i += 1) {
              const sourceText = toSend[i];
              const translated = result.translatedTexts[i];
              if (typeof translated === "string" && translated.length > 0) {
                translationCacheRef.current.set(`${effectiveTarget}::${sourceText}`, translated);
              }
            }
            if (mountedRef.current) {
              setCacheVersion((v) => v + 1);
            }
          } catch (err) {
            throw err instanceof Error ? err : new Error(String(err));
          } finally {
            for (const text of toSend) {
              inFlightTextsRef.current.delete(`${effectiveTarget}::${text}`);
            }
          }
        })();

        for (const text of toSend) {
          inFlightTextsRef.current.set(`${effectiveTarget}::${text}`, batchPromise);
        }
      }

      try {
        const waits = Array.from(pendingPromises);
        if (batchPromise) {
          waits.push(batchPromise);
        }
        await Promise.all(waits);
      } catch (err) {
        if (opts?.throwOnError) {
          throw err;
        }
        reportTranslationError(err);
      } finally {
        adjustLoadingWorkIds(workKeysList, -1);
      }
    },
    [adjustLoadingWorkIds, reportTranslationError],
  );

  const isWorkTranslated = useCallback(
    (rjId: string): boolean => {
      const code = normalizeWorkKey(rjId);
      if (!code) return false;
      if (workOverrides.has(code)) {
        return workOverrides.get(code) === true;
      }
      return translateAllActive;
    },
    [translateAllActive, workOverrides],
  );

  const isWorkTranslating = useCallback(
    (rjId: string): boolean => {
      const code = normalizeWorkKey(rjId);
      if (!code) return false;
      return loadingWorkIds.has(code);
    },
    [loadingWorkIds],
  );

  const toggleTranslateAll = useCallback(
    async (works: TranslatableWorkInput[]): Promise<void> => {
      if (translatingAllLockRef.current) {
        return;
      }

      initialAutoPageAppliedRef.current = true;
      const next = !translateAllActiveRef.current;

      if (!next) {
        for (const key of workMutationTokensRef.current.keys()) {
          bumpWorkMutationToken(key);
        }
        const cleared = new Map<string, boolean>();
        workOverridesRef.current = cleared;
        setWorkOverrides(cleared);
        translateAllActiveRef.current = false;
        setTranslateAllActive(false);
        return;
      }

      translatingAllLockRef.current = true;
      setIsTranslatingAll(true);

      try {
        const ready = await ensureExtensionReady();
        if (!ready) {
          return;
        }

        const prevOverrides = workOverridesRef.current;
        const prevTranslateAll = translateAllActiveRef.current;
        for (const key of workMutationTokensRef.current.keys()) {
          bumpWorkMutationToken(key);
        }

        const cleared = new Map<string, boolean>();
        workOverridesRef.current = cleared;
        setWorkOverrides(cleared);
        translateAllActiveRef.current = true;
        setTranslateAllActive(true);

        try {
          await translateWorks(works, { throwOnError: true });
        } catch (err) {
          workOverridesRef.current = prevOverrides;
          translateAllActiveRef.current = prevTranslateAll;
          if (mountedRef.current) {
            setWorkOverrides(prevOverrides);
            setTranslateAllActive(prevTranslateAll);
          }
          reportTranslationError(err);
        }
      } finally {
        translatingAllLockRef.current = false;
        if (mountedRef.current) {
          setIsTranslatingAll(false);
        }
      }
    },
    [bumpWorkMutationToken, ensureExtensionReady, reportTranslationError, translateWorks],
  );

  const toggleWorkTranslation = useCallback(
    async (work: TranslatableWorkInput): Promise<void> => {
      const code = normalizeWorkKey(work.rj_id);
      if (!code) return;

      const currentOverride = workOverridesRef.current.get(code);
      const currentlyTranslated =
        currentOverride !== undefined ? currentOverride : translateAllActiveRef.current;
      const next = !currentlyTranslated;

      if (!next) {
        bumpWorkMutationToken(code);
        setSingleWorkOverride(code, false);
        return;
      }

      const ready = await ensureExtensionReady();
      if (!ready) {
        return;
      }

      const token = bumpWorkMutationToken(code);
      const hadPrevOverride = workOverridesRef.current.has(code);
      const prevOverrideValue = workOverridesRef.current.get(code);

      setSingleWorkOverride(code, true);

      try {
        await translateWorks([work], { throwOnError: true });
      } catch (err) {
        if (workMutationTokensRef.current.get(code) === token) {
          setSingleWorkOverride(
            code,
            hadPrevOverride && prevOverrideValue !== undefined ? prevOverrideValue : undefined,
          );
          reportTranslationError(err);
        }
      }
    },
    [
      bumpWorkMutationToken,
      ensureExtensionReady,
      reportTranslationError,
      setSingleWorkOverride,
      translateWorks,
    ],
  );

  const ensureWorkTranslated = useCallback(
    async (work: TranslatableWorkInput): Promise<void> => {
      const code = normalizeWorkKey(work.rj_id);
      if (!code) return;
      const active = workOverrides.has(code) ? workOverrides.get(code) === true : translateAllActive;
      if (!active) return;
      if (!extensionStatus.installed || !extensionStatus.configured) return;
      await translateWorks([work]);
    },
    [
      extensionStatus.configured,
      extensionStatus.defaultTargetLang,
      extensionStatus.installed,
      prefs,
      translateAllActive,
      translateWorks,
      workOverrides,
    ],
  );

  const ensureListTranslated = useCallback(
    async (works: TranslatableWorkInput[]): Promise<void> => {
      if (!Array.isArray(works) || works.length === 0) return;
      if (!extensionStatus.installed || !extensionStatus.configured) return;

      const targets = works.filter((work) => {
        const code = normalizeWorkKey(work.rj_id);
        if (!code) return false;
        return workOverrides.has(code) ? workOverrides.get(code) === true : translateAllActive;
      });

      if (targets.length === 0) return;
      await translateWorks(targets);
    },
    [
      extensionStatus.configured,
      extensionStatus.defaultTargetLang,
      extensionStatus.installed,
      prefs,
      translateAllActive,
      translateWorks,
      workOverrides,
    ],
  );

  const effectiveTarget = resolveEffectiveTarget(prefs, extensionStatus);

  const getFieldText = useCallback(
    (
      rjId: string,
      field: TranslationField,
      original: string,
      opts?: { isFilename?: boolean },
    ): string => {
      void cacheVersion;
      if (!original) return original;
      if (!isWorkTranslated(rjId) || !prefs.fields.includes(field)) {
        return original;
      }

      if (opts?.isFilename) {
        const { stem, ext } = splitTrackFilename(original);
        const translated = translationCacheRef.current.get(`${effectiveTarget}::${stem}`);
        return translated ? `${translated}${ext}` : original;
      }

      const trimmed = original.trim();
      if (!trimmed) return original;
      const translated = translationCacheRef.current.get(`${effectiveTarget}::${trimmed}`);
      if (!translated) return original;

      const leadingMatch = /^\s*/.exec(original);
      const trailingMatch = /\s*$/.exec(original);
      const leading = leadingMatch ? leadingMatch[0] : "";
      const trailing = trailingMatch ? trailingMatch[0] : "";
      return `${leading}${translated}${trailing}`;
    },
    [cacheVersion, effectiveTarget, isWorkTranslated, prefs.fields],
  );

  const value = useMemo<TranslationContextValue>(
    () => ({
      extensionStatus,
      prefs,
      checkExtension,
      openExtOptions,
      saveExtConfig,
      testExtConfig,
      clearExtCache,
      translateAllActive,
      isTranslatingAll,
      toggleTranslateAll,
      isWorkTranslated,
      isWorkTranslating,
      toggleWorkTranslation,
      ensureWorkTranslated,
      ensureListTranslated,
      getFieldText,
      navigateToTranslationSettings,
    }),
    [
      extensionStatus,
      prefs,
      checkExtension,
      openExtOptions,
      saveExtConfig,
      testExtConfig,
      clearExtCache,
      translateAllActive,
      isTranslatingAll,
      toggleTranslateAll,
      isWorkTranslated,
      isWorkTranslating,
      toggleWorkTranslation,
      ensureWorkTranslated,
      ensureListTranslated,
      getFieldText,
      navigateToTranslationSettings,
    ],
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}

/**
 * Returns the global translation context value. Must be used inside `TranslationProvider`.
 */
export function useTranslation(): TranslationContextValue {
  const ctx = useContext(TranslationContext);
  if (!ctx) {
    throw new Error("useTranslation must be used within a TranslationProvider");
  }
  return ctx;
}

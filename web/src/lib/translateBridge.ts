export type TranslateProvider = "google" | "deepl" | "openai" | "libre";

export interface ExtensionBridgeStatus {
  checked: boolean;
  checking: boolean;
  installed: boolean;
  version?: string;
  provider?: TranslateProvider;
  libreUrl?: string;
  configured: boolean;
  hasKeys?: Record<TranslateProvider, boolean>;
  defaultTargetLang?: string;
  cacheEntries?: number;
  error?: string;
}

export interface SaveExtensionConfigPayload {
  provider: TranslateProvider;
  libreUrl?: string;
  apiKey?: string;
  clearApiKey?: boolean;
}

export interface TestExtensionConfigPayload {
  provider: TranslateProvider;
  libreUrl?: string;
  apiKey?: string;
}

const BRIDGE_CHANNEL = "asmr-translate-web-bridge";
const DIRECTION_TO_EXT = "to-ext";
const DIRECTION_TO_WEB = "to-web";
const MAX_BRIDGE_BATCH_SIZE = 250;
const DEFAULT_PING_TIMEOUT_MS = 800;
const DEFAULT_RPC_TIMEOUT_MS = 10000;
const TRANSLATE_RPC_TIMEOUT_MS = 60000;

const VALID_PROVIDERS: readonly TranslateProvider[] = [
  "google",
  "deepl",
  "openai",
  "libre",
];

let requestCounter = 0;

function createRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  requestCounter += 1;
  return `tw-${Date.now()}-${requestCounter}`;
}

function getSafeWindowOrigin(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const origin = window.location?.origin;
  if (!origin || origin === "null") {
    return null;
  }
  return origin;
}

function isTranslateProvider(value: unknown): value is TranslateProvider {
  return typeof value === "string" && (VALID_PROVIDERS as readonly string[]).includes(value);
}

function parseProviderRecord<T>(
  raw: unknown,
  predicate: (val: unknown) => val is T,
): Record<TranslateProvider, T> | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  for (const key of VALID_PROVIDERS) {
    if (!predicate(obj[key])) {
      return undefined;
    }
  }
  return {
    google: obj.google as T,
    deepl: obj.deepl as T,
    openai: obj.openai as T,
    libre: obj.libre as T,
  };
}

function mapBridgeStatus(raw: unknown): ExtensionBridgeStatus {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const provider = isTranslateProvider(data.provider) ? data.provider : undefined;
  const hasKeys = parseProviderRecord<boolean>(
    data.hasKeys,
    (v): v is boolean => typeof v === "boolean",
  );

  return {
    checked: true,
    checking: false,
    installed: data.installed !== false,
    version: typeof data.version === "string" ? data.version : undefined,
    provider,
    libreUrl: typeof data.libreUrl === "string" ? data.libreUrl : undefined,
    configured: Boolean(data.configured),
    hasKeys,
    defaultTargetLang:
      typeof data.defaultTargetLang === "string" ? data.defaultTargetLang : undefined,
    cacheEntries: typeof data.cacheEntries === "number" ? data.cacheEntries : undefined,
    error: typeof data.error === "string" ? data.error : undefined,
  };
}

function buildExtensionConfigPayload(
  payload: TestExtensionConfigPayload & { clearApiKey?: boolean },
): Record<string, unknown> {
  return {
    provider: payload.provider,
    ...(payload.libreUrl !== undefined ? { libreUrl: payload.libreUrl } : {}),
    ...(payload.apiKey !== undefined ? { apiKey: payload.apiKey } : {}),
    ...(payload.clearApiKey !== undefined ? { clearApiKey: payload.clearApiKey } : {}),
  };
}

function sendBridgeRequest<T = unknown>(
  type: string,
  expectedReplyType: string,
  payload?: Record<string, unknown>,
  timeoutMs = DEFAULT_RPC_TIMEOUT_MS,
): Promise<T> {
  const origin = getSafeWindowOrigin();
  if (!origin) {
    return Promise.reject(new Error("Bridge origin is unavailable"));
  }

  const requestId = createRequestId();

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (settled) {
        return;
      }
      settled = true;
      window.removeEventListener("message", onMessage);
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin === "null" || event.source !== window || event.origin !== origin) {
        return;
      }
      const msg = event.data as Record<string, unknown> | null | undefined;
      if (!msg || typeof msg !== "object") {
        return;
      }
      if (
        msg.channel !== BRIDGE_CHANNEL ||
        msg.direction !== DIRECTION_TO_WEB ||
        msg.requestId !== requestId
      ) {
        return;
      }

      if (msg.ok !== true) {
        cleanup();
        const errMessage =
          typeof msg.error === "string" && msg.error
            ? msg.error
            : `Extension bridge request failed (${type})`;
        reject(new Error(errMessage));
        return;
      }

      if (msg.type !== expectedReplyType) {
        cleanup();
        reject(new Error(`Unexpected bridge reply type: ${String(msg.type)}`));
        return;
      }

      cleanup();
      resolve(msg.data as T);
    };

    window.addEventListener("message", onMessage);
    timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Extension bridge request timed out (${type})`));
    }, timeoutMs);

    try {
      window.postMessage(
        {
          channel: BRIDGE_CHANNEL,
          direction: DIRECTION_TO_EXT,
          requestId,
          type,
          ...(payload !== undefined ? { payload } : {}),
        },
        origin,
      );
    } catch (err) {
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * Checks whether the Translate Web Chrome extension stamped its DOM readiness
 * marker on the document root.
 */
export function hasExtensionDomMarker(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return Boolean(document.documentElement?.dataset.translateWebExt);
}

/**
 * Pings the Translate Web Chrome extension bridge. Never throws when the
 * extension is absent, disabled, or running under an opaque origin.
 */
export async function pingTranslateExtension(
  timeoutMs = DEFAULT_PING_TIMEOUT_MS,
): Promise<ExtensionBridgeStatus> {
  if (!getSafeWindowOrigin()) {
    return {
      checked: true,
      checking: false,
      installed: false,
      configured: false,
    };
  }

  try {
    const data = await sendBridgeRequest<Record<string, unknown>>(
      "TW_PING",
      "TW_PONG",
      undefined,
      timeoutMs,
    );
    return mapBridgeStatus(data);
  } catch (err) {
    const markerPresent = hasExtensionDomMarker();
    return {
      checked: true,
      checking: false,
      installed: false,
      configured: false,
      ...(markerPresent && err instanceof Error ? { error: err.message } : {}),
    };
  }
}

/**
 * Asks the Translate Web extension to open its options page.
 */
export async function openExtensionOptions(): Promise<void> {
  await sendBridgeRequest("TW_OPEN_OPTIONS", "TW_OPTIONS_OPENED");
}

/**
 * Saves provider and optional API key / LibreTranslate URL settings inside the
 * Chrome extension and returns the updated masked bridge status.
 */
export async function saveExtensionConfig(
  payload: SaveExtensionConfigPayload,
): Promise<ExtensionBridgeStatus> {
  const data = await sendBridgeRequest<Record<string, unknown>>(
    "TW_SAVE_EXT_CONFIG",
    "TW_EXT_CONFIG_SAVED",
    buildExtensionConfigPayload(payload),
  );
  return mapBridgeStatus(data);
}

/**
 * Tests live connectivity for the selected provider using either a submitted
 * temporary API key or the key already stored in the Chrome extension.
 */
export async function testExtensionConfig(
  payload: TestExtensionConfigPayload,
): Promise<{ sampleTranslation: string }> {
  const data = await sendBridgeRequest<{ sampleTranslation?: unknown }>(
    "TW_TEST_EXT_CONFIG",
    "TW_EXT_TEST_RESULT",
    buildExtensionConfigPayload(payload),
    TRANSLATE_RPC_TIMEOUT_MS,
  );
  return {
    sampleTranslation:
      typeof data?.sampleTranslation === "string" ? data.sampleTranslation : "",
  };
}

/**
 * Clears the Chrome extension's local translation cache.
 */
export async function clearExtensionCache(): Promise<void> {
  await sendBridgeRequest("TW_CLEAR_CACHE", "TW_CACHE_CLEARED");
}

interface TranslateTextsReply {
  translatedTexts?: unknown;
  detectedSourceLanguage?: unknown;
  provider?: unknown;
}

/**
 * Translates an array of texts via the Chrome extension bridge, deduplicating
 * identical inputs and chunking unique entries to stay under the bridge limit.
 */
export async function translateTextsViaExtension(
  texts: string[],
  targetLang?: string,
  sourceLang = "auto",
): Promise<{
  translatedTexts: string[];
  detectedSourceLanguage?: string;
  provider?: string;
}> {
  if (!Array.isArray(texts) || texts.length === 0) {
    return { translatedTexts: [] };
  }

  const normalized = texts.map((item) => String(item));
  const uniqueTexts: string[] = [];
  const indicesByText = new Map<string, number[]>();

  for (let i = 0; i < normalized.length; i += 1) {
    const text = normalized[i];
    const indices = indicesByText.get(text);
    if (indices) {
      indices.push(i);
    } else {
      indicesByText.set(text, [i]);
      uniqueTexts.push(text);
    }
  }

  const translatedTexts = Array.from({ length: normalized.length }, () => "");
  let detectedSourceLanguage: string | undefined;
  let provider: string | undefined;

  for (let offset = 0; offset < uniqueTexts.length; offset += MAX_BRIDGE_BATCH_SIZE) {
    const chunk = uniqueTexts.slice(offset, offset + MAX_BRIDGE_BATCH_SIZE);
    const reply = await sendBridgeRequest<TranslateTextsReply>(
      "TW_TRANSLATE_TEXTS",
      "TW_TRANSLATE_RESULT",
      {
        texts: chunk,
        ...(targetLang !== undefined ? { targetLang } : {}),
        sourceLang,
      },
      TRANSLATE_RPC_TIMEOUT_MS,
    );

    const chunkTranslations = reply?.translatedTexts;
    if (!Array.isArray(chunkTranslations) || chunkTranslations.length !== chunk.length) {
      throw new Error(
        `Extension returned mismatched translation count (expected ${chunk.length}, got ${
          Array.isArray(chunkTranslations) ? chunkTranslations.length : "non-array"
        })`,
      );
    }

    if (!detectedSourceLanguage && typeof reply.detectedSourceLanguage === "string") {
      detectedSourceLanguage = reply.detectedSourceLanguage;
    }
    if (!provider && typeof reply.provider === "string") {
      provider = reply.provider;
    }

    for (let j = 0; j < chunk.length; j += 1) {
      const sourceText = chunk[j];
      const translated = chunkTranslations[j] == null ? "" : String(chunkTranslations[j]);
      const positions = indicesByText.get(sourceText) ?? [];
      for (const pos of positions) {
        translatedTexts[pos] = translated;
      }
    }
  }

  return {
    translatedTexts,
    ...(detectedSourceLanguage ? { detectedSourceLanguage } : {}),
    ...(provider ? { provider } : {}),
  };
}

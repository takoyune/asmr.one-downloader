import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearch } from "wouter";
import {
  ArrowsClockwise,
  ArrowSquareOut,
  CheckCircle,
  CircleNotch,
  DownloadSimple,
  Eye,
  EyeSlash,
  FloppyDisk,
  Folder,
  Globe,
  HardDrive,
  Key,
  PuzzlePiece,
  Sliders,
  Translate,
  Trash,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/contexts/LocaleContext";
import { useTranslation, type TranslationField } from "@/contexts/TranslationContext";
import { api, ApiError, type SettingsData } from "@/lib/api";
import { SUPPORTED_LOCALES, type I18nKey } from "@/lib/i18n";
import type { TranslateProvider } from "@/lib/translateBridge";

const TRANSLATE_WEB_RELEASES_URL =
  "https://github.com/takoyune/Chrome-Extensions/releases";
const TRANSLATE_WEB_ZIP_URL =
  "https://github.com/takoyune/Chrome-Extensions/releases/latest/download/Translate-Web.zip";

type SettingsTabId =
  | "storage"
  | "download"
  | "network"
  | "languages"
  | "transcoder"
  | "translation";

type NumericSettingKey =
  | "max_concurrent"
  | "segmented_download_threshold_mb"
  | "segmented_download_chunks"
  | "aria2_connections"
  | "aria2_split"
  | "timeout"
  | "bandwidth_limit_mbps"
  | "throttle_limit_mbps"
  | "target_lufs";

const NUMERIC_META: Record<NumericSettingKey, { fallback: number; isInt: boolean }> = {
  max_concurrent: { fallback: 3, isInt: true },
  segmented_download_threshold_mb: { fallback: 50, isInt: true },
  segmented_download_chunks: { fallback: 4, isInt: true },
  aria2_connections: { fallback: 16, isInt: true },
  aria2_split: { fallback: 16, isInt: true },
  timeout: { fallback: 60, isInt: true },
  bandwidth_limit_mbps: { fallback: 0, isInt: false },
  throttle_limit_mbps: { fallback: 2.0, isInt: false },
  target_lufs: { fallback: -16.0, isInt: false },
};

function buildNumberDrafts(data: SettingsData): Record<NumericSettingKey, string> {
  const drafts = {} as Record<NumericSettingKey, string>;
  for (const key of Object.keys(NUMERIC_META) as NumericSettingKey[]) {
    const val = data[key];
    drafts[key] = String(Number.isFinite(val) ? val : NUMERIC_META[key].fallback);
  }
  return drafts;
}

function parseCommittedNumber(raw: string, isInt: boolean, allowTrailingDot = false): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "-" || trimmed === "." || trimmed === "-.") return null;
  if (!allowTrailingDot && trimmed.endsWith(".")) return null;
  if (isInt && !/^-?\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return isInt ? Math.trunc(num) : num;
}

const SETTINGS_TABS: ReadonlyArray<{
  id: SettingsTabId;
  labelKey: I18nKey;
  icon: typeof Folder;
}> = [
  { id: "storage", labelKey: "settings.tabStorage", icon: Folder },
  { id: "download", labelKey: "settings.tabDownload", icon: HardDrive },
  { id: "network", labelKey: "settings.tabNetwork", icon: Globe },
  { id: "languages", labelKey: "settings.tabLanguages", icon: Translate },
  { id: "transcoder", labelKey: "settings.tabTranscoder", icon: Sliders },
  { id: "translation", labelKey: "settings.tabTranslation", icon: PuzzlePiece },
];

const TRANSLATE_PROVIDER_OPTIONS: ReadonlyArray<{ value: TranslateProvider; label: string }> = [
  { value: "google", label: "Google Translate API" },
  { value: "deepl", label: "DeepL API (Free/Pro)" },
  { value: "openai", label: "OpenAI (gpt-4o-mini)" },
  { value: "libre", label: "LibreTranslate" },
];

const TARGET_LANG_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "en", label: "English (en)" },
  { value: "en-US", label: "English US (en-US)" },
  { value: "ja", label: "Japanese / 日本語 (ja)" },
  { value: "zh-CN", label: "Chinese Simplified / 简体中文 (zh-CN)" },
  { value: "zh-TW", label: "Chinese Traditional / 繁體中文 (zh-TW)" },
  { value: "id", label: "Indonesian (id)" },
  { value: "ko", label: "Korean (ko)" },
  { value: "es", label: "Spanish (es)" },
  { value: "fr", label: "French (fr)" },
  { value: "de", label: "German (de)" },
  { value: "vi", label: "Vietnamese (vi)" },
  { value: "th", label: "Thai (th)" },
  { value: "extension", label: "Use Extension Default" },
];

const DEFAULT_TRANSLATE_FIELDS: readonly TranslationField[] = ["title", "circle", "tracks"];

const TRANSLATE_FIELD_OPTIONS: ReadonlyArray<{
  id: TranslationField;
  label: string;
  description: string;
}> = [
  { id: "title", label: "Title", description: "Work titles in search & library" },
  { id: "circle", label: "Circle", description: "Circle / creator names" },
  { id: "tracks", label: "Tracks", description: "Audio track & file stems" },
  { id: "tags", label: "Tags", description: "Work genre & mood tags" },
  { id: "cv", label: "CV", description: "Voice actor names" },
];

function isValidSettingsTabId(value: string | null): value is SettingsTabId {
  return value !== null && SETTINGS_TABS.some((tab) => tab.id === value);
}

function readTabFromSearch(searchStr: string): SettingsTabId | null {
  const raw = new URLSearchParams(searchStr).get("tab");
  return isValidSettingsTabId(raw) ? raw : null;
}

function SettingToggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 p-3.5 rounded-lg border border-hairline bg-[var(--bg)] text-left cursor-pointer hover:border-[var(--accent)]/60 transition-colors"
    >
      <div className="min-w-0">
        <span className="block text-sm font-medium text-[var(--text)]">{label}</span>
        <span className="block text-xs text-[var(--text-muted)] mt-0.5">{description}</span>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "bg-[var(--accent)] border-[var(--accent)]"
            : "bg-surface border-[var(--border)]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked
              ? "translate-x-4 bg-[var(--bg)]"
              : "translate-x-0.5 bg-[var(--text-muted)]"
          }`}
        />
      </span>
    </button>
  );
}

function parseListInput(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function renderTemplatePreview(outputDir: string, template: string): string {
  const sample = {
    rj_id: "RJ01234567",
    title: "Midnight Binaural Studio",
    circle: "Studio Whisper",
  };
  const resolved = (template || "{rj_id} {title}")
    .replaceAll("{rj_id}", sample.rj_id)
    .replaceAll("{title}", sample.title)
    .replaceAll("{circle}", sample.circle);
  const base = (outputDir || "Downloads").replace(/[\\/]+$/, "");
  return `${base}/${resolved}`;
}

export function SettingsPage() {
  const { locale, setLocale, t } = useI18n();
  const searchString = useSearch();
  const {
    extensionStatus,
    checkExtension,
    openExtOptions,
    saveExtConfig,
    testExtConfig,
    clearExtCache,
  } = useTranslation();

  const [activeTab, setActiveTab] = useState<SettingsTabId>(
    () => readTabFromSearch(typeof window !== "undefined" ? window.location.search : "") ?? "storage",
  );
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [numberDrafts, setNumberDrafts] = useState<Record<NumericSettingKey, string>>(() =>
    buildNumberDrafts({} as SettingsData),
  );
  const [audioLangDraft, setAudioLangDraft] = useState("");
  const [tagLangDraft, setTagLangDraft] = useState("");
  const [formatDraft, setFormatDraft] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [extProvider, setExtProvider] = useState<TranslateProvider>(
    () => extensionStatus.provider ?? "google",
  );
  const [extLibreUrl, setExtLibreUrl] = useState<string>(() => extensionStatus.libreUrl ?? "");
  const [extApiKey, setExtApiKey] = useState("");
  const [showExtKey, setShowExtKey] = useState(false);
  const [extTesting, setExtTesting] = useState(false);
  const [extSaving, setExtSaving] = useState(false);
  const [extClearingCache, setExtClearingCache] = useState(false);
  const [extTestMsg, setExtTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const nextTab = readTabFromSearch(searchString);
    if (nextTab) {
      setActiveTab(nextTab);
    }
  }, [searchString]);

  useEffect(() => {
    const onOpenSettingsTab = (event: Event) => {
      const detail = (event as CustomEvent<unknown>)?.detail;
      if (typeof detail === "string" && isValidSettingsTabId(detail)) {
        setActiveTab(detail);
        return;
      }
      const fromUrl = readTabFromSearch(window.location.search);
      if (fromUrl) {
        setActiveTab(fromUrl);
      }
    };

    window.addEventListener("asmr:open-settings-tab", onOpenSettingsTab);
    return () => {
      window.removeEventListener("asmr:open-settings-tab", onOpenSettingsTab);
    };
  }, []);

  useEffect(() => {
    if (extensionStatus.provider) {
      setExtProvider(extensionStatus.provider);
    }
  }, [extensionStatus.provider]);

  useEffect(() => {
    if (extensionStatus.libreUrl !== undefined) {
      setExtLibreUrl(extensionStatus.libreUrl);
    }
  }, [extensionStatus.libreUrl]);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getSettings();
      setSettings(data);
      setNumberDrafts(buildNumberDrafts(data));
      setAudioLangDraft((data.audio_language_priority ?? []).join(", "));
      setTagLangDraft((data.tag_language_priority ?? []).join(", "));
      setFormatDraft((data.format_priority ?? []).join(", "));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateField = <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : null));
  };

  const handleToggleTranslateField = (field: TranslationField) => {
    if (!settings) return;
    const current = Array.isArray(settings.translate_fields)
      ? settings.translate_fields
      : [...DEFAULT_TRANSLATE_FIELDS];
    const exists = current.includes(field);
    if (exists && current.length <= 1) {
      toast.info("At least one translation field must remain selected.");
      return;
    }
    const nextFields = exists
      ? current.filter((item) => item !== field)
      : [...current, field];
    updateField("translate_fields", nextFields);
  };

  const handleExtTest = async () => {
    setExtTesting(true);
    setExtTestMsg(null);
    try {
      const res = await testExtConfig({
        provider: extProvider,
        libreUrl: extLibreUrl.trim() || undefined,
        apiKey: extApiKey.trim() || undefined,
      });
      if (res.ok) {
        setExtTestMsg({
          ok: true,
          text: res.sampleTranslation
            ? `Connected. Sample: "${res.sampleTranslation}"`
            : "Connection test succeeded.",
        });
      } else {
        setExtTestMsg({
          ok: false,
          text: res.error || "Connection test failed.",
        });
      }
    } finally {
      setExtTesting(false);
    }
  };

  const handleExtSave = async () => {
    setExtSaving(true);
    setExtTestMsg(null);
    try {
      const updated = await saveExtConfig({
        provider: extProvider,
        libreUrl: extLibreUrl.trim(),
        apiKey: extApiKey.trim() || undefined,
      });
      if (updated) {
        setExtApiKey("");
        toast.success("Provider and key saved to Chrome extension.");
      }
    } finally {
      setExtSaving(false);
    }
  };

  const handleExtClearKey = async () => {
    setExtSaving(true);
    setExtTestMsg(null);
    try {
      const updated = await saveExtConfig({
        provider: extProvider,
        libreUrl: extLibreUrl.trim(),
        clearApiKey: true,
      });
      if (updated) {
        setExtApiKey("");
        toast.success("Saved API key cleared from Chrome extension.");
      }
    } finally {
      setExtSaving(false);
    }
  };

  const handleClearExtCache = async () => {
    setExtClearingCache(true);
    try {
      const cleared = await clearExtCache();
      if (cleared) {
        toast.success("Extension translation cache cleared.");
      }
    } finally {
      setExtClearingCache(false);
    }
  };

  const handleNumberChange = (key: NumericSettingKey, raw: string) => {
    setNumberDrafts((prev) => ({ ...prev, [key]: raw }));
    const parsed = parseCommittedNumber(raw, NUMERIC_META[key].isInt, false);
    if (parsed !== null) {
      updateField(key, parsed);
    }
  };

  const handleNumberBlur = (key: NumericSettingKey) => {
    const meta = NUMERIC_META[key];
    const parsed = parseCommittedNumber(numberDrafts[key] ?? "", meta.isInt, true);
    if (parsed !== null) {
      updateField(key, parsed);
      setNumberDrafts((prev) => ({ ...prev, [key]: String(parsed) }));
    } else if (settings) {
      const currentVal = settings[key];
      const safe = Number.isFinite(currentVal) ? currentVal : meta.fallback;
      updateField(key, safe);
      setNumberDrafts((prev) => ({ ...prev, [key]: String(safe) }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;

    const resolvedNumbers: Partial<SettingsData> = {};
    for (const key of Object.keys(NUMERIC_META) as NumericSettingKey[]) {
      const meta = NUMERIC_META[key];
      const parsed = parseCommittedNumber(numberDrafts[key] ?? "", meta.isInt, true);
      if (parsed !== null) {
        resolvedNumbers[key] = parsed;
      } else {
        const currentVal = settings[key];
        resolvedNumbers[key] = Number.isFinite(currentVal) ? currentVal : meta.fallback;
      }
    }

    const payload: SettingsData = {
      ...settings,
      ...resolvedNumbers,
      proxy: settings.proxy?.trim() ? settings.proxy.trim() : null,
      dns: settings.dns?.trim() ? settings.dns.trim() : null,
      audio_language_priority: parseListInput(audioLangDraft),
      tag_language_priority: parseListInput(tagLangDraft),
      format_priority: parseListInput(formatDraft),
    };

    setIsSaving(true);
    try {
      const saved = await api.updateSettings(payload);
      setSettings(saved);
      setNumberDrafts(buildNumberDrafts(saved));
      setAudioLangDraft((saved.audio_language_priority ?? []).join(", "));
      setTagLangDraft((saved.tag_language_priority ?? []).join(", "));
      setFormatDraft((saved.format_priority ?? []).join(", "));
      window.dispatchEvent(new CustomEvent("asmr:settings-updated", { detail: saved }));
      toast.success("Settings saved.");
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message);
      } else {
        toast.error("Failed to save settings.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const templatePreview = useMemo(() => {
    if (!settings) return "";
    return renderTemplatePreview(settings.output_dir, settings.dir_template);
  }, [settings]);

  if (isLoading) {
    return (
      <div className="p-8 text-sm font-mono text-[var(--text-muted)]">Loading settings...</div>
    );
  }

  if (!settings) {
    return (
      <div className="p-8 space-y-3">
        <div className="text-sm text-[var(--error)]">Could not load settings.</div>
        <Button type="button" variant="outline" onClick={loadSettings} className="cursor-pointer">
          <ArrowsClockwise size={15} />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-6 md:p-8 overflow-y-auto">
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]">
            {t("settings.title")}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {t("settings.subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadSettings}
            disabled={isSaving}
            className="cursor-pointer"
          >
            <ArrowsClockwise size={15} />
            {t("settings.reload")}
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="cursor-pointer"
          >
            <FloppyDisk size={16} />
            {isSaving ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
      </div>

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Settings Categories"
        className="flex flex-wrap gap-2 mb-6"
      >
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                isActive
                  ? "bg-surface border-[var(--accent)] text-[var(--text)]"
                  : "bg-[var(--bg)] border-hairline text-[var(--text-muted)] hover:bg-surface hover:text-[var(--text)]"
              }`}
            >
              <Icon
                size={15}
                weight={isActive ? "fill" : "regular"}
                className={isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}
              />
              {t(tab.labelKey)}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="max-w-4xl w-full pb-12">
        {/* 1. Storage & Files */}
        {activeTab === "storage" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <h2 className="text-base font-semibold text-[var(--text)]">Storage &amp; Files</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="settings-output-dir"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Output Directory
                </label>
                <Input
                  id="settings-output-dir"
                  value={settings.output_dir || ""}
                  onChange={(e) => updateField("output_dir", e.target.value)}
                  placeholder="Downloads"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-dir-template"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Directory Template
                </label>
                <Input
                  id="settings-dir-template"
                  value={settings.dir_template || ""}
                  onChange={(e) => updateField("dir_template", e.target.value)}
                  placeholder="{rj_id} {title}"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Supported tokens: <code>{"{rj_id}"}</code>, <code>{"{title}"}</code>,{" "}
                  <code>{"{circle}"}</code>
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg border border-hairline bg-[var(--bg)]">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Live Path Preview
              </div>
              <div className="font-mono text-xs text-[var(--accent-cool)] mt-1 break-all">
                {templatePreview}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <SettingToggle
                checked={Boolean(settings.sort_files)}
                onChange={(next) => updateField("sort_files", next)}
                label="Sort Files by Type"
                description="Group downloaded assets into Audio, Images, Text, and Video subfolders"
              />
              <SettingToggle
                checked={Boolean(settings.create_playlist)}
                onChange={(next) => updateField("create_playlist", next)}
                label="Auto-Generate .m3u Playlist"
                description="Create a local playlist file inside each completed work directory"
              />
              <SettingToggle
                checked={Boolean(settings.auto_extract_archives)}
                onChange={(next) => updateField("auto_extract_archives", next)}
                label="Auto-Extract Archives"
                description="Automatically unpack .zip, .rar, and .7z archives with Zip-Slip guards"
              />
              <SettingToggle
                checked={Boolean(settings.tag_audio)}
                onChange={(next) => updateField("tag_audio", next)}
                label="Auto-Tag Audio Files"
                description="Write ID3/Vorbis metadata and embed cover artwork via Mutagen"
              />
            </div>
          </section>
        )}

        {/* 2. Download & Aria2 */}
        {activeTab === "download" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Download Engine &amp; Aria2
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="settings-max-concurrent"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Max Concurrent Downloads (1–20)
                </label>
                <Input
                  id="settings-max-concurrent"
                  type="number"
                  min="1"
                  max="20"
                  value={numberDrafts.max_concurrent}
                  onChange={(e) => handleNumberChange("max_concurrent", e.target.value)}
                  onBlur={() => handleNumberBlur("max_concurrent")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-segmented-threshold"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Segmented Threshold (MB, min 5)
                </label>
                <Input
                  id="settings-segmented-threshold"
                  type="number"
                  min="5"
                  value={numberDrafts.segmented_download_threshold_mb}
                  onChange={(e) =>
                    handleNumberChange("segmented_download_threshold_mb", e.target.value)
                  }
                  onBlur={() => handleNumberBlur("segmented_download_threshold_mb")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-segmented-chunks"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Segmented Chunks (1–16)
                </label>
                <Input
                  id="settings-segmented-chunks"
                  type="number"
                  min="1"
                  max="16"
                  value={numberDrafts.segmented_download_chunks}
                  onChange={(e) =>
                    handleNumberChange("segmented_download_chunks", e.target.value)
                  }
                  onBlur={() => handleNumberBlur("segmented_download_chunks")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>
            </div>

            <SettingToggle
              checked={Boolean(settings.use_aria2)}
              onChange={(next) => updateField("use_aria2", next)}
              label="Enable Aria2 Acceleration"
              description="Route large transfers through aria2c when available on PATH, with automatic aiohttp fallback"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="settings-aria2-connections"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Aria2 Max Connections (1–64)
                </label>
                <Input
                  id="settings-aria2-connections"
                  type="number"
                  min="1"
                  max="64"
                  value={numberDrafts.aria2_connections}
                  disabled={!settings.use_aria2}
                  onChange={(e) => handleNumberChange("aria2_connections", e.target.value)}
                  onBlur={() => handleNumberBlur("aria2_connections")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-aria2-split"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Aria2 Split Count (1–64)
                </label>
                <Input
                  id="settings-aria2-split"
                  type="number"
                  min="1"
                  max="64"
                  value={numberDrafts.aria2_split}
                  disabled={!settings.use_aria2}
                  onChange={(e) => handleNumberChange("aria2_split", e.target.value)}
                  onBlur={() => handleNumberBlur("aria2_split")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-aria2-min-split-size"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Aria2 Min Split Size
                </label>
                <Input
                  id="settings-aria2-min-split-size"
                  value={settings.aria2_min_split_size || ""}
                  disabled={!settings.use_aria2}
                  onChange={(e) => updateField("aria2_min_split_size", e.target.value)}
                  placeholder="1M"
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>
            </div>
          </section>
        )}

        {/* 3. Network & Throttling */}
        {activeTab === "network" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Network &amp; Bandwidth Throttling
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="settings-mirror"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  API Mirror URL
                </label>
                <Input
                  id="settings-mirror"
                  value={settings.mirror || ""}
                  onChange={(e) => updateField("mirror", e.target.value)}
                  placeholder="https://api.asmr.one"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-proxy"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Proxy Server (HTTP / SOCKS5)
                </label>
                <Input
                  id="settings-proxy"
                  value={settings.proxy || ""}
                  onChange={(e) => updateField("proxy", e.target.value)}
                  placeholder="http://127.0.0.1:7890"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-dns"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Custom DNS Resolver
                </label>
                <Input
                  id="settings-dns"
                  value={settings.dns || ""}
                  onChange={(e) => updateField("dns", e.target.value)}
                  placeholder="1.1.1.1 (leave blank for system DNS)"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="settings-timeout"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Request Timeout (sec)
                  </label>
                  <Input
                    id="settings-timeout"
                    type="number"
                    min="1"
                    value={numberDrafts.timeout}
                    onChange={(e) => handleNumberChange("timeout", e.target.value)}
                    onBlur={() => handleNumberBlur("timeout")}
                    className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="settings-bandwidth-limit"
                    className="block text-xs font-medium text-[var(--text)] mb-1.5"
                  >
                    Global Limit (Mbps, 0 = off)
                  </label>
                  <Input
                    id="settings-bandwidth-limit"
                    type="number"
                    min="0"
                    step="0.5"
                    value={numberDrafts.bandwidth_limit_mbps}
                    onChange={(e) => handleNumberChange("bandwidth_limit_mbps", e.target.value)}
                    onBlur={() => handleNumberBlur("bandwidth_limit_mbps")}
                    className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>

            <SettingToggle
              checked={Boolean(settings.throttle_enabled)}
              onChange={(next) => updateField("throttle_enabled", next)}
              label="Scheduled Bandwidth Throttling"
              description="Apply a stricter download speed cap during a daily time window"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="settings-throttle-hours"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Active Throttle Window (HH:MM-HH:MM)
                </label>
                <Input
                  id="settings-throttle-hours"
                  value={settings.throttle_active_hours || ""}
                  disabled={!settings.throttle_enabled}
                  onChange={(e) => updateField("throttle_active_hours", e.target.value)}
                  placeholder="09:00-18:00"
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-throttle-limit"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Scheduled Limit (Mbps)
                </label>
                <Input
                  id="settings-throttle-limit"
                  type="number"
                  min="0"
                  step="0.5"
                  value={numberDrafts.throttle_limit_mbps}
                  disabled={!settings.throttle_enabled}
                  onChange={(e) => handleNumberChange("throttle_limit_mbps", e.target.value)}
                  onBlur={() => handleNumberBlur("throttle_limit_mbps")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>
            </div>
          </section>
        )}

        {/* 4. Languages & Formats */}
        {activeTab === "languages" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div className="p-4 rounded-lg border border-hairline bg-[var(--bg)] space-y-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  {t("settings.uiLanguageTitle")}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {t("settings.uiLanguageDesc")}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SUPPORTED_LOCALES.map((loc) => {
                  const active = locale === loc.code;
                  return (
                    <button
                      key={loc.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLocale(loc.code)}
                      className={`flex flex-col items-start px-3 py-2 rounded-md border text-left cursor-pointer transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                          : "border-hairline bg-surface text-[var(--text)] hover:border-[var(--accent)]/60"
                      }`}
                    >
                      <span className="text-xs font-semibold">{loc.nativeLabel}</span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {loc.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <h2 className="text-base font-semibold text-[var(--text)]">
              {t("settings.langPriorityTitle")}
            </h2>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="settings-audio-lang"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Audio Language Priority
                </label>
                <Input
                  id="settings-audio-lang"
                  value={audioLangDraft}
                  onChange={(e) => setAudioLangDraft(e.target.value)}
                  placeholder="ja-jp, en-us, zh-cn"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Comma-separated locale codes in preference order.
                </p>
              </div>

              <div>
                <label
                  htmlFor="settings-tag-lang"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Tag / Metadata Language Priority
                </label>
                <Input
                  id="settings-tag-lang"
                  value={tagLangDraft}
                  onChange={(e) => setTagLangDraft(e.target.value)}
                  placeholder="ja-jp, en-us, zh-cn"
                  className="bg-[var(--bg)] border-hairline font-mono"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Used when resolving localized titles, circle names, and tags.
                </p>
              </div>

              <div>
                <label
                  htmlFor="settings-format-priority"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Preferred Audio Format Priority
                </label>
                <Input
                  id="settings-format-priority"
                  value={formatDraft}
                  onChange={(e) => setFormatDraft(e.target.value)}
                  placeholder="flac, wav, mp3, m4a, ogg"
                  className="bg-[var(--bg)] border-hairline font-mono lowercase"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Comma-separated extensions prioritized during track selection.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 5. Transcoder Defaults */}
        {activeTab === "transcoder" && (
          <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Post-Download Transcoder Defaults
            </h2>

            <SettingToggle
              checked={Boolean(settings.auto_transcode_enabled)}
              onChange={(next) => updateField("auto_transcode_enabled", next)}
              label="Auto-Transcode Completed Downloads"
              description="Automatically run FFmpeg conversion after a queued work finishes downloading"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="settings-transcode-format"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Default Format
                </label>
                <select
                  id="settings-transcode-format"
                  value={settings.transcode_format || "mp3"}
                  onChange={(e) => updateField("transcode_format", e.target.value)}
                  className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm font-mono text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <option value="mp3">mp3</option>
                  <option value="aac">aac</option>
                  <option value="flac">flac</option>
                  <option value="wav">wav</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="settings-transcode-bitrate"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Default Bitrate
                </label>
                <select
                  id="settings-transcode-bitrate"
                  value={settings.transcode_bitrate || "320k"}
                  disabled={
                    settings.transcode_format === "flac" || settings.transcode_format === "wav"
                  }
                  onChange={(e) => updateField("transcode_bitrate", e.target.value)}
                  className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm font-mono tabular-nums text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="320k">320k</option>
                  <option value="256k">256k</option>
                  <option value="192k">192k</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="settings-target-lufs"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  Default Target LUFS
                </label>
                <Input
                  id="settings-target-lufs"
                  type="number"
                  step="0.5"
                  min="-30"
                  max="-5"
                  value={numberDrafts.target_lufs}
                  onChange={(e) => handleNumberChange("target_lufs", e.target.value)}
                  onBlur={() => handleNumberBlur("target_lufs")}
                  className="bg-[var(--bg)] border-hairline font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <SettingToggle
                checked={Boolean(settings.normalize_loudness)}
                onChange={(next) => updateField("normalize_loudness", next)}
                label="Normalize Loudness (EBU R128)"
                description="Apply loudnorm filter targeting the configured LUFS level"
              />
              <SettingToggle
                checked={Boolean(settings.delete_original_after_transcode)}
                onChange={(next) => updateField("delete_original_after_transcode", next)}
                label="Delete Original After Transcode"
                description="Remove source audio files once transcoded output is verified"
              />
            </div>
          </section>
        )}

        {/* 6. Translation & Extension */}
        {activeTab === "translation" && (
          <div className="space-y-6">
            {/* Section 1: Chrome Extension Status & API Setup */}
            <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text)]">
                    {t("settings.extTitle")}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {t("settings.extDesc")}
                  </p>
                </div>

                {/* Status Badge */}
                {extensionStatus.checking ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-hairline bg-[var(--bg)] text-xs font-mono text-[var(--text-muted)]">
                    <CircleNotch
                      size={14}
                      className="animate-spin motion-reduce:animate-none text-[var(--accent)]"
                    />
                    Checking Chrome extension...
                  </span>
                ) : extensionStatus.installed && extensionStatus.configured ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--success)]/40 bg-[var(--success)]/10 text-xs font-medium text-[var(--success)]">
                    <CheckCircle size={14} weight="fill" />
                    Connected &amp; Ready
                  </span>
                ) : extensionStatus.installed ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent)]/10 text-xs font-medium text-[var(--accent)]">
                    <WarningCircle size={14} weight="fill" />
                    Extension Connected — API Key Required
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs font-medium text-[var(--error)]">
                    <XCircle size={14} weight="fill" />
                    Extension Not Detected in Chrome
                  </span>
                )}
              </div>

              {/* Connected Metadata Summary */}
              {!extensionStatus.checking && extensionStatus.installed && (
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                  {extensionStatus.version && (
                    <span className="px-2 py-0.5 rounded border border-hairline bg-[var(--bg)] text-[var(--text)]">
                      v{extensionStatus.version}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded border border-hairline bg-[var(--bg)] text-[var(--text)]">
                    {(extensionStatus.provider ?? "google").toUpperCase()}
                  </span>
                  {extensionStatus.defaultTargetLang && (
                    <span className="px-2 py-0.5 rounded border border-hairline bg-[var(--bg)]">
                      Default: {extensionStatus.defaultTargetLang}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded border border-hairline bg-[var(--bg)]">
                    {extensionStatus.cacheEntries ?? 0} cached items
                  </span>
                </div>
              )}

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void checkExtension()}
                  disabled={extensionStatus.checking}
                  className="cursor-pointer"
                >
                  <ArrowsClockwise
                    size={15}
                    className={
                      extensionStatus.checking ? "animate-spin motion-reduce:animate-none" : ""
                    }
                  />
                  Re-check Extension
                </Button>

                {!extensionStatus.installed && (
                  <>
                    <a
                      href={TRANSLATE_WEB_ZIP_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[var(--accent)] text-[var(--bg)] text-xs font-medium hover:bg-[var(--accent)]/90 transition-colors cursor-pointer"
                    >
                      <DownloadSimple size={15} weight="bold" />
                      {t("settings.downloadZip")}
                    </a>
                    <a
                      href={TRANSLATE_WEB_RELEASES_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-hairline bg-[var(--surface)] text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                    >
                      {t("settings.githubReleases")}
                      <ArrowSquareOut size={14} />
                    </a>
                  </>
                )}

                {extensionStatus.installed && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void openExtOptions()}
                      className="cursor-pointer"
                    >
                      <ArrowSquareOut size={15} />
                      Open Extension Options
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleClearExtCache()}
                      disabled={extClearingCache}
                      className="cursor-pointer"
                    >
                      <Trash size={15} />
                      {extClearingCache ? "Clearing..." : "Clear Extension Cache"}
                    </Button>
                  </>
                )}
              </div>

              {/* 4-Step Load Unpacked Instructions when not detected */}
              {!extensionStatus.checking && !extensionStatus.installed && (
                <div className="rounded-lg border border-hairline bg-[var(--bg)] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--text)]">
                    Install or Enable Translate Web in Chrome (4 Steps)
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-xs text-[var(--text-muted)]">
                    <li>
                      Download and extract{" "}
                      <a
                        href={TRANSLATE_WEB_ZIP_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--accent)] underline hover:opacity-80"
                      >
                        Translate-Web.zip
                      </a>{" "}
                      from{" "}
                      <a
                        href={TRANSLATE_WEB_RELEASES_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--text)] underline hover:text-[var(--accent)]"
                      >
                        takoyune/Chrome-Extensions
                      </a>{" "}
                      (or skip if you already have the folder).
                    </li>
                    <li>
                      Open <code className="text-[var(--text)]">chrome://extensions</code> in Chrome
                      and enable <strong className="text-[var(--text)]">Developer mode</strong> in
                      the top-right corner.
                    </li>
                    <li>
                      Click <strong className="text-[var(--text)]">Load unpacked</strong>:{" "}
                      <span className="text-[var(--text)]">
                        Select your extracted Translate Web extension folder (the folder containing manifest.json)
                      </span>
                      <span className="block mt-1 text-[11px] text-[var(--text-muted)]">
                        Note: <code className="text-[var(--text)]">localhost</code> and{" "}
                        <code className="text-[var(--text)]">127.0.0.1</code> are always allowed automatically; custom LAN origins can be authorized in Extension Options.
                      </span>
                    </li>
                    <li>
                      Reload this page or click <strong className="text-[var(--text)]">Re-check Extension</strong> above.
                    </li>
                  </ol>
                  {extensionStatus.error && (
                    <p className="text-[11px] font-mono text-[var(--error)] pt-1">
                      Bridge detail: {extensionStatus.error}
                    </p>
                  )}
                </div>
              )}

              {/* Direct Provider & API Key Form (synced to chrome.storage.sync) */}
              {extensionStatus.installed && (
                <div className="pt-4 border-t border-hairline space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
                    <Key size={15} className="text-[var(--accent)]" />
                    Extension Provider &amp; API Key (Synced to Chrome)
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="settings-ext-provider"
                        className="block text-xs font-medium text-[var(--text)] mb-1.5"
                      >
                        Translation Provider
                      </label>
                      <select
                        id="settings-ext-provider"
                        value={extProvider}
                        onChange={(e) => {
                          setExtProvider(e.target.value as TranslateProvider);
                          setExtApiKey("");
                          setExtTestMsg(null);
                        }}
                        className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        {TRANSLATE_PROVIDER_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="settings-ext-api-key"
                        className="block text-xs font-medium text-[var(--text)] mb-1.5"
                      >
                        API Key
                      </label>
                      <div className="relative flex items-center">
                        <Input
                          id="settings-ext-api-key"
                          type={showExtKey ? "text" : "password"}
                          value={extApiKey}
                          onChange={(e) => setExtApiKey(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                            }
                          }}
                          placeholder={
                            extensionStatus.hasKeys?.[extProvider]
                              ? "Leave blank to keep saved key"
                              : "Enter API key..."
                          }
                          autoComplete="off"
                          className="bg-[var(--bg)] border-hairline font-mono pr-9"
                        />
                        <button
                          type="button"
                          onClick={() => setShowExtKey((prev) => !prev)}
                          aria-label={showExtKey ? "Hide API key" : "Show API key"}
                          className="absolute right-2 p-1 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                        >
                          {showExtKey ? <EyeSlash size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1 font-mono">
                        {extensionStatus.hasKeys?.[extProvider]
                          ? "Saved in Chrome storage (leave blank to keep)"
                          : "No API key saved for this provider"}
                      </p>
                    </div>
                  </div>

                  {extProvider === "libre" && (
                    <div>
                      <label
                        htmlFor="settings-ext-libre-url"
                        className="block text-xs font-medium text-[var(--text)] mb-1.5"
                      >
                        LibreTranslate Endpoint URL
                      </label>
                      <Input
                        id="settings-ext-libre-url"
                        type="url"
                        value={extLibreUrl}
                        onChange={(e) => setExtLibreUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                          }
                        }}
                        placeholder="https://libretranslate.com/translate"
                        className="bg-[var(--bg)] border-hairline font-mono"
                      />
                    </div>
                  )}

                  {extTestMsg && (
                    <div
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        extTestMsg.ok
                          ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
                          : "border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]"
                      }`}
                    >
                      {extTestMsg.ok ? (
                        <CheckCircle size={15} weight="fill" className="shrink-0" />
                      ) : (
                        <XCircle size={15} weight="fill" className="shrink-0" />
                      )}
                      <span className="break-all">{extTestMsg.text}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleExtTest()}
                      disabled={extTesting || extSaving}
                      className="cursor-pointer"
                    >
                      {extTesting ? (
                        <CircleNotch size={15} className="animate-spin motion-reduce:animate-none" />
                      ) : (
                        <CheckCircle size={15} />
                      )}
                      {extTesting ? "Testing..." : "Test Connection"}
                    </Button>

                    <Button
                      type="button"
                      onClick={() => void handleExtSave()}
                      disabled={extSaving || extTesting}
                      className="cursor-pointer"
                    >
                      <FloppyDisk size={15} />
                      {extSaving ? "Saving..." : "Save Provider & Key to Extension"}
                    </Button>

                    {extensionStatus.hasKeys?.[extProvider] && (
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => void handleExtClearKey()}
                        disabled={extSaving || extTesting}
                        className="cursor-pointer"
                      >
                        <Trash size={15} />
                        Clear Saved Key
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Section 2: Web App Translation Rules */}
            <section className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  {t("settings.translationRulesTitle")}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Stored with your ASMR Downloader preferences via the Save Settings button above.
                </p>
              </div>

              <div className="max-w-sm">
                <label
                  htmlFor="settings-translate-target-lang"
                  className="block text-xs font-medium text-[var(--text)] mb-1.5"
                >
                  {t("settings.targetLangLabel")}
                </label>
                <select
                  id="settings-translate-target-lang"
                  value={settings.translate_target_lang || "en"}
                  onChange={(e) => updateField("translate_target_lang", e.target.value)}
                  className="h-8 w-full rounded-lg border border-hairline bg-[var(--bg)] px-2.5 text-sm text-[var(--text)] cursor-pointer focus:outline-none focus:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {TARGET_LANG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <SettingToggle
                  checked={Boolean(settings.translate_cjk_only)}
                  onChange={(next) => updateField("translate_cjk_only", next)}
                  label="Only Translate Japanese & Chinese Text"
                  description="Skip strings that already appear to be English or non-CJK"
                />
                <SettingToggle
                  checked={Boolean(settings.translate_auto_page)}
                  onChange={(next) => updateField("translate_auto_page", next)}
                  label="Auto-Translate Pages When Extension Ready"
                  description="Automatically translate visible works on page load when connected"
                />
              </div>

              <div className="space-y-2.5">
                <div>
                  <span className="block text-xs font-medium text-[var(--text)]">
                    Fields to Translate
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                    Recommended defaults: Title, Circle, Tracks. At least one field must remain enabled.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {TRANSLATE_FIELD_OPTIONS.map((field) => {
                    const activeFields = Array.isArray(settings.translate_fields)
                      ? settings.translate_fields
                      : [...DEFAULT_TRANSLATE_FIELDS];
                    const isSelected = activeFields.includes(field.id);
                    return (
                      <button
                        key={field.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleToggleTranslateField(field.id)}
                        className={`flex items-start gap-2.5 p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                          isSelected
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text)]"
                            : "border-hairline bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text)]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            isSelected
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                              : "border-[var(--border)] bg-surface"
                          }`}
                        >
                          {isSelected && <CheckCircle size={12} weight="bold" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-[var(--text)]">
                            {field.label}
                          </span>
                          <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                            {field.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}
      </form>
    </div>
  );
}

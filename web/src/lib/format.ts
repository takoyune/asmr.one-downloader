export type PlaybackRate = 0.75 | 1 | 1.25 | 1.5 | 2;

export const PLAYBACK_RATES: readonly PlaybackRate[] = [0.75, 1, 1.25, 1.5, 2];

export function formatWorkCode(code?: string | number | null): string {
  if (code === undefined || code === null) return "";
  const cleaned = String(code).trim().toUpperCase();
  if (!cleaned) return "";
  if (cleaned.startsWith("RJ") || cleaned.startsWith("VJ") || cleaned.startsWith("BJ")) {
    return cleaned;
  }
  if (/^\d+$/.test(cleaned)) {
    return `RJ${cleaned}`;
  }
  return cleaned;
}

export function normalizeWorkKey(raw: string): string {
  if (typeof raw !== "string") return "";
  return formatWorkCode(raw) || raw.trim().toUpperCase();
}

export function parseCommaList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatBytes(bytes?: number | null, decimals = 1): string {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.max(0, Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k))));
  return `${Number.parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "Unknown date";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    return String(dateStr).slice(0, 10);
  }
  return d.toISOString().slice(0, 10);
}

export function formatPlayerTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

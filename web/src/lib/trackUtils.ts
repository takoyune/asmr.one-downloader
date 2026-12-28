import type { TrackItem as SelectorTrackItem } from "@/components/download/TrackTreeSelector";
import { api, type TrackItem as ApiTrackItem, type WorkFileNode } from "@/lib/api";
import { normalizeWorkKey } from "@/lib/format";

export type StreamQualityMode = "original" | "fast";

export interface PlayerTrack {
  id: string;
  title: string;
  workCode?: string;
  workTitle?: string;
  coverUrl?: string;
  streamUrl: string;
  originalStreamUrl?: string;
  lowQualityStreamUrl?: string;
  lyricsUrl?: string;
  relPath?: string;
  folderPath?: string;
  durationHint?: number;
  source?: "local" | "online";
}

export function toSelectorTracks(items: ApiTrackItem[]): SelectorTrackItem[] {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    type: item.type,
    url: item.url,
    size: item.size,
    save_path: item.save_path,
    level: item.level,
    children: item.children ? toSelectorTracks(item.children) : undefined,
  }));
}

export function collectLeafPaths(items: SelectorTrackItem[], filterType?: "audio"): Set<string> {
  const paths = new Set<string>();
  const walk = (nodes: SelectorTrackItem[]) => {
    for (const node of nodes) {
      if (!node.children || node.children.length === 0) {
        if (node.type !== "folder" && (!filterType || node.type === filterType)) {
          paths.add(node.save_path);
        }
      } else {
        walk(node.children);
      }
    }
  };
  walk(items);
  return paths;
}

export function normalizeRelPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

export function getParentFolderLabel(relPath: string): string | undefined {
  const normalized = normalizeRelPath(relPath);
  const idx = normalized.lastIndexOf("/");
  return idx > 0 ? normalized.slice(0, idx) : undefined;
}

export function flattenTreeByType(
  nodes: WorkFileNode[],
  type: WorkFileNode["type"],
): WorkFileNode[] {
  const result: WorkFileNode[] = [];
  const walk = (list: WorkFileNode[]) => {
    for (const node of list) {
      if (node.type === "folder") {
        if (node.children?.length) {
          walk(node.children);
        }
      } else if (node.type === type) {
        result.push(node);
      }
    }
  };
  walk(nodes);
  return result;
}

export function findMatchingAudioNode(
  nodes: WorkFileNode[],
  savedPath: string,
): WorkFileNode | null {
  const normalizedTarget = normalizeRelPath(savedPath);
  if (!normalizedTarget) return null;

  const audioNodes = nodes.some((node) => node.type === "folder")
    ? flattenTreeByType(nodes, "audio")
    : nodes;

  const exact = audioNodes.find(
    (node) => normalizeRelPath(node.rel_path) === normalizedTarget,
  );
  if (exact) return exact;

  const suffix = audioNodes.find((node) => {
    const rel = normalizeRelPath(node.rel_path);
    return rel.endsWith(`/${normalizedTarget}`) || normalizedTarget.endsWith(`/${rel}`);
  });
  if (suffix) return suffix;

  const targetBase = normalizedTarget.split("/").pop() ?? normalizedTarget;
  return (
    audioNodes.find((node) => {
      const nodeBase = normalizeRelPath(node.rel_path).split("/").pop() || node.name;
      return node.name === targetBase || nodeBase === targetBase;
    }) ?? null
  );
}

export function resolveNodeStreamUrl(
  node: WorkFileNode,
  workCode: string,
  quality: StreamQualityMode = "original",
): { streamUrl: string; originalUrl: string; lowQualityUrl?: string } {
  const originalUrl = node.stream_url
    ? api.getOnlineProxyUrl(node.stream_url)
    : api.getMediaStreamUrl(workCode, node.rel_path);
  const lowQualityUrl = node.low_quality_url
    ? api.getOnlineProxyUrl(node.low_quality_url)
    : undefined;
  const streamUrl =
    node.stream_url && quality === "fast" && lowQualityUrl
      ? lowQualityUrl
      : originalUrl;

  return {
    streamUrl,
    originalUrl,
    ...(lowQualityUrl ? { lowQualityUrl } : {}),
  };
}

export function buildPlayerTracksFromNodes(
  nodes: WorkFileNode[],
  meta: { workCode: string; title: string; coverUrl?: string },
  quality: StreamQualityMode = "original",
): PlayerTrack[] {
  const code = normalizeWorkKey(meta.workCode) || meta.workCode;
  const audioNodes = nodes.some((node) => node.type === "folder")
    ? flattenTreeByType(nodes, "audio")
    : nodes;

  return audioNodes.map((node) => {
    const { streamUrl, originalUrl, lowQualityUrl } = resolveNodeStreamUrl(
      node,
      code,
      quality,
    );
    return {
      id: `${code}:${node.rel_path}`,
      title: node.name || node.title || node.rel_path,
      workCode: code,
      workTitle: meta.title,
      coverUrl: meta.coverUrl || undefined,
      source: node.stream_url ? "online" : "local",
      streamUrl,
      originalStreamUrl: originalUrl,
      lowQualityStreamUrl: lowQualityUrl,
      lyricsUrl: node.lyrics_url ?? undefined,
      relPath: node.rel_path,
      folderPath: getParentFolderLabel(node.rel_path),
      durationHint: node.duration,
    };
  });
}

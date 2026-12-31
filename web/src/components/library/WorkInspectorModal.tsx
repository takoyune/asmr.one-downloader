import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  ArrowsInSimple,
  ArrowsOutSimple,
  CalendarBlank,
  CaretDown,
  CaretRight,
  CircleNotch,
  ClockCounterClockwise,
  CloudArrowDown,
  DownloadSimple,
  Eye,
  EyeSlash,
  File,
  FileAudio,
  FilePdf,
  FileText,
  FilmStrip,
  Folder,
  FolderOpen,
  Globe,
  HardDrive,
  Headphones,
  ImageSquare,
  MagnifyingGlassPlus,
  MicrophoneStage,
  Play,
  Star,
  Subtitles,
  Translate,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { CoverPreviewModal } from "@/components/media/CoverPreviewModal";
import { DLsiteInfoPanel } from "@/components/media/DLsiteInfoPanel";
import { WaveformBars } from "@/components/player/PlayerBar";
import { Button } from "@/components/ui/button";
import { usePlayer } from "@/contexts/PlayerContext";
import { useI18n } from "@/contexts/LocaleContext";
import { useTranslation, type TranslatableWorkInput } from "@/contexts/TranslationContext";
import {
  api,
  ApiError,
  type LibraryItem,
  type PlayHistoryItem,
  type WorkFileCounts,
  type WorkFileNode,
  type WorkFilesResponse,
} from "@/lib/api";
import { resolveWorkTagLabel } from "@/lib/asmrQuery";
import { formatBytes, formatDate, formatWorkCode, parseCommaList } from "@/lib/format";
import {
  formatResumeClock,
  getWorkVariantFolder,
  isResumableHistoryItem,
  loadCachedTagTranslations,
  setWorkVariantFolder,
} from "@/lib/sessionMemory";
import {
  buildPlayerTracksFromNodes,
  findMatchingAudioNode,
  flattenTreeByType,
  getParentFolderLabel,
  normalizeRelPath,
} from "@/lib/trackUtils";

export interface WorkInspectorModalProps {
  work: LibraryItem | null;
  initialPlayHistory?: PlayHistoryItem | null;
  onClose: () => void;
  onFavoriteToggle: (rjId: string, next: boolean) => void;
  onPlayedToggle?: (rjId: string, next: boolean) => void;
  onDeleted?: (rjId: string) => void;
  onTagClick?: (tagName: string, displayLabel?: string) => void;
}

type InspectorCategory = "all" | "audio" | "image" | "video" | "text";

const CATEGORY_TABS: ReadonlyArray<{ id: InspectorCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "audio", label: "Audio" },
  { id: "image", label: "Images" },
  { id: "video", label: "Video" },
  { id: "text", label: "Text / Docs" },
];

function collectTreeTitles(nodes: WorkFileNode[]): string[] {
  const names: string[] = [];
  for (const n of nodes) {
    const label = n.name || n.title;
    if (label) names.push(label);
    if (n.children?.length) names.push(...collectTreeTitles(n.children));
  }
  return names;
}

function filterTreeByCategory(
  nodes: WorkFileNode[],
  category: InspectorCategory,
): WorkFileNode[] {
  if (category === "all") return nodes;
  const filtered: WorkFileNode[] = [];
  for (const node of nodes) {
    if (node.type === "folder") {
      const children = filterTreeByCategory(node.children ?? [], category);
      if (children.length > 0) {
        filtered.push({ ...node, children });
      }
    } else if (node.type === category) {
      filtered.push(node);
    }
  }
  return filtered;
}

function getTotalCount(counts: WorkFileCounts): number {
  return counts.audio + counts.image + counts.video + counts.text + counts.other;
}

function getCategoryCount(counts: WorkFileCounts, category: InspectorCategory): number {
  switch (category) {
    case "all":
      return getTotalCount(counts);
    case "audio":
      return counts.audio;
    case "image":
      return counts.image;
    case "video":
      return counts.video;
    case "text":
      return counts.text;
  }
}

function normalizeFolderKey(path: string | null | undefined): string {
  return (path ?? "").replace(/\\/g, "/").replace(/\/+$/, "");
}

function findFolderAncestry(
  nodes: WorkFileNode[],
  targetRelPath: string,
): WorkFileNode[] {
  const normalizedTarget = normalizeRelPath(targetRelPath);
  for (const node of nodes) {
    if (node.type === "folder") {
      const childPath = findFolderAncestry(node.children ?? [], targetRelPath);
      if (childPath.length > 0) {
        return [node, ...childPath];
      }
      const directChildMatch = (node.children ?? []).some(
        (child) =>
          child.type !== "folder" && normalizeRelPath(child.rel_path) === normalizedTarget,
      );
      if (directChildMatch) {
        return [node];
      }
    }
  }
  return [];
}

function findFolderByKey(
  nodes: WorkFileNode[],
  folderKey: string,
): WorkFileNode | null {
  const normalizedKey = normalizeFolderKey(folderKey);
  if (!normalizedKey) return null;
  for (const node of nodes) {
    if (node.type === "folder") {
      if (normalizeFolderKey(node.rel_path || node.name) === normalizedKey) {
        return node;
      }
      if (node.children?.length) {
        const match = findFolderByKey(node.children, normalizedKey);
        if (match) return match;
      }
    }
  }
  return null;
}

function resolveNodeStreamUrl(workCode: string, node: WorkFileNode): string {
  if (node.stream_url) {
    return api.getOnlineProxyUrl(node.stream_url);
  }
  return api.getMediaStreamUrl(workCode, node.rel_path);
}

function ImageLightboxOverlay({
  images,
  currentIndex,
  workCode,
  onClose,
  onNavigate,
}: {
  images: WorkFileNode[];
  currentIndex: number;
  workCode: string;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}) {
  const [actualSize, setActualSize] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  const activeImage = images[currentIndex];
  const streamUrl = activeImage ? resolveNodeStreamUrl(workCode, activeImage) : "";

  useEffect(() => {
    setDimensions(null);
    setActualSize(false);
  }, [activeImage?.rel_path]);

  if (!activeImage) return null;

  const canNavigate = images.length > 1;
  const handlePrev = () => {
    if (!canNavigate) return;
    onNavigate((currentIndex - 1 + images.length) % images.length);
  };
  const handleNext = () => {
    if (!canNavigate) return;
    onNavigate((currentIndex + 1) % images.length);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Image preview: ${activeImage.name}`}
      className="fixed inset-0 z-[60] flex flex-col bg-[#14171C]/95 backdrop-blur-md text-[#E8E6E1]"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="shrink-0 flex items-center justify-between gap-4 px-5 py-3 border-b border-white/10 bg-[#1C2028]/90"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-3">
          <span className="font-mono text-xs tabular-nums px-2 py-0.5 rounded border border-white/15 bg-[#14171C] text-[var(--accent)] shrink-0">
            {currentIndex + 1} / {images.length}
          </span>
          <span className="text-sm font-medium truncate" title={activeImage.rel_path}>
            {activeImage.name}
          </span>
          {dimensions ? (
            <span className="hidden sm:inline font-mono text-xs tabular-nums text-[#8B8F98] shrink-0">
              {dimensions.width} × {dimensions.height}
            </span>
          ) : null}
          {activeImage.size ? (
            <span className="hidden sm:inline font-mono text-xs tabular-nums text-[#8B8F98] shrink-0">
              {formatBytes(activeImage.size)}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActualSize((prev) => !prev)}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded border border-white/15 bg-[#14171C] text-xs font-medium hover:border-[var(--accent)] cursor-pointer transition-colors"
            title={actualSize ? "Fit to screen" : "View actual size"}
          >
            {actualSize ? <ArrowsInSimple size={14} /> : <ArrowsOutSimple size={14} />}
            <span>{actualSize ? "Fit" : "100%"}</span>
          </button>
          <a
            href={streamUrl}
            download={activeImage.name}
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-white/15 bg-[#14171C] hover:border-[var(--accent)] transition-colors"
            title="Download image"
            aria-label="Download image"
          >
            <DownloadSimple size={15} />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image lightbox"
            title="Close (Esc)"
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-white/15 bg-[#14171C] hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        className={`relative flex-1 min-h-0 flex p-6 ${
          actualSize ? "overflow-auto items-start justify-start" : "overflow-hidden items-center justify-center"
        }`}
      >
        {canNavigate && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous image"
            title="Previous image (Left Arrow)"
            className="fixed left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full border border-white/15 bg-[#1C2028]/90 text-[#E8E6E1] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        <img
          src={streamUrl}
          alt={activeImage.name}
          onClick={(e) => {
            e.stopPropagation();
            setActualSize((prev) => !prev);
          }}
          onLoad={(e) => {
            const target = e.currentTarget;
            setDimensions({
              width: target.naturalWidth,
              height: target.naturalHeight,
            });
          }}
          className={
            actualSize
              ? "max-w-none max-h-none cursor-zoom-out select-none m-auto rounded border border-white/10"
              : "max-w-full max-h-full object-contain cursor-zoom-in select-none rounded border border-white/10"
          }
        />

        {canNavigate && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Next image"
            title="Next image (Right Arrow)"
            className="fixed right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full border border-white/15 bg-[#1C2028]/90 text-[#E8E6E1] flex items-center justify-center hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            <ArrowRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

function VideoPlayerModal({
  file,
  workCode,
  onClose,
}: {
  file: WorkFileNode;
  workCode: string;
  onClose: () => void;
}) {
  const streamUrl = resolveNodeStreamUrl(workCode, file);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    videoRef.current?.focus();
  }, [streamUrl]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Video player: ${file.name}`}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 bg-[#14171C]/85 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.code === "Space") {
          e.stopPropagation();
        }
      }}
    >
      <div
        className="w-full max-w-4xl rounded-xl border border-hairline bg-[var(--surface)] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-[var(--border)] bg-[var(--bg)]/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <FilmStrip size={17} className="text-[var(--accent)] shrink-0" />
            <h3 className="text-sm font-semibold text-[var(--text)] truncate" title={file.rel_path}>
              {file.name}
            </h3>
            {file.size ? (
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)] shrink-0">
                {formatBytes(file.size)}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={streamUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-hairline bg-[var(--surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] transition-colors"
            >
              <ArrowSquareOut size={13} />
              <span>Tab</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video player"
              title="Close (Esc)"
              className="w-8 h-8 rounded border border-hairline bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="bg-[#14171C] p-2 sm:p-4 flex items-center justify-center">
          <video
            ref={videoRef}
            key={streamUrl}
            src={streamUrl}
            controls
            autoPlay
            playsInline
            className="w-full max-h-[72vh] rounded outline-none"
          />
        </div>
      </div>
    </div>
  );
}

function TextDocumentModal({
  file,
  workCode,
  onClose,
}: {
  file: WorkFileNode;
  workCode: string;
  onClose: () => void;
}) {
  const isPdf = (file.ext || "").toLowerCase() === ".pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isTimedSubtitle = [".lrc", ".vtt", ".srt"].includes((file.ext || "").toLowerCase());
  const streamUrl = resolveNodeStreamUrl(workCode, file);

  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(!isPdf);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [monospaceMode, setMonospaceMode] = useState(isTimedSubtitle);

  useEffect(() => {
    if (isPdf) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);

    fetch(streamUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.text();
      })
      .then((text) => {
        setContent(text);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(err instanceof Error ? err.message : "Failed to load document.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isPdf, streamUrl]);

  const lineCount = useMemo(() => (content ? content.split(/\r?\n/).length : 0), [content]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Document viewer: ${file.name}`}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 bg-[#14171C]/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[82vh] rounded-xl border border-hairline bg-[var(--surface)] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-4 px-5 py-3 border-b border-[var(--border)] bg-[var(--bg)]/60">
          <div className="flex items-center gap-2.5 min-w-0">
            {isPdf ? (
              <FilePdf size={17} className="text-[var(--accent)] shrink-0" />
            ) : (
              <FileText size={17} className="text-[var(--accent-cool)] shrink-0" />
            )}
            <h3 className="text-sm font-semibold text-[var(--text)] truncate" title={file.rel_path}>
              {file.name}
            </h3>
            {file.size ? (
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)] shrink-0">
                {formatBytes(file.size)}
              </span>
            ) : null}
            {!isPdf && !loading && !errorMsg ? (
              <span className="hidden sm:inline font-mono text-xs tabular-nums text-[var(--text-muted)] shrink-0">
                {lineCount} lines
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isPdf && (
              <button
                type="button"
                onClick={() => setMonospaceMode((prev) => !prev)}
                className="h-8 px-2.5 rounded border border-hairline bg-[var(--surface)] font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] cursor-pointer transition-colors"
              >
                {monospaceMode ? "Mono" : "Prose"}
              </button>
            )}
            <a
              href={streamUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-hairline bg-[var(--surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] transition-colors"
            >
              <ArrowSquareOut size={13} />
              <span>Open</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document viewer"
              title="Close (Esc)"
              className="w-8 h-8 rounded border border-hairline bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto bg-[var(--bg)]/40 p-4 sm:p-6">
          {isPdf ? (
            <iframe
              src={streamUrl}
              title={file.name}
              className="w-full h-full min-h-[60vh] rounded border border-hairline bg-white"
            />
          ) : loading ? (
            <div className="h-full flex items-center justify-center font-mono text-xs text-[var(--text-muted)]">
              Loading document...
            </div>
          ) : errorMsg ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center">
              <WarningCircle size={24} className="text-[var(--error)]" />
              <p className="text-sm text-[var(--text)]">Failed to load file contents</p>
              <p className="text-xs text-[var(--text-muted)]">{errorMsg}</p>
            </div>
          ) : (
            <pre
              className={`whitespace-pre-wrap break-words text-[var(--text)] max-w-3xl mx-auto ${
                monospaceMode
                  ? "font-mono text-xs leading-6"
                  : "font-sans text-sm leading-relaxed"
              }`}
            >
              {content || "(Empty file)"}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

function ImageGalleryGrid({
  images,
  workCode,
  onSelectImage,
  compareState,
}: {
  images: WorkFileNode[];
  workCode: string;
  onSelectImage: (node: WorkFileNode) => void;
  compareState?: {
    localMatch: { paths: Set<string>; names: Set<string> };
    selectedMissing: Set<string>;
    onToggleMissing: (relPath: string) => void;
  };
}) {
  const { getFieldText } = useTranslation();

  if (images.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-[var(--text-muted)] border border-dashed border-hairline rounded-lg">
        No images found for the current filter.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {images.map((img) => {
        const folderLabel = getParentFolderLabel(img.rel_path);
        const streamUrl = resolveNodeStreamUrl(workCode, img);
        const displayName = getFieldText(workCode, "tracks", img.name, { isFilename: true });
        const normRelPath = normalizeRelPath(img.rel_path);
        const isLocal = compareState
          ? compareState.localMatch.paths.has(normRelPath.toLowerCase()) ||
            compareState.localMatch.names.has((img.name || img.title || "").trim().toLowerCase())
          : false;
        const isMissing = Boolean(compareState && !isLocal);
        const isChecked = Boolean(
          compareState && isMissing && compareState.selectedMissing.has(normRelPath),
        );
        return (
          <div
            key={img.rel_path}
            className={`group relative rounded-lg border bg-[var(--bg)]/60 overflow-hidden transition-colors ${
              isChecked
                ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/60"
                : "border-hairline hover:border-[var(--accent)]"
            }`}
          >
            {compareState ? (
              isMissing ? (
                <label
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--accent)]/70 bg-[#14171C]/90 text-[var(--accent)] uppercase tracking-wider cursor-pointer"
                  title="Missing from local library — check to queue download"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => compareState.onToggleMissing(normRelPath)}
                    aria-label={`Select missing image ${displayName}`}
                    className="accent-[var(--accent)] cursor-pointer"
                  />
                  <span>Missing</span>
                </label>
              ) : (
                <span className="absolute top-2 right-2 z-10 font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--success)]/60 bg-[#14171C]/90 text-[var(--success)] uppercase tracking-wider">
                  Local
                </span>
              )
            ) : null}
            <button
              type="button"
              onClick={() => onSelectImage(img)}
              className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <div className="aspect-[4/3] w-full bg-[var(--bg)] overflow-hidden border-b border-[var(--border)]">
                <img
                  src={streamUrl}
                  alt={img.name}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105 motion-reduce:group-hover:scale-100"
                />
              </div>
              <div className="p-2.5 space-y-0.5">
                <div className="text-xs font-medium text-[var(--text)] truncate" title={displayName}>
                  {displayName}
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  <span className="truncate">{folderLabel || "root"}</span>
                  <span className="shrink-0">{formatBytes(img.size)}</span>
                </div>
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function collectLeafPathsAndNames(nodes: WorkFileNode[]): {
  paths: Set<string>;
  names: Set<string>;
  leaves: WorkFileNode[];
} {
  const paths = new Set<string>();
  const names = new Set<string>();
  const leaves: WorkFileNode[] = [];
  const walk = (list: WorkFileNode[]) => {
    for (const n of list) {
      if (n.type === "folder" || (n.children && n.children.length > 0)) {
        if (n.children) walk(n.children);
      } else {
        leaves.push(n);
        paths.add(normalizeRelPath(n.rel_path).toLowerCase());
        const nm = (n.name || n.title || "").trim().toLowerCase();
        if (nm) names.add(nm);
      }
    }
  };
  walk(nodes);
  return { paths, names, leaves };
}

function filterTreeByMissing(
  nodes: WorkFileNode[],
  localMatch: { paths: Set<string>; names: Set<string> },
): WorkFileNode[] {
  const out: WorkFileNode[] = [];
  for (const n of nodes) {
    if (n.type === "folder") {
      const children = filterTreeByMissing(n.children ?? [], localMatch);
      if (children.length > 0) {
        out.push({ ...n, children });
      }
    } else {
      const pathKey = normalizeRelPath(n.rel_path).toLowerCase();
      const nameKey = (n.name || n.title || "").trim().toLowerCase();
      const isLocal = localMatch.paths.has(pathKey) || localMatch.names.has(nameKey);
      if (!isLocal) out.push(n);
    }
  }
  return out;
}

function FileTreeNodeRow({
  node,
  level,
  workCode,
  activeAudioRelPath,
  isAudioPlaying,
  lastUsedFolder,
  onPlayAudio,
  onPlayFolder,
  onOpenImage,
  onOpenVideo,
  onOpenText,
  compareState,
}: {
  node: WorkFileNode;
  level: number;
  workCode: string;
  activeAudioRelPath: string | null;
  isAudioPlaying: boolean;
  lastUsedFolder: string | null;
  onPlayAudio: (node: WorkFileNode) => void;
  onPlayFolder: (folderNode: WorkFileNode) => void;
  onOpenImage: (node: WorkFileNode) => void;
  onOpenVideo: (node: WorkFileNode) => void;
  onOpenText: (node: WorkFileNode) => void;
  compareState?: {
    localMatch: { paths: Set<string>; names: Set<string> };
    selectedMissing: Set<string>;
    onToggleMissing: (relPath: string) => void;
  };
}) {
  const [expanded, setExpanded] = useState(true);
  const { getFieldText } = useTranslation();
  const isVirtualRoot = node.type === "folder" && node.rel_path === "";
  const displayName = isVirtualRoot
    ? "Root"
    : getFieldText(workCode, "tracks", node.name, {
        isFilename: node.type !== "folder",
      });

  const folderKey =
    node.type === "folder" && !isVirtualRoot
      ? normalizeFolderKey(node.rel_path || node.name)
      : "";
  const normalizedLastUsed = normalizeFolderKey(lastUsedFolder);
  const isLastUsedFolder = Boolean(
    node.type === "folder" && normalizedLastUsed && folderKey && folderKey === normalizedLastUsed,
  );
  const isLastUsedAncestor = Boolean(
    node.type === "folder" &&
      normalizedLastUsed &&
      folderKey &&
      normalizedLastUsed.startsWith(`${folderKey}/`),
  );

  useEffect(() => {
    if (isLastUsedFolder || isLastUsedAncestor) {
      setExpanded(true);
    }
  }, [isLastUsedFolder, isLastUsedAncestor, workCode]);

  if (node.type === "folder") {
    const folderAudioCount = flattenTreeByType(node.children ?? [], "audio").length;
    return (
      <div>
        <div
          style={{ paddingLeft: `${level * 18 + 10}px` }}
          className="w-full flex items-center gap-2 py-1.5 pr-3 rounded-md hover:bg-[var(--bg)]/70 transition-colors"
        >
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
          >
            {expanded ? (
              <CaretDown size={13} className="text-[var(--text-muted)] shrink-0" />
            ) : (
              <CaretRight size={13} className="text-[var(--text-muted)] shrink-0" />
            )}
            <Folder size={15} weight="fill" className="text-[var(--accent)] shrink-0" />
            <span className="text-xs font-medium text-[var(--text)] truncate">{displayName}</span>
          </button>

          {isLastUsedFolder ? (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 font-mono text-[10px] text-[var(--accent)] shrink-0"
              title="Last played folder for this work"
            >
              <ClockCounterClockwise size={11} />
              <span>Last Used</span>
            </span>
          ) : null}

          {folderAudioCount > 0 ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayFolder(node);
              }}
              title="Play this folder (or switch variant folder at current timestamp)"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[10px] font-mono text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--bg)] transition-colors cursor-pointer shrink-0"
            >
              <Play size={10} weight="fill" />
              <span>Play Folder ({folderAudioCount})</span>
            </button>
          ) : null}

          <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)] shrink-0">
            {node.children?.length ?? 0}
          </span>
        </div>

        {expanded && node.children?.length ? (
          <div className="space-y-0.5">
            {node.children.map((child) => (
              <FileTreeNodeRow
                key={`${workCode}:${child.rel_path}`}
                node={child}
                level={level + 1}
                workCode={workCode}
                activeAudioRelPath={activeAudioRelPath}
                isAudioPlaying={isAudioPlaying}
                lastUsedFolder={lastUsedFolder}
                onPlayAudio={onPlayAudio}
                onPlayFolder={onPlayFolder}
                onOpenImage={onOpenImage}
                onOpenVideo={onOpenVideo}
                onOpenText={onOpenText}
                compareState={compareState}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  const isCurrentAudio = node.type === "audio" && activeAudioRelPath === node.rel_path;
  const extBadge = (node.ext || "").replace(/^\./, "").toUpperCase();
  const streamUrl = resolveNodeStreamUrl(workCode, node);
  const normRelPath = normalizeRelPath(node.rel_path);
  const isLocalInCompare = compareState
    ? compareState.localMatch.paths.has(normRelPath.toLowerCase()) ||
      compareState.localMatch.names.has((node.name || node.title || "").trim().toLowerCase())
    : false;
  const isMissingInCompare = Boolean(compareState && !isLocalInCompare);
  const isMissingChecked = Boolean(
    compareState && isMissingInCompare && compareState.selectedMissing.has(normRelPath),
  );

  const handleClick = () => {
    switch (node.type) {
      case "audio":
        onPlayAudio(node);
        break;
      case "image":
        onOpenImage(node);
        break;
      case "video":
        onOpenVideo(node);
        break;
      case "text":
        onOpenText(node);
        break;
      default:
        break;
    }
  };

  const renderIcon = () => {
    if (isCurrentAudio) {
      return <WaveformBars isPlaying={isAudioPlaying} />;
    }
    switch (node.type) {
      case "audio":
        return <FileAudio size={15} className="text-[var(--accent)] shrink-0" />;
      case "image":
        return <ImageSquare size={15} className="text-[var(--accent-cool)] shrink-0" />;
      case "video":
        return <FilmStrip size={15} className="text-[var(--accent)] shrink-0" />;
      case "text":
        return extBadge === "PDF" ? (
          <FilePdf size={15} className="text-[var(--accent)] shrink-0" />
        ) : (
          <FileText size={15} className="text-[var(--accent-cool)] shrink-0" />
        );
      default:
        return <File size={15} className="text-[var(--text-muted)] shrink-0" />;
    }
  };

  if (node.type === "other") {
    return (
      <a
        href={streamUrl}
        download={node.name}
        style={{ paddingLeft: `${level * 18 + 26}px` }}
        className="flex items-center gap-2.5 py-2 pr-3 rounded-md border border-transparent hover:bg-[var(--bg)]/70 transition-colors text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        {renderIcon()}
        <span className="text-xs truncate flex-1" title={node.rel_path}>
          {displayName}
        </span>
        {extBadge ? (
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-hairline bg-[var(--bg)] shrink-0">
            {extBadge}
          </span>
        ) : null}
        <span className="font-mono text-[11px] tabular-nums shrink-0">
          {formatBytes(node.size)}
        </span>
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      style={{ paddingLeft: `${level * 18 + 26}px` }}
      className={`w-full flex items-center gap-2.5 py-2 pr-3 rounded-md border text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
        isCurrentAudio
          ? "border-[var(--accent)]/60 bg-[var(--bg)] text-[var(--text)]"
          : "border-transparent hover:bg-[var(--bg)]/70 text-[var(--text)]"
      }`}
    >
      {renderIcon()}
      <span
        className={`text-xs truncate flex-1 ${isCurrentAudio ? "font-semibold text-[var(--accent)]" : ""}`}
        title={node.rel_path}
      >
        {displayName}
      </span>

      <div className="flex items-center gap-1.5 shrink-0">
        {compareState ? (
          isMissingInCompare ? (
            <label
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent)] uppercase tracking-wider cursor-pointer"
              title="Missing from local library — check to queue download"
            >
              <input
                type="checkbox"
                checked={isMissingChecked}
                onChange={() => compareState.onToggleMissing(normRelPath)}
                aria-label={`Select missing file ${displayName}`}
                className="accent-[var(--accent)] cursor-pointer"
              />
              <span>Missing</span>
            </label>
          ) : (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)] uppercase tracking-wider">
              Local
            </span>
          )
        ) : null}
        {node.has_lyrics ? (
          <span
            className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 text-[var(--accent-cool)]"
            title="Synced lyrics available"
          >
            <Subtitles size={11} />
            LRC
          </span>
        ) : null}
        {extBadge ? (
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-hairline bg-[var(--bg)] text-[var(--text-muted)]">
            {extBadge}
          </span>
        ) : null}
        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)] w-16 text-right">
          {formatBytes(node.size)}
        </span>
      </div>
    </button>
  );
}

export function WorkInspectorModal({
  work,
  initialPlayHistory = null,
  onClose,
  onFavoriteToggle,
  onPlayedToggle,
  onDeleted,
  onTagClick,
}: WorkInspectorModalProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { locale } = useI18n();
  const cachedTagTranslations = useMemo(
    () => loadCachedTagTranslations(locale),
    [work?.rj_id, locale],
  );
  const {
    currentTrack,
    currentTime,
    isPlaying,
    streamQuality,
    setStreamQuality,
    playQueue,
  } = usePlayer();
  const {
    isWorkTranslated,
    isWorkTranslating,
    toggleWorkTranslation,
    ensureWorkTranslated,
    getFieldText,
  } = useTranslation();

  const [tree, setTree] = useState<WorkFileNode[]>([]);
  const [counts, setCounts] = useState<WorkFileCounts>({
    audio: 0,
    image: 0,
    video: 0,
    text: 0,
    other: 0,
  });
  const [isOnlineMode, setIsOnlineMode] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [queueingDownload, setQueueingDownload] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<InspectorCategory>("all");
  const [coverError, setCoverError] = useState(false);
  const [coverPreviewOpen, setCoverPreviewOpen] = useState(false);
  const [dlsitePreviewTarget, setDlsitePreviewTarget] = useState<{ title: string; url: string } | null>(
    null,
  );
  const [favoritePending, setFavoritePending] = useState(false);
  const [playedPending, setPlayedPending] = useState(false);
  const [openingFolder, setOpeningFolder] = useState(false);

  // Sub-viewers & delete confirmation state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeVideo, setActiveVideo] = useState<WorkFileNode | null>(null);
  const [activeTextFile, setActiveTextFile] = useState<WorkFileNode | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteDiskFiles, setDeleteDiskFiles] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareTree, setCompareTree] = useState<WorkFileNode[]>([]);
  const [compareCounts, setCompareCounts] = useState<WorkFileCounts>({
    audio: 0,
    image: 0,
    video: 0,
    text: 0,
    other: 0,
  });
  const [compareMissingOnly, setCompareMissingOnly] = useState(false);
  const [selectedMissing, setSelectedMissing] = useState<Set<string>>(() => new Set());
  const [queueingMissing, setQueueingMissing] = useState(false);
  const [resumeHistory, setResumeHistory] = useState<PlayHistoryItem | null>(
    initialPlayHistory ?? null,
  );
  const [lastUsedFolder, setLastUsedFolder] = useState<string | null>(null);

  const reqIdRef = useRef(0);
  const historyReqIdRef = useRef(0);
  const initialPlayHistoryRef = useRef<PlayHistoryItem | null>(initialPlayHistory);
  initialPlayHistoryRef.current = initialPlayHistory;
  const workCode = work ? formatWorkCode(work.rj_id) : "";
  const preferOnline = Boolean(work && work.source === "online");

  const refreshResumeHistory = useCallback(async (targetCode: string) => {
    const reqId = ++historyReqIdRef.current;
    try {
      const history = await api.getPlayHistory(500);
      if (reqId !== historyReqIdRef.current) return;
      const items = Array.isArray(history.items) ? history.items : [];
      const match =
        items.find((item) => formatWorkCode(item.rj_id) === targetCode) ?? null;
      setResumeHistory(match);
    } catch {
      // Non-fatal: keep initialPlayHistory fallback or null
    }
  }, []);

  const loadFiles = useCallback(
    async (targetCode: string, onlinePreferred: boolean) => {
      const reqId = ++reqIdRef.current;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        let res: WorkFilesResponse;
        if (onlinePreferred) {
          res = await api.getWorkStreamTree(targetCode);
        } else {
          try {
            res = await api.getWorkFiles(targetCode);
          } catch (err) {
            if (
              err instanceof ApiError &&
              (err.code === "not_found" || err.message === "HTTP Error 404")
            ) {
              res = await api.getWorkStreamTree(targetCode);
            } else {
              throw err;
            }
          }
        }
        if (reqId !== reqIdRef.current) return;
        setIsOnlineMode(res.source === "online" || !res.local_path);
        setTree(res.tree ?? []);
        setCounts(
          res.counts ?? {
            audio: 0,
            image: 0,
            video: 0,
            text: 0,
            other: 0,
          },
        );
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        setTree([]);
        setErrorMsg(err instanceof Error ? err.message : "Failed to inspect work files.");
      } finally {
        if (reqId === reqIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [],
  );

  const workRjId = work?.rj_id ?? null;

  useEffect(() => {
    if (!workRjId) {
      historyReqIdRef.current += 1;
      setTree([]);
      setLightboxIndex(null);
      setActiveVideo(null);
      setActiveTextFile(null);
      setDeleteOpen(false);
      setDeleteDiskFiles(false);
      setResumeHistory(null);
      setLastUsedFolder(null);
      return;
    }
    const targetCode = formatWorkCode(workRjId);
    const initialCandidate = initialPlayHistoryRef.current;
    const matchingInitial =
      initialCandidate && formatWorkCode(initialCandidate.rj_id) === targetCode
        ? initialCandidate
        : null;
    setActiveCategory("all");
    setCoverError(false);
    setCoverPreviewOpen(false);
    setLightboxIndex(null);
    setActiveVideo(null);
    setActiveTextFile(null);
    setDeleteOpen(false);
    setDeleteDiskFiles(false);
    setCompareMode(false);
    setCompareError(null);
    setCompareTree([]);
    setCompareMissingOnly(false);
    setSelectedMissing(new Set());
    setIsOnlineMode(preferOnline);
    setResumeHistory(matchingInitial);
    setLastUsedFolder(getWorkVariantFolder(targetCode));
    void loadFiles(targetCode, preferOnline);
    void refreshResumeHistory(targetCode);
  }, [workRjId, preferOnline, loadFiles, refreshResumeHistory]);

  useEffect(() => {
    if (!workCode || !initialPlayHistory) return;
    if (formatWorkCode(initialPlayHistory.rj_id) !== workCode) return;
    setResumeHistory((prev) => prev ?? initialPlayHistory);
  }, [workCode, initialPlayHistory]);

  useEffect(() => {
    if (!workCode) return;
    const handleWorkPlayed = (event: Event) => {
      const detail = (event as CustomEvent<{ rjId?: string; isPlayed?: boolean }>).detail;
      const eventCode = detail?.rjId ? formatWorkCode(detail.rjId) : "";
      if (!eventCode || eventCode === workCode) {
        if (detail?.isPlayed === false) {
          historyReqIdRef.current += 1;
          setResumeHistory(null);
        } else {
          void refreshResumeHistory(workCode);
        }
      }
    };
    window.addEventListener("asmr:work-played", handleWorkPlayed);
    return () => {
      window.removeEventListener("asmr:work-played", handleWorkPlayed);
    };
  }, [workCode, refreshResumeHistory]);

  const activeDisplayTree = compareMode ? compareTree : tree;
  const audioFiles = useMemo(
    () => flattenTreeByType(activeDisplayTree, "audio"),
    [activeDisplayTree],
  );
  const imageFiles = useMemo(
    () => flattenTreeByType(activeDisplayTree, "image"),
    [activeDisplayTree],
  );
  const topLevelFolders = useMemo(
    () => activeDisplayTree.filter((node) => node.type === "folder"),
    [activeDisplayTree],
  );
  const lastUsedFolderNode = useMemo(() => {
    const target = normalizeFolderKey(lastUsedFolder);
    if (!target || topLevelFolders.length <= 1) return null;
    const exactNode =
      findFolderByKey(tree, target) ??
      topLevelFolders.find((folder) => {
        const key = normalizeFolderKey(folder.rel_path || folder.name);
        return key.length > 0 && target.startsWith(`${key}/`);
      }) ??
      null;
    if (!exactNode) return null;
    const hasAudio = flattenTreeByType(exactNode.children ?? [], "audio").length > 0;
    return hasAudio ? exactNode : null;
  }, [tree, topLevelFolders, lastUsedFolder]);
  const localMatch = useMemo(() => collectLeafPathsAndNames(tree), [tree]);
  const onlineCompareStats = useMemo(() => {
    const { leaves } = collectLeafPathsAndNames(compareTree);
    const missingPaths: string[] = [];
    for (const n of leaves) {
      const p = normalizeRelPath(n.rel_path);
      const nm = (n.name || n.title || "").trim().toLowerCase();
      if (!localMatch.paths.has(p.toLowerCase()) && !localMatch.names.has(nm)) {
        missingPaths.push(p);
      }
    }
    return {
      total: leaves.length,
      local: leaves.length - missingPaths.length,
      missingPaths,
    };
  }, [compareTree, localMatch]);

  const loadCompareTree = useCallback(async () => {
    if (!workCode) return;
    setCompareLoading(true);
    setCompareError(null);
    try {
      const res = await api.getWorkStreamTree(workCode);
      const fetchedTree = res.tree ?? [];
      setCompareTree(fetchedTree);
      setCompareCounts(
        res.counts ?? { audio: 0, image: 0, video: 0, text: 0, other: 0 },
      );
      setSelectedMissing(new Set());
    } catch (err) {
      setCompareTree([]);
      setCompareError(err instanceof Error ? err.message : "Failed to fetch online file list.");
    } finally {
      setCompareLoading(false);
    }
  }, [workCode]);

  const handleToggleCompareMode = () => {
    if (compareMode) {
      setCompareMode(false);
      setCompareMissingOnly(false);
      return;
    }
    setCompareMode(true);
    if (compareTree.length === 0) {
      void loadCompareTree();
    }
  };

  const handleToggleMissingPath = useCallback((relPath: string) => {
    setSelectedMissing((prev) => {
      const next = new Set(prev);
      if (next.has(relPath)) next.delete(relPath);
      else next.add(relPath);
      return next;
    });
  }, []);

  const handleQueueMissingFiles = async () => {
    const paths = Array.from(selectedMissing);
    if (paths.length === 0 || queueingMissing) return;
    setQueueingMissing(true);
    try {
      await api.addToQueue([workCode], { [workCode]: paths });
      toast.success(
        `Queued ${paths.length} missing file${paths.length === 1 ? "" : "s"} for ${workCode}.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue missing files.");
    } finally {
      setQueueingMissing(false);
    }
  };

  const activeDisplayCounts = compareMode ? compareCounts : counts;
  const filteredTree = useMemo(() => {
    const byCategory = filterTreeByCategory(activeDisplayTree, activeCategory);
    if (compareMode && compareMissingOnly) {
      return filterTreeByMissing(byCategory, localMatch);
    }
    return byCategory;
  }, [activeDisplayTree, activeCategory, compareMode, compareMissingOnly, localMatch]);
  const rootWrappedNode = useMemo<WorkFileNode | null>(() => {
    if (filteredTree.length === 0) return null;
    return {
      name: "Root",
      title: "Root",
      type: "folder",
      rel_path: "",
      children: filteredTree,
    };
  }, [filteredTree]);
  const translatablePayload = useMemo<TranslatableWorkInput | null>(() => {
    if (!work) return null;
    return {
      rj_id: workCode,
      title: work.title,
      circle: work.circle,
      tags: parseCommaList(work.tags),
      cv: parseCommaList(work.cv),
      trackNames: collectTreeTitles(tree),
    };
  }, [work, workCode, tree]);

  useEffect(() => {
    if (!translatablePayload || isLoading || tree.length === 0) return;
    if (isWorkTranslated(workCode)) {
      void ensureWorkTranslated(translatablePayload);
    }
  }, [
    translatablePayload,
    isLoading,
    tree.length,
    workCode,
    isWorkTranslated,
    ensureWorkTranslated,
  ]);

  // Layered keyboard handling (capture phase so lightbox ArrowLeft/Right don't seek audio)
  useEffect(() => {
    if (!workRjId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex !== null) {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setLightboxIndex(null);
          return;
        }
        if (e.key === "ArrowLeft" && imageFiles.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          setLightboxIndex((prev) =>
            prev === null ? 0 : (prev - 1 + imageFiles.length) % imageFiles.length,
          );
          return;
        }
        if (e.key === "ArrowRight" && imageFiles.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % imageFiles.length));
          return;
        }
        return;
      }

      if (activeVideo !== null) {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setActiveVideo(null);
        } else if (
          e.code === "Space" &&
          (e.target === document.body || e.target === document.documentElement)
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      if (activeTextFile !== null) {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setActiveTextFile(null);
        }
        return;
      }

      if (coverPreviewOpen || dlsitePreviewTarget !== null) {
        return;
      }

      if (deleteOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (!isDeleting) setDeleteOpen(false);
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, [
    workRjId,
    coverPreviewOpen,
    dlsitePreviewTarget,
    lightboxIndex,
    imageFiles.length,
    activeVideo,
    activeTextFile,
    deleteOpen,
    isDeleting,
    onClose,
  ]);

  if (!work) return null;

  const cvList = parseCommaList(work.cv);
  const tagList = parseCommaList(work.tags);
  const showCover = Boolean(work.cover_url) && !coverError;

  const trackMeta = {
    workCode,
    title: work.title,
    coverUrl: work.cover_url || undefined,
  };

  const buildAudioQueue = () =>
    buildPlayerTracksFromNodes(audioFiles, trackMeta, streamQuality);

  const handlePlayAllAudio = () => {
    const tracks = buildAudioQueue();
    if (tracks.length === 0) {
      toast.info("No playable audio tracks found in this work.");
      return;
    }
    playQueue(tracks, 0);
    toast.success(`Queued ${tracks.length} audio track${tracks.length === 1 ? "" : "s"}.`);
  };

  const handlePlayFolder = (folderNode: WorkFileNode) => {
    const folderAudioNodes = flattenTreeByType(folderNode.children ?? [], "audio");
    if (folderAudioNodes.length === 0) {
      toast.info("No playable audio tracks in this folder.");
      return;
    }
    const isVirtualRoot = folderNode.rel_path === "";
    const folderKey = !isVirtualRoot
      ? normalizeFolderKey(folderNode.rel_path || folderNode.name)
      : "";
    if (folderKey) {
      setWorkVariantFolder(workCode, folderKey);
      setLastUsedFolder(folderKey);
    }
    const tracks = buildPlayerTracksFromNodes(folderAudioNodes, trackMeta, streamQuality);
    let targetIdx = 0;
    const preserveTimestamp =
      currentTrack?.workCode === workCode && currentTime > 1 ? currentTime : 0;
    if (currentTrack?.workCode === workCode && currentTrack.relPath) {
      const currentNameStem = currentTrack.title.replace(/\.[^.]+$/, "").toLowerCase();
      const matchedIdx = folderAudioNodes.findIndex(
        (n) => n.name.replace(/\.[^.]+$/, "").toLowerCase() === currentNameStem,
      );
      if (matchedIdx >= 0) {
        targetIdx = matchedIdx;
      }
    }
    playQueue(tracks, targetIdx, preserveTimestamp > 1 ? preserveTimestamp : undefined);
    if (preserveTimestamp > 1) {
      toast.success(`Switched to folder "${folderNode.name}" at current timestamp.`);
    } else {
      toast.success(
        `Playing folder "${folderNode.name}" (${tracks.length} track${tracks.length === 1 ? "" : "s"}).`,
      );
    }
  };

  const handleQueueOnlineDownload = async () => {
    if (queueingDownload) return;
    setQueueingDownload(true);
    try {
      await api.addToQueue([workCode]);
      toast.success(`Added ${workCode} to download queue.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue download.");
    } finally {
      setQueueingDownload(false);
    }
  };

  const handlePlayAudioNode = (node: WorkFileNode) => {
    const folderKey = normalizeFolderKey(getParentFolderLabel(node.rel_path));
    if (folderKey) {
      setWorkVariantFolder(workCode, folderKey);
      setLastUsedFolder(folderKey);
    }
    const tracks = buildAudioQueue();
    const idx = audioFiles.findIndex((item) => item.rel_path === node.rel_path);
    playQueue(tracks, idx >= 0 ? idx : 0);
  };

  const handleResumeHere = () => {
    if (!resumeHistory || !isResumableHistoryItem(resumeHistory)) return;
    if (audioFiles.length === 0) {
      toast.info("No playable audio tracks found in this work.");
      return;
    }

    const matchedNode = findMatchingAudioNode(audioFiles, resumeHistory.track_path);
    if (!matchedNode) {
      const tracks = buildAudioQueue();
      playQueue(tracks, 0, resumeHistory.position_sec);
      toast.success(
        `Resuming ${workCode} at ${formatResumeClock(resumeHistory.position_sec)}.`,
      );
      return;
    }

    const ancestry = findFolderAncestry(tree, matchedNode.rel_path);
    const normalizedLastUsed = normalizeFolderKey(lastUsedFolder);
    const preferredFolder =
      (normalizedLastUsed
        ? ancestry.find(
            (folder) =>
              normalizeFolderKey(folder.rel_path || folder.name) === normalizedLastUsed,
          )
        : undefined) ?? ancestry[0];

    let queueNodes = audioFiles;
    if (preferredFolder) {
      const folderAudio = flattenTreeByType(preferredFolder.children ?? [], "audio");
      if (folderAudio.length > 0) {
        queueNodes = folderAudio;
        const folderKey = normalizeFolderKey(preferredFolder.rel_path || preferredFolder.name);
        if (folderKey) {
          setWorkVariantFolder(workCode, folderKey);
          setLastUsedFolder(folderKey);
        }
      }
    }

    const tracks = buildPlayerTracksFromNodes(queueNodes, trackMeta, streamQuality);
    const idx = queueNodes.findIndex((item) => item.rel_path === matchedNode.rel_path);
    playQueue(tracks, idx >= 0 ? idx : 0, resumeHistory.position_sec);
    toast.success(
      `Resuming "${matchedNode.name}" at ${formatResumeClock(resumeHistory.position_sec)}.`,
    );
  };

  const handleOpenImageNode = (node: WorkFileNode) => {
    const idx = imageFiles.findIndex((item) => item.rel_path === node.rel_path);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const handleToggleFavorite = async () => {
    if (favoritePending) return;
    const nextFav = !work.is_favorite;
    setFavoritePending(true);
    try {
      if (nextFav) {
        await api.addFavorite(workCode);
        toast.success(`Added ${workCode} to Favorites.`);
      } else {
        await api.removeFavorite(workCode);
        toast.success(`Removed ${workCode} from Favorites.`);
      }
      onFavoriteToggle(work.rj_id, nextFav);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update favorite status.");
    } finally {
      setFavoritePending(false);
    }
  };

  const handleTogglePlayed = async () => {
    if (playedPending) return;
    const nextPlayed = !work.is_played;
    setPlayedPending(true);
    try {
      if (nextPlayed) {
        await api.savePlayHistory({
          rj_id: workCode,
          title: work.title,
          cover_url: work.cover_url || "",
          track_path: "",
          track_title: "Marked as heard",
          position_sec: 0,
        });
        toast.success(`Marked ${workCode} as Heard / Played.`);
      } else {
        await api.removePlayHistory(workCode);
        toast.success(`Marked ${workCode} as Unplayed.`);
      }
      onPlayedToggle?.(work.rj_id, nextPlayed);
      window.dispatchEvent(
        new CustomEvent("asmr:work-played", {
          detail: { rjId: workCode, isPlayed: nextPlayed },
        }),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update played status.");
    } finally {
      setPlayedPending(false);
    }
  };

  const handleOpenFolder = async () => {
    if (openingFolder) return;
    setOpeningFolder(true);
    try {
      await api.openWorkFolder(workCode);
      toast.success(`Opened folder for ${workCode}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to open local folder.");
    } finally {
      setOpeningFolder(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await api.deleteLocalWork(workCode, deleteDiskFiles);
      toast.success(
        deleteDiskFiles
          ? `Removed ${workCode} and deleted local files.`
          : `Removed ${workCode} from library.`,
      );
      setDeleteOpen(false);
      onDeleted?.(work.rj_id);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove work.");
    } finally {
      setIsDeleting(false);
    }
  };

  const activeAudioRelPath =
    currentTrack?.workCode === workCode ? (currentTrack.relPath ?? null) : null;
  const isAlreadyAtResumePoint = Boolean(
    resumeHistory &&
      currentTrack?.workCode === workCode &&
      currentTrack?.relPath &&
      resumeHistory.track_path &&
      normalizeRelPath(currentTrack.relPath) === normalizeRelPath(resumeHistory.track_path) &&
      Math.abs(currentTime - resumeHistory.position_sec) < 10,
  );
  const showResumeBanner = Boolean(
    resumeHistory && isResumableHistoryItem(resumeHistory) && !isAlreadyAtResumePoint,
  );

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Work Inspector: ${work.title}`}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#14171C]/75 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="w-full max-w-5xl h-[min(860px,92vh)] rounded-xl border border-hairline bg-[var(--surface)] shadow-2xl overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Editorial Metadata Header */}
          <header className="shrink-0 border-b border-[var(--border)] bg-[var(--bg)]/55 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-5">
              {/* Cover Artwork (click to enlarge preview) */}
              <div className="w-28 sm:w-36 aspect-[3/4] shrink-0 rounded-lg border border-hairline bg-[var(--bg)] overflow-hidden self-start">
                {showCover ? (
                  <button
                    type="button"
                    onClick={() => setCoverPreviewOpen(true)}
                    aria-label={`Enlarge cover for ${workCode}`}
                    title="Click to enlarge cover image"
                    className="relative group w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <img
                      src={work.cover_url}
                      alt={work.title}
                      onError={() => setCoverError(true)}
                      className={`w-full h-full object-cover transition-[filter,transform] motion-reduce:transition-none ${
                        privacyBlur
                          ? "blur-lg scale-105 motion-reduce:scale-100"
                          : "group-hover:scale-105 motion-reduce:group-hover:scale-100"
                      }`}
                    />
                    <span className="absolute bottom-2 right-2 w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                      <MagnifyingGlassPlus size={14} />
                    </span>
                  </button>
                ) : (
                  <NoCoverArtwork className="w-full h-full" label="" />
                )}
              </div>

              {/* Metadata & Actions */}
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                        {workCode}
                      </span>
                      {isOnlineMode ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 font-mono text-xs text-[var(--accent-cool)]">
                          <Globe size={12} />
                          Online Stream
                        </span>
                      ) : null}
                      {work.rating && work.rating > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-hairline bg-[var(--surface)] font-mono text-xs tabular-nums text-[var(--text)]">
                          <Star size={12} weight="fill" className="text-[var(--accent)]" />
                          {work.rating.toFixed(2)}
                        </span>
                      ) : null}
                      {!isOnlineMode && work.size_bytes > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                          <HardDrive size={12} />
                          {formatBytes(work.size_bytes)}
                        </span>
                      ) : null}
                      {work.downloaded_at ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                          <CalendarBlank size={12} />
                          {formatDate(work.downloaded_at)}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPrivacyBlur((prev) => !prev)}
                        aria-label={privacyBlur ? "Disable privacy blur" : "Enable privacy blur"}
                        title={privacyBlur ? "Disable privacy blur" : "Privacy / Safe blur mode"}
                        className={`w-8 h-8 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
                          privacyBlur
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                            : "border-hairline bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {privacyBlur ? <EyeSlash size={15} /> : <Eye size={15} />}
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close inspector"
                        title="Close (Esc)"
                        className="w-8 h-8 rounded-md border border-hairline bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>

                  <h2
                    className={`font-display text-lg sm:text-xl font-semibold leading-snug text-[var(--text)] transition-[filter] motion-reduce:transition-none ${
                      privacyBlur ? "blur-sm select-none" : ""
                    }`}
                  >
                    {getFieldText(workCode, "title", work.title)}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text)]/90">
                      {work.circle
                        ? getFieldText(workCode, "circle", work.circle)
                        : "Unknown Circle"}
                    </span>
                    {cvList.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MicrophoneStage size={13} className="text-[var(--accent-cool)] shrink-0" />
                        <span>
                          {cvList.map((cvName) => getFieldText(workCode, "cv", cvName)).join(", ")}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  {tagList.length > 0 ? (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {tagList.slice(0, 10).map((tag, idx) => {
                        const { queryName, displayLabel } = resolveWorkTagLabel(
                          tag,
                          work.tag_items?.[idx],
                          getFieldText(workCode, "tags", tag),
                          cachedTagTranslations,
                          undefined,
                          locale,
                        );
                        if (onTagClick) {
                          return (
                            <button
                              key={`${queryName}-${idx}`}
                              type="button"
                              onClick={() =>
                                onTagClick(
                                  queryName,
                                  displayLabel !== queryName ? displayLabel : undefined,
                                )
                              }
                              title={`Search Discover for tag "${displayLabel}"`}
                              className="px-2 py-0.5 rounded border border-hairline bg-[var(--surface)] text-[11px] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                            >
                              {displayLabel}
                            </button>
                          );
                        }
                        return (
                          <span
                            key={`${queryName}-${idx}`}
                            className="px-2 py-0.5 rounded border border-hairline bg-[var(--surface)] text-[11px] text-[var(--text-muted)]"
                          >
                            {displayLabel}
                          </span>
                        );
                      })}
                      {tagList.length > 10 ? (
                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                          +{tagList.length - 10}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  {work.local_path ? (
                    <div
                      className="font-mono text-[11px] text-[var(--text-muted)] truncate pt-0.5"
                      title={work.local_path}
                    >
                      {work.local_path}
                    </div>
                  ) : null}
                </div>

                <DLsiteInfoPanel
                  workCode={workCode}
                  onPreviewImage={(url, label) => setDlsitePreviewTarget({ title: label, url })}
                />

                {/* Action Strip */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handlePlayAllAudio}
                    disabled={audioFiles.length === 0 || isLoading}
                    className="bg-[var(--accent)] text-[var(--bg)] hover:bg-[var(--accent)]/90 cursor-pointer"
                  >
                    <Play size={14} weight="fill" className="mr-1" />
                    Play All Audio ({audioFiles.length})
                  </Button>

                  {lastUsedFolderNode ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePlayFolder(lastUsedFolderNode)}
                      disabled={isLoading}
                      title={`Play last used folder: ${lastUsedFolderNode.rel_path || lastUsedFolderNode.name}`}
                      className="cursor-pointer border-[var(--accent)]/45 bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/20"
                    >
                      <ClockCounterClockwise size={14} className="mr-1" />
                      Play Last Folder
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleToggleFavorite}
                    disabled={favoritePending}
                    aria-pressed={Boolean(work.is_favorite)}
                    className={`cursor-pointer border-hairline ${
                      work.is_favorite
                        ? "text-[var(--accent)] border-[var(--accent)]/50 bg-[var(--accent)]/10"
                        : "text-[var(--text)] bg-[var(--surface)]"
                    }`}
                  >
                    <Star
                      size={14}
                      weight={work.is_favorite ? "fill" : "regular"}
                      className={`mr-1 ${work.is_favorite ? "text-[var(--accent)]" : ""}`}
                    />
                    {work.is_favorite ? "Favorited" : "Favorite"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTogglePlayed}
                    disabled={playedPending}
                    aria-pressed={Boolean(work.is_played)}
                    className={`cursor-pointer border-hairline ${
                      work.is_played
                        ? "text-[var(--success)] border-[var(--success)]/50 bg-[var(--success)]/10"
                        : "text-[var(--text)] bg-[var(--surface)]"
                    }`}
                  >
                    <Headphones
                      size={14}
                      weight={work.is_played ? "fill" : "regular"}
                      className={`mr-1 ${work.is_played ? "text-[var(--success)]" : ""}`}
                    />
                    {work.is_played ? "Heard" : "Mark Heard"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (translatablePayload) {
                        void toggleWorkTranslation(translatablePayload);
                      }
                    }}
                    disabled={isWorkTranslating(workCode)}
                    aria-pressed={isWorkTranslated(workCode)}
                    className={`cursor-pointer border-hairline ${
                      isWorkTranslated(workCode)
                        ? "text-[var(--accent)] border-[var(--accent)]/50 bg-[var(--accent)]/10"
                        : "text-[var(--text)] bg-[var(--surface)]"
                    }`}
                  >
                    {isWorkTranslating(workCode) ? (
                      <CircleNotch
                        size={14}
                        className={`mr-1 ${shouldReduceMotion ? "" : "animate-spin"}`}
                      />
                    ) : (
                      <Translate
                        size={14}
                        weight={isWorkTranslated(workCode) ? "fill" : "regular"}
                        className={`mr-1 ${isWorkTranslated(workCode) ? "text-[var(--accent)]" : ""}`}
                      />
                    )}
                    {isWorkTranslating(workCode)
                      ? "Translating..."
                      : isWorkTranslated(workCode)
                        ? "Original"
                        : "Translate"}
                  </Button>

                  {isOnlineMode ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setStreamQuality(
                            streamQuality === "original" ? "fast" : "original",
                          )
                        }
                        className="cursor-pointer border-hairline bg-[var(--surface)] text-[var(--text)] font-mono text-xs"
                        title="Toggle stream quality between Original lossless and Fast M4A"
                      >
                        Quality: {streamQuality === "fast" ? "Fast M4A" : "Original"}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleQueueOnlineDownload()}
                        disabled={queueingDownload}
                        className="ml-auto cursor-pointer border-hairline bg-[var(--surface)] text-[var(--accent-cool)] hover:border-[var(--accent-cool)]/60"
                      >
                        <CloudArrowDown size={14} className="mr-1" />
                        {queueingDownload ? "Queueing..." : "Queue Download"}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleOpenFolder}
                        disabled={openingFolder}
                        className="cursor-pointer border-hairline bg-[var(--surface)] text-[var(--text)]"
                      >
                        <FolderOpen size={14} className="mr-1" />
                        Open Folder
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleToggleCompareMode}
                        className={`cursor-pointer border-hairline ${
                          compareMode
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25"
                            : "bg-[var(--surface)] text-[var(--accent-cool)] hover:border-[var(--accent-cool)]/60"
                        }`}
                        title="Compare local files with the online folder tree"
                      >
                        <Globe size={14} className="mr-1" />
                        {compareMode ? "Back to Local" : "Compare Online"}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteOpen(true)}
                        className="ml-auto cursor-pointer border-hairline bg-[var(--surface)] text-[var(--error)] hover:border-[var(--error)]/60 hover:bg-[var(--error)]/10"
                      >
                        <Trash size={14} className="mr-1" />
                        Remove from Library
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Resume Banner */}
          {showResumeBanner && resumeHistory ? (
            <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-6 py-2.5 border-b border-[var(--accent)]/25 bg-[var(--accent)]/10">
              <div className="flex items-center gap-2 min-w-0">
                <ClockCounterClockwise
                  size={15}
                  className="text-[var(--accent)] shrink-0"
                />
                <span className="text-xs text-[var(--text)] truncate">
                  Left off at{" "}
                  <span className="font-medium">
                    {resumeHistory.track_title || resumeHistory.track_path}
                  </span>{" "}
                  <span className="font-mono tabular-nums text-[var(--accent)]">
                    ({formatResumeClock(resumeHistory.position_sec)})
                  </span>
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleResumeHere}
                disabled={isLoading || audioFiles.length === 0}
                className="bg-[var(--accent)] text-[var(--bg)] hover:bg-[var(--accent)]/90 cursor-pointer shrink-0 h-7 px-2.5 text-xs"
              >
                <Play size={12} weight="fill" className="mr-1" />
                Resume Here
              </Button>
            </div>
          ) : null}

          {/* Inline Compare with Online Banner */}
          {compareMode && !isOnlineMode ? (
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-2.5 border-b border-[var(--accent-cool)]/30 bg-[var(--accent-cool)]/10">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                <Globe size={14} className="text-[var(--accent-cool)] shrink-0" />
                {compareLoading ? (
                  <span className="text-[var(--text-muted)]">Fetching online tree...</span>
                ) : compareError ? (
                  <span className="text-[var(--error)]">{compareError}</span>
                ) : (
                  <>
                    <span className="text-[var(--success)]">{onlineCompareStats.local} local</span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--accent)]">
                      {onlineCompareStats.missingPaths.length} missing
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-muted)]">
                      {onlineCompareStats.total} online
                    </span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {compareError ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => void loadCompareTree()}
                    className="cursor-pointer border-hairline"
                  >
                    Retry
                  </Button>
                ) : !compareLoading ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setCompareMissingOnly((prev) => !prev)}
                      className={`cursor-pointer border-hairline ${
                        compareMissingOnly
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25"
                          : ""
                      }`}
                    >
                      {compareMissingOnly ? "Showing Missing" : "Missing Only"}
                    </Button>
                    {onlineCompareStats.missingPaths.length > 0 ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            const allSelected = onlineCompareStats.missingPaths.every((p) =>
                              selectedMissing.has(p),
                            );
                            setSelectedMissing(
                              allSelected ? new Set() : new Set(onlineCompareStats.missingPaths),
                            );
                          }}
                          className="cursor-pointer text-[var(--text-muted)]"
                        >
                          {onlineCompareStats.missingPaths.every((p) => selectedMissing.has(p))
                            ? "Clear"
                            : "Select All"}
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          disabled={selectedMissing.size === 0 || queueingMissing}
                          onClick={() => void handleQueueMissingFiles()}
                          className="cursor-pointer bg-[var(--accent)] text-[var(--bg)] hover:bg-[var(--accent)]/90"
                        >
                          <CloudArrowDown size={13} className="mr-1" />
                          {queueingMissing
                            ? "Queueing..."
                            : `Queue Missing (${selectedMissing.size})`}
                        </Button>
                      </>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Media category filter"
            className="shrink-0 flex items-center gap-1.5 px-5 sm:px-6 py-2.5 border-b border-[var(--border)] bg-[var(--surface)] overflow-x-auto"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = activeCategory === tab.id;
              const count = getCategoryCount(activeDisplayCounts, tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                    active
                      ? "bg-[var(--accent)] text-[var(--bg)] border-[var(--accent)]"
                      : "bg-[var(--bg)]/60 text-[var(--text-muted)] border-hairline hover:text-[var(--text)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                      active ? "bg-[var(--bg)]/20 text-[var(--bg)]" : "bg-[var(--surface)] text-[var(--text-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* File Tree / Multi-Media Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
            {isLoading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                <span
                  className={`w-5 h-5 rounded-full border-2 border-[var(--border)] border-t-[var(--accent)] ${
                    shouldReduceMotion ? "" : "animate-spin"
                  }`}
                />
                <span>Scanning local media files...</span>
              </div>
            ) : errorMsg ? (
              <div className="max-w-md mx-auto my-12 rounded-lg border border-[var(--error)]/40 bg-[var(--bg)]/60 p-6 text-center space-y-3">
                <WarningCircle size={24} className="text-[var(--error)] mx-auto" />
                <p className="text-sm font-medium text-[var(--text)]">Unable to read work files</p>
                <p className="text-xs text-[var(--text-muted)]">{errorMsg}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadFiles(workCode, preferOnline)}
                  className="cursor-pointer"
                >
                  Retry
                </Button>
              </div>
            ) : activeCategory === "image" ? (
              <ImageGalleryGrid
                images={
                  compareMode && compareMissingOnly
                    ? imageFiles.filter((img) => {
                        const p = normalizeRelPath(img.rel_path).toLowerCase();
                        const nm = (img.name || img.title || "").trim().toLowerCase();
                        return !localMatch.paths.has(p) && !localMatch.names.has(nm);
                      })
                    : imageFiles
                }
                workCode={workCode}
                onSelectImage={handleOpenImageNode}
                compareState={
                  compareMode && !compareLoading && !compareError
                    ? {
                        localMatch,
                        selectedMissing,
                        onToggleMissing: handleToggleMissingPath,
                      }
                    : undefined
                }
              />
            ) : !rootWrappedNode ? (
              <div className="py-16 text-center text-sm text-[var(--text-muted)] border border-dashed border-hairline rounded-lg">
                No files match the selected category.
              </div>
            ) : (
              <div className="space-y-0.5 rounded-lg border border-hairline bg-[var(--bg)]/35 p-2">
                <FileTreeNodeRow
                  key={`${workCode}:${compareMode ? "cmp" : "loc"}:__root__`}
                  node={rootWrappedNode}
                  level={0}
                  workCode={workCode}
                  activeAudioRelPath={activeAudioRelPath}
                  isAudioPlaying={isPlaying}
                  lastUsedFolder={lastUsedFolder}
                  onPlayAudio={handlePlayAudioNode}
                  onPlayFolder={handlePlayFolder}
                  onOpenImage={handleOpenImageNode}
                  onOpenVideo={(file) => setActiveVideo(file)}
                  onOpenText={(file) => setActiveTextFile(file)}
                  compareState={
                    compareMode && !compareLoading && !compareError
                      ? {
                          localMatch,
                          selectedMissing,
                          onToggleMissing: handleToggleMissingPath,
                        }
                      : undefined
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sub-Viewer Overlays */}
      {dlsitePreviewTarget ? (
        <CoverPreviewModal
          target={{
            rjId: workCode,
            title: dlsitePreviewTarget.title,
            coverUrl: dlsitePreviewTarget.url,
          }}
          onClose={() => setDlsitePreviewTarget(null)}
        />
      ) : null}

      {coverPreviewOpen && showCover ? (
        <CoverPreviewModal
          target={{ rjId: workCode, title: work.title, coverUrl: work.cover_url || "" }}
          onClose={() => setCoverPreviewOpen(false)}
        />
      ) : null}

      {lightboxIndex !== null && (
        <ImageLightboxOverlay
          images={imageFiles}
          currentIndex={lightboxIndex}
          workCode={workCode}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(nextIdx) => setLightboxIndex(nextIdx)}
        />
      )}

      {activeVideo && (
        <VideoPlayerModal
          file={activeVideo}
          workCode={workCode}
          onClose={() => setActiveVideo(null)}
        />
      )}

      {activeTextFile && (
        <TextDocumentModal
          file={activeTextFile}
          workCode={workCode}
          onClose={() => setActiveTextFile(null)}
        />
      )}

      {/* Remove Confirmation Dialog */}
      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm remove work from library"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#14171C]/75 backdrop-blur-sm"
          onClick={() => {
            if (!isDeleting) setDeleteOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-hairline bg-[var(--surface)] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-[var(--text)]">
                Remove {workCode} from Library?
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                This removes <span className="text-[var(--text)] font-medium">{work.title}</span> from the local SQLite database. You can optionally delete the downloaded folder on disk as well.
              </p>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-hairline bg-[var(--bg)]/60 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deleteDiskFiles}
                onChange={(e) => setDeleteDiskFiles(e.target.checked)}
                disabled={isDeleting}
                className="mt-0.5 accent-[var(--error)] cursor-pointer"
              />
              <span className="text-xs text-[var(--text)] leading-snug">
                Also permanently delete local files on disk
                <span className="block font-mono text-[10px] text-[var(--text-muted)] mt-0.5 break-all">
                  {work.local_path}
                </span>
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setDeleteOpen(false)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="bg-[var(--error)] text-white hover:bg-[var(--error)]/90 cursor-pointer"
              >
                {isDeleting ? "Removing..." : deleteDiskFiles ? "Delete Files & Remove" : "Remove Entry"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

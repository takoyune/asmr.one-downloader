import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  CaretDown,
  CaretUp,
  Lightning,
  ListBullets,
  Pause,
  Play,
  Repeat,
  RepeatOnce,
  SkipBack,
  SkipForward,
  SpeakerHigh,
  SpeakerLow,
  SpeakerSlash,
  Timer,
} from "@phosphor-icons/react";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { WorkInspectorModal } from "@/components/library/WorkInspectorModal";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollingText } from "@/components/ui/ScrollingText";
import { useI18n } from "@/contexts/LocaleContext";
import { usePlayer, type SleepTimerOption } from "@/contexts/PlayerContext";
import { api, type LibraryItem } from "@/lib/api";
import { PLAYBACK_RATES, formatPlayerTime, type PlaybackRate } from "@/lib/format";
import { toast } from "sonner";

function formatPlaybackRate(rate: PlaybackRate): string {
  if (rate === 1) return "1.0x";
  if (rate === 2) return "2.0x";
  return `${rate}x`;
}

export function WaveformBars({
  isPlaying,
  className = "",
}: {
  isPlaying: boolean;
  className?: string;
}) {
  return (
    <svg
      width="16"
      height="14"
      viewBox="0 0 16 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <style>{`
        @keyframes playerEqBar {
          0%, 100% { transform: scaleY(0.32); }
          50% { transform: scaleY(1); }
        }
        .player-eq-bar {
          transform-box: fill-box;
          transform-origin: bottom center;
          animation: playerEqBar 0.9s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .player-eq-bar {
            animation: none !important;
          }
        }
      `}</style>
      <rect
        x="1"
        y="2"
        width="2.5"
        height="11"
        rx="1"
        fill="var(--accent)"
        className={isPlaying ? "player-eq-bar" : ""}
        style={isPlaying ? { animationDelay: "0ms" } : { transform: "scaleY(0.45)", transformOrigin: "bottom center" }}
      />
      <rect
        x="5"
        y="2"
        width="2.5"
        height="11"
        rx="1"
        fill="var(--accent)"
        className={isPlaying ? "player-eq-bar" : ""}
        style={isPlaying ? { animationDelay: "180ms" } : { transform: "scaleY(0.85)", transformOrigin: "bottom center" }}
      />
      <rect
        x="9"
        y="2"
        width="2.5"
        height="11"
        rx="1"
        fill="var(--accent-cool)"
        className={isPlaying ? "player-eq-bar" : ""}
        style={isPlaying ? { animationDelay: "340ms" } : { transform: "scaleY(0.55)", transformOrigin: "bottom center" }}
      />
      <rect
        x="13"
        y="2"
        width="2.5"
        height="11"
        rx="1"
        fill="var(--accent)"
        className={isPlaying ? "player-eq-bar" : ""}
        style={isPlaying ? { animationDelay: "120ms" } : { transform: "scaleY(0.7)", transformOrigin: "bottom center" }}
      />
    </svg>
  );
}

export function TrackCoverThumb({
  coverUrl,
  alt,
  className = "w-12 h-12",
}: {
  coverUrl?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!coverUrl || failed) {
    return (
      <NoCoverArtwork
        className={`${className} rounded-md border border-hairline shrink-0`}
        label=""
      />
    );
  }

  return (
    <div className={`${className} rounded-md border border-hairline overflow-hidden bg-[var(--bg)] shrink-0`}>
      <img
        src={coverUrl}
        alt={alt}
        className="w-full h-full object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

const SLEEP_OPTIONS: { label: string; value: SleepTimerOption }[] = [
  { label: "Off", value: null },
  { label: "15m", value: 15 },
  { label: "30m", value: 30 },
  { label: "60m", value: 60 },
  { label: "End of track", value: "track" },
];

export function PlayerBar() {
  const { t } = useI18n();
  const {
    playlist,
    currentIndex,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    buffered,
    volume,
    isMuted,
    playbackRate,
    loopMode,
    streamQuality,
    sleepRemainingSec,
    sleepAtTrackEnd,
    lyrics,
    isDrawerOpen,
    setIsDrawerOpen,
    togglePlay,
    next,
    prev,
    seek,
    skip,
    setVolume,
    toggleMute,
    setPlaybackRate,
    cycleLoop,
    setStreamQuality,
    setSleepTimer,
  } = usePlayer();

  const [scrubbingTime, setScrubbingTime] = useState<number | null>(null);
  const [speedPopoverOpen, setSpeedPopoverOpen] = useState(false);
  const [sleepPopoverOpen, setSleepPopoverOpen] = useState(false);
  const [inspectWork, setInspectWork] = useState<LibraryItem | null>(null);
  const [openingWork, setOpeningWork] = useState(false);

  const isDraggingSeekRef = useRef(false);
  const scrubbingTimeRef = useRef<number | null>(null);

  const commitScrub = useCallback(() => {
    if (!isDraggingSeekRef.current && scrubbingTimeRef.current === null) return;
    const pending = scrubbingTimeRef.current;
    isDraggingSeekRef.current = false;
    scrubbingTimeRef.current = null;
    setScrubbingTime(null);
    if (pending !== null) {
      seek(pending);
    }
  }, [seek]);

  const isScrubbing = scrubbingTime !== null;

  useEffect(() => {
    if (!isScrubbing) return;
    window.addEventListener("pointerup", commitScrub);
    window.addEventListener("pointercancel", commitScrub);
    return () => {
      window.removeEventListener("pointerup", commitScrub);
      window.removeEventListener("pointercancel", commitScrub);
    };
  }, [isScrubbing, commitScrub]);

  if (!currentTrack) return null;

  const displayTime = scrubbingTime !== null ? scrubbingTime : currentTime;
  const safeDuration = duration > 0 ? duration : (currentTrack.durationHint ?? 0);
  const progressPct = safeDuration > 0 ? Math.min(100, Math.max(0, (displayTime / safeDuration) * 100)) : 0;
  const bufferedPct = safeDuration > 0 ? Math.min(100, Math.max(0, (buffered / safeDuration) * 100)) : 0;

  const canPrev = loopMode === "all" || currentIndex > 0 || currentTime > 3;
  const canNext = loopMode === "all" || currentIndex < playlist.length - 1;

  const effectiveVolume = isMuted ? 0 : volume;
  const sleepActive = sleepRemainingSec !== null || sleepAtTrackEnd;
  const hasLowQualityOption = Boolean(currentTrack.lowQualityStreamUrl);
  const isOnlineStream = currentTrack.source === "online";

  const loopLabel =
    loopMode === "one"
      ? t("player.loopOne")
      : loopMode === "all"
        ? t("player.loopAll")
        : t("player.loopOff");

  const handleOpenPlayingWork = async () => {
    const code = currentTrack.workCode;
    if (!code || openingWork) return;
    setOpeningWork(true);
    try {
      if (isOnlineStream) {
        const meta = await api.getWorkMetadata(code);
        setInspectWork({
          rj_id: code,
          title: meta.title || currentTrack.workTitle || currentTrack.title,
          circle: meta.circle || "",
          downloaded_at: "",
          size_bytes: 0,
          local_path: "",
          cover_url: meta.cover_url || currentTrack.coverUrl || "",
          rating: meta.rating ?? 0,
          tags: Array.isArray(meta.tags) ? meta.tags.join(",") : "",
          cv: Array.isArray(meta.cv) ? meta.cv.join(",") : "",
          is_favorite: false,
          source: "online",
        } as LibraryItem);
      } else {
        const res = await api.getLocalWorks({ query: code, limit: 10 });
        const matched = (res.items ?? []).find(
          (item) =>
            item.rj_id.toUpperCase() === code.toUpperCase() ||
            code.toUpperCase().endsWith(item.rj_id.toUpperCase()),
        );
        setInspectWork(
          matched ??
            ({
              rj_id: code,
              title: currentTrack.workTitle || currentTrack.title,
              circle: "",
              downloaded_at: "",
              size_bytes: 0,
              local_path: "",
              cover_url: currentTrack.coverUrl || "",
              rating: 0,
              tags: "",
              cv: "",
              is_favorite: false,
            } as LibraryItem),
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to open ${code}.`);
    } finally {
      setOpeningWork(false);
    }
  };

  return (
    <>
      <footer
      aria-label="Audio Transport Bar"
      className="fixed bottom-0 left-0 md:left-60 right-0 z-40 min-h-20 sm:h-20 py-2 sm:py-0 bg-surface border-t border-[var(--border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] px-3 sm:px-4 lg:px-6 flex flex-wrap sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,36rem)_minmax(0,1fr)] items-center gap-2 sm:gap-4 select-none"
    >
      {/* Left: Cover + Track Info + Active Waveform */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setIsDrawerOpen(!isDrawerOpen)}
          aria-label={isDrawerOpen ? "Collapse now playing drawer" : "Expand now playing drawer"}
          className="shrink-0 group cursor-pointer rounded-md p-0.5 -ml-0.5 hover:bg-[var(--bg)]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <TrackCoverThumb
            key={currentTrack.coverUrl ?? "no-cover"}
            coverUrl={currentTrack.coverUrl}
            alt={currentTrack.workTitle || currentTrack.title}
            className="w-10 h-10 sm:w-12 sm:h-12"
          />
        </button>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(!isDrawerOpen)}
            className="flex items-center gap-2 min-w-0 w-full text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded"
          >
            <WaveformBars isPlaying={isPlaying} />
            <div className="min-w-0 flex-1">
              <ScrollingText
                text={currentTrack.title}
                trigger="always"
                className="text-xs sm:text-sm font-medium text-[var(--text)] group-hover:text-[var(--accent)] transition-colors"
              />
            </div>
          </button>
          <div className="flex items-center gap-1.5 mt-1 min-w-0">
            {currentTrack.workCode ? (
              <button
                type="button"
                onClick={() => void handleOpenPlayingWork()}
                disabled={openingWork}
                title={`Open ${currentTrack.workCode} (${isOnlineStream ? "Stream" : "Library"} panel)`}
                aria-label={`Open ${currentTrack.workCode} panel`}
                className="font-mono text-[10px] tracking-wider uppercase px-1.5 py-0.5 rounded border border-hairline bg-[var(--bg)] text-[var(--accent)] hover:border-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors cursor-pointer tabular-nums shrink-0 disabled:opacity-60"
              >
                {openingWork ? "..." : currentTrack.workCode}
              </button>
            ) : null}
            {isOnlineStream ? (
              <button
                type="button"
                onClick={() => void handleOpenPlayingWork()}
                disabled={openingWork}
                title={`Back to ${currentTrack.workCode || "stream"} panel`}
                className="font-mono text-[10px] tracking-wider uppercase px-1 py-0.5 rounded border border-[var(--accent-cool)]/40 bg-[var(--accent-cool)]/10 text-[var(--accent-cool)] hover:border-[var(--accent-cool)] hover:bg-[var(--accent-cool)]/20 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
              >
                STREAM
              </button>
            ) : null}
            <div className="min-w-0 flex-1 hidden sm:block">
              <ScrollingText
                text={currentTrack.folderPath || currentTrack.workTitle || "Audio Stream"}
                trigger="always"
                className="text-xs text-[var(--text-muted)]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Center: Tactile Transport Controls + Scrubbing Timeline */}
      <div className="w-full flex flex-col items-center justify-center gap-1.5 min-w-0">
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={prev}
            disabled={!canPrev}
            aria-label={t("player.prev")}
            title={t("player.prev")}
            className="w-8 h-8 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <SkipBack size={16} weight="fill" />
          </button>

          <button
            type="button"
            onClick={() => skip(-10)}
            aria-label={t("player.rewind10")}
            title={`${t("player.rewind10")} (Left)`}
            className="h-8 px-1.5 sm:px-2 rounded flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <ArrowCounterClockwise size={14} />
            <span className="font-mono text-[10px] tabular-nums">10</span>
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? t("player.pause") : t("player.play")}
            title={isPlaying ? `${t("player.pause")} (Space)` : `${t("player.play")} (Space)`}
            className="w-9 h-9 rounded-md border border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)] flex items-center justify-center cursor-pointer hover:brightness-110 active:scale-[0.98] motion-reduce:active:scale-100 transition-[transform,filter] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {isPlaying ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" className="translate-x-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => skip(10)}
            aria-label={t("player.forward10")}
            title={`${t("player.forward10")} (Right)`}
            className="h-8 px-1.5 sm:px-2 rounded flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <span className="font-mono text-[10px] tabular-nums">10</span>
            <ArrowClockwise size={14} />
          </button>

          <button
            type="button"
            onClick={next}
            disabled={!canNext}
            aria-label={t("player.next")}
            title={t("player.next")}
            className="w-8 h-8 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <SkipForward size={16} weight="fill" />
          </button>
        </div>

        <div className="w-full flex items-center gap-2">
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums w-11 text-right shrink-0">
            {formatPlayerTime(displayTime)}
          </span>

          <div className="relative flex-1 h-5 flex items-center group">
            <div className="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden relative">
              <div
                className="absolute inset-y-0 left-0 bg-[var(--text-muted)]/30 transition-[width] duration-150 motion-reduce:transition-none"
                style={{ width: `${bufferedPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[var(--accent)]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[var(--accent)] border border-[var(--bg)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
              style={{ left: `${progressPct}%` }}
            />
            <input
              type="range"
              aria-label="Seek position"
              min={0}
              max={safeDuration || 100}
              step={0.1}
              disabled={safeDuration <= 0}
              value={safeDuration > 0 ? displayTime : 0}
              onPointerDown={() => {
                isDraggingSeekRef.current = true;
              }}
              onChange={(e) => {
                const nextVal = Number(e.target.value);
                if (isDraggingSeekRef.current) {
                  scrubbingTimeRef.current = nextVal;
                  setScrubbingTime(nextVal);
                } else {
                  scrubbingTimeRef.current = null;
                  setScrubbingTime(null);
                  seek(nextVal);
                }
              }}
              onPointerUp={commitScrub}
              onPointerCancel={commitScrub}
              onBlur={commitScrub}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums w-11 shrink-0">
            {formatPlayerTime(safeDuration)}
          </span>
        </div>
      </div>

      {/* Right: Stream Quality, Speed, Loop, Sleep Timer, Drawer Toggle, Volume */}
      <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 min-w-0">
        {isOnlineStream && hasLowQualityOption ? (
          <button
            type="button"
            onClick={() => setStreamQuality(streamQuality === "fast" ? "original" : "fast")}
            title={
              streamQuality === "fast"
                ? "Streaming Fast M4A (click for Original lossless stream)"
                : "Streaming Original quality (click for Fast M4A stream)"
            }
            aria-label="Toggle stream quality"
            className={`hidden sm:inline-flex items-center gap-1 h-8 px-2 rounded border font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
              streamQuality === "fast"
                ? "border-[var(--accent-cool)]/60 bg-[var(--accent-cool)]/10 text-[var(--accent-cool)]"
                : "border-hairline bg-[var(--bg)] text-[var(--accent)]"
            }`}
          >
            <Lightning size={12} weight="fill" />
            <span>{streamQuality === "fast" ? "FAST" : "ORIG"}</span>
          </button>
        ) : null}

        {/* Speed Selector */}
        <Popover open={speedPopoverOpen} onOpenChange={setSpeedPopoverOpen}>
          <PopoverTrigger
            type="button"
            aria-label="Playback speed"
            title="Playback speed"
            className="h-8 px-2 rounded border border-hairline bg-[var(--bg)] font-mono text-[11px] tabular-nums text-[var(--text)] hover:border-[var(--accent)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {formatPlaybackRate(playbackRate)}
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="center"
            sideOffset={8}
            className="w-28 p-1.5 bg-[var(--surface)] border border-hairline text-[var(--text)]"
          >
            <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Speed
            </div>
            {PLAYBACK_RATES.map((rate) => {
              const active = rate === playbackRate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(rate);
                    setSpeedPopoverOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    active
                      ? "bg-[var(--bg)] text-[var(--accent)] border border-hairline"
                      : "text-[var(--text)] hover:bg-[var(--bg)]"
                  }`}
                >
                  <span>{formatPlaybackRate(rate)}</span>
                  {active ? <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" /> : null}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>

        {/* Loop Mode Toggle */}
        <button
          type="button"
          onClick={cycleLoop}
          aria-label={loopLabel}
          title={loopLabel}
          className={`h-8 px-2 rounded border flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            loopMode === "none"
              ? "border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
              : "border-[var(--accent)]/50 bg-[var(--bg)] text-[var(--accent)]"
          }`}
        >
          {loopMode === "one" ? <RepeatOnce size={16} weight="bold" /> : <Repeat size={16} />}
          {loopMode !== "none" ? (
            <span className="font-mono text-[10px] uppercase tracking-wider">
              {loopMode === "one" ? "1" : "ALL"}
            </span>
          ) : null}
        </button>

        {/* Sleep Timer Popover */}
        <Popover open={sleepPopoverOpen} onOpenChange={setSleepPopoverOpen}>
          <PopoverTrigger
            type="button"
            aria-label="Sleep timer"
            title="Sleep timer"
            className={`h-8 px-2 rounded border flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              sleepActive
                ? "border-[var(--accent-cool)]/60 bg-[var(--bg)] text-[var(--accent-cool)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
            }`}
          >
            <Timer size={16} weight={sleepActive ? "fill" : "regular"} />
            {sleepRemainingSec !== null ? (
              <span className="font-mono text-[10px] tabular-nums">
                {formatPlayerTime(sleepRemainingSec)}
              </span>
            ) : sleepAtTrackEnd ? (
              <span className="font-mono text-[10px] uppercase tracking-wider">TRK</span>
            ) : null}
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="center"
            sideOffset={8}
            className="w-40 p-1.5 bg-[var(--surface)] border border-hairline text-[var(--text)]"
          >
            <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Sleep Timer
            </div>
            {SLEEP_OPTIONS.map((opt) => {
              const selected =
                (opt.value === null && !sleepActive) ||
                (opt.value === "track" && sleepAtTrackEnd) ||
                (typeof opt.value === "number" &&
                  sleepRemainingSec !== null &&
                  Math.ceil(sleepRemainingSec / 60) === opt.value);
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setSleepTimer(opt.value);
                    setSleepPopoverOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    selected
                      ? "bg-[var(--bg)] text-[var(--accent-cool)] border border-hairline font-medium"
                      : "text-[var(--text)] hover:bg-[var(--bg)]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-cool)]" />
                  ) : null}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>

        {/* Lyrics / Queue Drawer Toggle */}
        <button
          type="button"
          onClick={() => setIsDrawerOpen(!isDrawerOpen)}
          aria-expanded={isDrawerOpen}
          aria-label={isDrawerOpen ? "Close queue and lyrics drawer" : "Open queue and lyrics drawer"}
          title="Queue & Synced Lyrics"
          className={`h-8 px-2.5 rounded border flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            isDrawerOpen
              ? "border-[var(--accent)] bg-[var(--bg)] text-[var(--accent)]"
              : "border-hairline bg-[var(--bg)]/60 text-[var(--text)] hover:border-[var(--accent)]"
          }`}
        >
          <ListBullets size={15} />
          <span className="font-mono text-[10px] uppercase tracking-wider hidden xl:inline">
            {lyrics.length > 0 ? "LRC" : "DECK"}
          </span>
          {lyrics.length > 0 ? (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[var(--accent-cool)]"
              title="Synced lyrics available"
            />
          ) : null}
          {isDrawerOpen ? <CaretDown size={12} /> : <CaretUp size={12} />}
        </button>

        {/* Volume Mute + Slider */}
        <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-[var(--border)]">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
            title={effectiveVolume === 0 ? "Unmute" : "Mute"}
            className="w-7 h-7 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {effectiveVolume === 0 ? (
              <SpeakerSlash size={16} />
            ) : effectiveVolume < 0.5 ? (
              <SpeakerLow size={16} />
            ) : (
              <SpeakerHigh size={16} />
            )}
          </button>

          <div className="relative w-20 h-5 flex items-center group">
            <div className="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden relative">
              <div
                className="absolute inset-y-0 left-0 bg-[var(--text-muted)] group-hover:bg-[var(--accent)] transition-colors"
                style={{ width: `${Math.round(effectiveVolume * 100)}%` }}
              />
            </div>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.01}
              value={effectiveVolume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </footer>

      <WorkInspectorModal
        work={inspectWork}
        onClose={() => setInspectWork(null)}
        onFavoriteToggle={(_rjId, nextFav) =>
          setInspectWork((prev) => (prev ? { ...prev, is_favorite: nextFav } : prev))
        }
        onPlayedToggle={(_rjId, nextPlayed) =>
          setInspectWork((prev) => (prev ? { ...prev, is_played: nextPlayed } : prev))
        }
      />
    </>
  );
}

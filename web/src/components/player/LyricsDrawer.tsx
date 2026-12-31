import { useEffect, useRef, useState } from "react";
import { CaretDown, DownloadSimple, Lightning, MusicNotesSimple, Queue, Trash, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { TrackCoverThumb, WaveformBars } from "@/components/player/PlayerBar";
import { usePlayer } from "@/contexts/PlayerContext";
import { api } from "@/lib/api";
import { formatPlayerTime } from "@/lib/format";

function EmptyLyricsGraphic() {
  return (
    <svg
      width="96"
      height="64"
      viewBox="0 0 96 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="text-[var(--text-muted)]"
    >
      <rect
        x="4"
        y="6"
        width="88"
        height="52"
        rx="6"
        stroke="var(--border)"
        strokeWidth="1.25"
        fill="var(--bg)"
      />
      <line x1="16" y1="20" x2="54" y2="20" stroke="var(--border)" strokeWidth="2" strokeLinecap="round" />
      <line x1="16" y1="30" x2="72" y2="30" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
      <line x1="16" y1="40" x2="46" y2="40" stroke="var(--border)" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" />
      <circle cx="74" cy="20" r="3" stroke="var(--accent-cool)" strokeWidth="1.25" />
    </svg>
  );
}

export function LyricsDrawer() {
  const {
    playlist,
    currentIndex,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    streamQuality,
    setStreamQuality,
    lyrics,
    lyricsSourceFile,
    lyricsLoading,
    activeLyricIndex,
    isDrawerOpen,
    setIsDrawerOpen,
    playQueue,
    removeTrackFromQueue,
    seek,
    clearQueue,
  } = usePlayer();

  const [queueingOffline, setQueueingOffline] = useState(false);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isDrawerOpen || activeLyricIndex < 0 || !activeLineRef.current) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    activeLineRef.current.scrollIntoView({
      block: "center",
      behavior: prefersReduced ? "auto" : "smooth",
    });
  }, [activeLyricIndex, isDrawerOpen]);

  if (!currentTrack) return null;

  const handleSaveWorkToQueue = async () => {
    if (!currentTrack.workCode || queueingOffline) return;
    setQueueingOffline(true);
    try {
      await api.addToQueue([currentTrack.workCode]);
      toast.success(`Added ${currentTrack.workCode} to download queue.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue work.");
    } finally {
      setQueueingOffline(false);
    }
  };

  return (
    <>
      {/* Backdrop above PlayerBar */}
      <div
        aria-hidden="true"
        onClick={() => setIsDrawerOpen(false)}
        className={`fixed inset-0 left-0 md:left-60 bottom-20 z-20 bg-black/35 backdrop-blur-[1px] transition-opacity duration-200 motion-reduce:transition-none ${
          isDrawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Slide-Up Studio Deck */}
      <section
        role="dialog"
        aria-modal="false"
        aria-hidden={!isDrawerOpen}
        aria-label="Now Playing Queue and Synced Lyrics"
        className={`fixed left-0 md:left-60 right-0 bottom-20 z-30 h-[min(560px,calc(100vh-6rem))] bg-surface border-t border-[var(--border)] shadow-2xl flex flex-col transition-[transform,opacity,visibility] duration-200 ease-out motion-reduce:transition-none ${
          isDrawerOpen
            ? "translate-y-0 opacity-100 pointer-events-auto visible"
            : "translate-y-full opacity-0 pointer-events-none invisible"
        }`}
      >
        {/* Top Deck Header */}
        <header className="px-4 sm:px-6 py-3 border-b border-[var(--border)] bg-[var(--bg)]/65 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-[10px] tracking-[0.18em] uppercase px-2 py-0.5 rounded border border-hairline bg-[var(--surface)] text-[var(--accent)] shrink-0">
              DECK
            </span>
            <h2 className="font-display text-sm font-semibold text-[var(--text)] truncate">
              {currentTrack.title}
            </h2>
            {currentTrack.workCode ? (
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                {currentTrack.workCode}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentTrack.source === "online" && currentTrack.lowQualityStreamUrl ? (
              <button
                type="button"
                onClick={() => setStreamQuality(streamQuality === "fast" ? "original" : "fast")}
                className="h-8 px-2.5 rounded border border-hairline bg-[var(--surface)] text-xs font-mono text-[var(--accent-cool)] hover:border-[var(--accent-cool)] flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Switch online stream quality at current timestamp"
              >
                <Lightning size={13} weight="fill" />
                <span>{streamQuality === "fast" ? "Fast M4A" : "Original"}</span>
              </button>
            ) : null}

            {currentTrack.source === "online" && currentTrack.workCode ? (
              <button
                type="button"
                onClick={() => void handleSaveWorkToQueue()}
                disabled={queueingOffline}
                className="h-8 px-2.5 rounded border border-hairline bg-[var(--surface)] text-xs text-[var(--text)] hover:border-[var(--accent)] flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Queue this work for local download"
              >
                <DownloadSimple size={14} />
                <span className="hidden sm:inline">{queueingOffline ? "Queueing..." : "Queue Download"}</span>
              </button>
            ) : null}

            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums px-2 py-1 rounded border border-hairline bg-[var(--surface)]">
              {currentIndex + 1} / {playlist.length}
            </span>
            <button
              type="button"
              onClick={clearQueue}
              aria-label="Clear playback queue"
              title="Clear playback queue"
              className="h-8 px-2.5 rounded border border-hairline bg-[var(--surface)] text-xs text-[var(--text-muted)] hover:text-[var(--error)] hover:border-[var(--error)]/60 flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Trash size={14} />
              <span className="hidden sm:inline">Clear</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              aria-label="Close drawer"
              title="Close drawer (Esc)"
              className="w-8 h-8 rounded border border-hairline bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <CaretDown size={16} />
            </button>
          </div>
        </header>

        {/* Two-Column Body: Left = Artwork + Queue, Right = Synced Lyrics */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-y-auto md:overflow-hidden">
          {/* Left Column */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[var(--border)] flex flex-col min-h-0 p-4 sm:p-5 gap-4">
            <div className="flex items-start gap-4 pb-4 border-b border-[var(--border)] shrink-0">
              <TrackCoverThumb
                key={currentTrack.coverUrl ?? "no-cover"}
                coverUrl={currentTrack.coverUrl}
                alt={currentTrack.workTitle || currentTrack.title}
                className="w-20 h-20 sm:w-24 sm:h-24"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {currentTrack.workCode ? (
                    <span className="font-mono text-[10px] tracking-wider uppercase px-1.5 py-0.5 rounded border border-hairline bg-[var(--bg)] text-[var(--accent)] tabular-nums">
                      {currentTrack.workCode}
                    </span>
                  ) : null}
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatPlayerTime(currentTime)} / {formatPlayerTime(duration || currentTrack.durationHint || 0)}
                  </span>
                </div>
                <div className="font-display text-sm font-semibold text-[var(--text)] line-clamp-2">
                  {currentTrack.title}
                </div>
                {currentTrack.folderPath ? (
                  <div className="font-mono text-[11px] text-[var(--accent-cool)] truncate">
                    {currentTrack.folderPath}
                  </div>
                ) : null}
                {currentTrack.workTitle ? (
                  <div className="text-xs text-[var(--text-muted)] line-clamp-2">
                    {currentTrack.workTitle}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-muted)]">
                <Queue size={13} className="text-[var(--accent)]" />
                <span>Track Queue</span>
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                {playlist.length} {playlist.length === 1 ? "TRACK" : "TRACKS"}
              </span>
            </div>

            <div className="flex-1 min-h-[140px] overflow-y-auto space-y-1 pr-1">
              {playlist.map((track, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    className={`group flex items-center gap-2 px-2.5 py-2 rounded-md border transition-colors ${
                      isActive
                        ? "border-[var(--accent)]/60 bg-[var(--bg)] text-[var(--text)]"
                        : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playQueue(playlist, idx)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <span className="w-5 flex items-center justify-center shrink-0">
                        {isActive ? (
                          <WaveformBars isPlaying={isPlaying} />
                        ) : (
                          <span className="font-mono text-[11px] tabular-nums">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-xs truncate flex-1 ${
                          isActive ? "font-medium text-[var(--accent)]" : ""
                        }`}
                      >
                        {track.title}
                      </span>
                    </button>
                    {track.workCode ? (
                      <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                        {track.workCode}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeTrackFromQueue(idx)}
                      aria-label={`Remove ${track.title} from queue`}
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 p-1 rounded text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Synced Lyrics */}
          <div className="md:col-span-7 flex flex-col min-h-[220px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)] shrink-0">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-muted)]">
                <MusicNotesSimple size={13} className="text-[var(--accent-cool)]" />
                <span>Synced Lyrics / Transcript</span>
              </div>
              {lyricsSourceFile ? (
                <span
                  className="font-mono text-[11px] text-[var(--text-muted)] truncate max-w-xs"
                  title={lyricsSourceFile}
                >
                  {lyricsSourceFile}
                </span>
              ) : null}
            </div>

            {lyricsLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center p-6">
                <span className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)]">
                  Loading lyrics...
                </span>
              </div>
            ) : lyrics.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-6">
                <EmptyLyricsGraphic />
                <div className="space-y-1 max-w-sm">
                  <div className="font-display text-sm font-medium text-[var(--text)]">
                    No Synced Lyrics Found
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    No companion .lrc or .vtt subtitle file matched this track. Playback and transport controls remain active below.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto pt-3 pr-2 space-y-1">
                {lyrics.map((line, idx) => {
                  const isActive = idx === activeLyricIndex;
                  const isPast = activeLyricIndex >= 0 && idx < activeLyricIndex;
                  return (
                    <button
                      key={`${line.ms}-${idx}`}
                      ref={isActive ? activeLineRef : undefined}
                      type="button"
                      onClick={() => seek(line.ms / 1000)}
                      className={`w-full flex items-baseline gap-3 px-3 py-2 rounded-md border text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                        isActive
                          ? "bg-[var(--bg)] border-[var(--accent)]/55 text-[var(--text)] font-medium"
                          : isPast
                            ? "border-transparent text-[var(--text-muted)]/75 hover:bg-[var(--bg)]/60 hover:text-[var(--text)]"
                            : "border-transparent text-[var(--text)]/90 hover:bg-[var(--bg)]/60"
                      }`}
                    >
                      <span
                        className={`font-mono text-[11px] tabular-nums w-12 shrink-0 ${
                          isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {formatPlayerTime(line.ms / 1000)}
                      </span>
                      <span className="text-sm leading-relaxed break-words flex-1">
                        {line.text || "..."}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

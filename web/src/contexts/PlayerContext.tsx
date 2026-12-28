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
import { toast } from "sonner";
import { api, type LyricsLine } from "@/lib/api";
import type { PlaybackRate } from "@/lib/format";
import {
  clearPlayerSnapshot,
  loadPlayerMuted,
  loadPlayerSnapshot,
  loadPlayerStreamQuality,
  loadPlayerVolume,
  savePlayerMuted,
  savePlayerSnapshot,
  savePlayerStreamQuality,
  savePlayerVolume,
  type PlayerSnapshot,
} from "@/lib/sessionMemory";
import {
  findMatchingAudioNode,
  flattenTreeByType,
  normalizeRelPath,
  resolveNodeStreamUrl,
  type PlayerTrack,
  type StreamQualityMode,
} from "@/lib/trackUtils";

export type { PlayerTrack, StreamQualityMode };

export type LoopMode = "none" | "one" | "all";
export type SleepTimerOption = number | "track" | null;

interface PlayerContextValue {
  playlist: PlayerTrack[];
  currentIndex: number;
  currentTrack: PlayerTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number;
  isMuted: boolean;
  playbackRate: PlaybackRate;
  loopMode: LoopMode;
  streamQuality: StreamQualityMode;
  abLoopA: number | null;
  abLoopB: number | null;
  sleepRemainingSec: number | null;
  sleepAtTrackEnd: boolean;
  lyrics: LyricsLine[];
  lyricsSourceFile: string | null;
  lyricsLoading: boolean;
  activeLyricIndex: number;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  playTrack: (track: PlayerTrack) => void;
  playQueue: (tracks: PlayerTrack[], startIndex?: number, startSec?: number) => void;
  appendToQueue: (tracks: PlayerTrack[]) => void;
  playNextInQueue: (tracks: PlayerTrack[]) => void;
  removeTrackFromQueue: (index: number) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  skip: (deltaSec: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (r: PlaybackRate) => void;
  cycleLoop: () => void;
  setStreamQuality: (quality: StreamQualityMode) => void;
  setAbLoopPointA: () => void;
  setAbLoopPointB: () => void;
  clearAbLoop: () => void;
  setSleepTimer: (minutes: SleepTimerOption) => void;
  clearQueue: () => void;
}

function resolveEffectiveStreamUrl(
  track: PlayerTrack | null,
  quality: StreamQualityMode,
): string | null {
  if (!track) return null;
  if (quality === "fast" && track.lowQualityStreamUrl) {
    return track.lowQualityStreamUrl;
  }
  return track.originalStreamUrl || track.streamUrl || null;
}

const PlayerContext = createContext<PlayerContextValue | undefined>(undefined);
const PlayerTrackOnlyContext = createContext<PlayerTrack | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [initialSnapshot] = useState<PlayerSnapshot<PlayerTrack> | null>(() =>
    loadPlayerSnapshot<PlayerTrack>(),
  );

  const [playlist, setPlaylist] = useState<PlayerTrack[]>(() => initialSnapshot?.playlist ?? []);
  const [currentIndex, setCurrentIndex] = useState<number>(
    () => initialSnapshot?.currentIndex ?? -1,
  );
  const [playNonce, setPlayNonce] = useState<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(() =>
    initialSnapshot && initialSnapshot.currentTime > 1 ? initialSnapshot.currentTime : 0,
  );
  const [duration, setDuration] = useState<number>(
    () => initialSnapshot?.playlist[initialSnapshot.currentIndex]?.durationHint ?? 0,
  );
  const [buffered, setBuffered] = useState<number>(0);

  const [volume, setVolumeState] = useState<number>(loadPlayerVolume);
  const [isMuted, setIsMuted] = useState<boolean>(loadPlayerMuted);
  const [playbackRate, setPlaybackRateState] = useState<PlaybackRate>(
    () => initialSnapshot?.playbackRate ?? 1,
  );
  const [loopMode, setLoopMode] = useState<LoopMode>(() => initialSnapshot?.loopMode ?? "none");
  const [streamQuality, setStreamQualityState] = useState<StreamQualityMode>(loadPlayerStreamQuality);

  const [abLoopA, setAbLoopA] = useState<number | null>(null);
  const [abLoopB, setAbLoopB] = useState<number | null>(null);

  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [sleepAtTrackEnd, setSleepAtTrackEnd] = useState<boolean>(false);

  const [lyrics, setLyrics] = useState<LyricsLine[]>([]);
  const [lyricsSourceFile, setLyricsSourceFile] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState<boolean>(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(
    () => initialSnapshot?.isDrawerOpen ?? false,
  );

  const currentTrack = useMemo<PlayerTrack | null>(() => {
    if (currentIndex < 0 || currentIndex >= playlist.length) return null;
    return playlist[currentIndex] ?? null;
  }, [playlist, currentIndex]);

  const shouldAutoPlayRef = useRef<boolean>(false);
  const pendingResumeSecRef = useRef<number | null>(
    initialSnapshot && initialSnapshot.currentTime > 1 ? initialSnapshot.currentTime : null,
  );
  const unappliedResumeSecRef = useRef<number | null>(null);
  const restoredTrackIdsRef = useRef<Set<string>>(
    new Set(initialSnapshot?.playlist.map((track) => track.id) ?? []),
  );
  const refreshedOnlineTrackIdsRef = useRef<Set<string>>(new Set());
  const refreshingOnlineTrackIdsRef = useRef<Set<string>>(new Set());
  const refreshAutoPlayPendingRef = useRef<Set<string>>(new Set());
  const refreshGenerationRef = useRef<Map<string, number>>(new Map());
  const refreshGenCounterRef = useRef<number>(0);
  const isAttemptingPlayRef = useRef<boolean>(false);
  const errorToastedForTrackRef = useRef<string | null>(null);
  const lastHistorySaveTimeRef = useRef<number>(0);
  const lastSnapshotSaveTimeRef = useRef<number>(0);

  const playlistRef = useRef(playlist);
  const currentIndexRef = useRef(currentIndex);
  const currentTrackRef = useRef(currentTrack);
  const currentTimeRef = useRef(currentTime);
  const loopModeRef = useRef(loopMode);
  const playbackRateRef = useRef(playbackRate);
  const streamQualityRef = useRef(streamQuality);
  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  const sleepAtTrackEndRef = useRef(sleepAtTrackEnd);
  const isDrawerOpenRef = useRef(isDrawerOpen);
  const abLoopARef = useRef(abLoopA);
  const abLoopBRef = useRef(abLoopB);

  playlistRef.current = playlist;
  currentIndexRef.current = currentIndex;
  currentTrackRef.current = currentTrack;
  currentTimeRef.current = currentTime;
  loopModeRef.current = loopMode;
  playbackRateRef.current = playbackRate;
  streamQualityRef.current = streamQuality;
  volumeRef.current = volume;
  isMutedRef.current = isMuted;
  sleepAtTrackEndRef.current = sleepAtTrackEnd;
  isDrawerOpenRef.current = isDrawerOpen;
  abLoopARef.current = abLoopA;
  abLoopBRef.current = abLoopB;

  const resetTrackRefreshState = useCallback((trackIds?: string[]) => {
    if (!trackIds) {
      for (const id of refreshGenerationRef.current.keys()) {
        refreshGenCounterRef.current += 1;
        refreshGenerationRef.current.set(id, refreshGenCounterRef.current);
      }
      restoredTrackIdsRef.current.clear();
      refreshedOnlineTrackIdsRef.current.clear();
      refreshingOnlineTrackIdsRef.current.clear();
      refreshAutoPlayPendingRef.current.clear();
      return;
    }

    for (const id of trackIds) {
      refreshGenCounterRef.current += 1;
      refreshGenerationRef.current.set(id, refreshGenCounterRef.current);
      restoredTrackIdsRef.current.delete(id);
      refreshedOnlineTrackIdsRef.current.delete(id);
      refreshingOnlineTrackIdsRef.current.delete(id);
      refreshAutoPlayPendingRef.current.delete(id);
    }
  }, []);

  const persistCurrentSnapshot = useCallback((overrideSec?: number) => {
    const activePlaylist = playlistRef.current;
    const activeIndex = currentIndexRef.current;
    if (!activePlaylist.length || activeIndex < 0) {
      clearPlayerSnapshot();
      return;
    }

    const audioTime =
      audioRef.current && Number.isFinite(audioRef.current.currentTime)
        ? audioRef.current.currentTime
        : 0;
    const pendingResume = pendingResumeSecRef.current ?? unappliedResumeSecRef.current;
    const resolvedTime =
      overrideSec !== undefined
        ? overrideSec === 0 && pendingResume !== null
          ? pendingResume
          : overrideSec
        : audioTime === 0 && pendingResume !== null
          ? pendingResume
          : audioTime;

    savePlayerSnapshot<PlayerTrack>({
      playlist: activePlaylist,
      currentIndex: activeIndex,
      currentTime: Number.isFinite(resolvedTime) && resolvedTime > 0 ? resolvedTime : 0,
      playbackRate: playbackRateRef.current,
      loopMode: loopModeRef.current,
      isDrawerOpen: isDrawerOpenRef.current,
      savedAt: Date.now(),
    });
  }, []);

  const canRefreshRestoredOnlineTrack = useCallback(
    (track: PlayerTrack | null | undefined): boolean =>
      Boolean(
        track &&
          restoredTrackIdsRef.current.has(track.id) &&
          track.source === "online" &&
          track.workCode &&
          track.relPath &&
          !refreshedOnlineTrackIdsRef.current.has(track.id) &&
          !refreshingOnlineTrackIdsRef.current.has(track.id),
      ),
    [],
  );

  const refreshStaleOnlineTrack = useCallback(
    async (active: PlayerTrack, autoPlay: boolean, fallbackErrorMessage: string) => {
      if (!active.workCode || !active.relPath) return;

      refreshGenCounterRef.current += 1;
      const gen = refreshGenCounterRef.current;
      refreshGenerationRef.current.set(active.id, gen);
      const isStale = () => refreshGenerationRef.current.get(active.id) !== gen;

      refreshedOnlineTrackIdsRef.current.add(active.id);
      refreshingOnlineTrackIdsRef.current.add(active.id);
      if (autoPlay) {
        refreshAutoPlayPendingRef.current.add(active.id);
      }

      const showFallbackToast = () => {
        if (isStale() || currentTrackRef.current?.id !== active.id) return;
        const errKey = `${active.id}::${audioRef.current?.currentSrc || active.streamUrl}`;
        if (errorToastedForTrackRef.current !== errKey) {
          errorToastedForTrackRef.current = errKey;
          toast.error(fallbackErrorMessage);
        }
      };

      try {
        const res = await api.getWorkStreamTree(active.workCode);
        if (isStale()) return;

        const audioNodes = flattenTreeByType(res.tree ?? [], "audio").filter((node) =>
          Boolean(node.stream_url),
        );
        const normalizedTarget = normalizeRelPath(active.relPath);
        const match =
          audioNodes.find((node) => normalizeRelPath(node.rel_path) === normalizedTarget) ??
          findMatchingAudioNode(audioNodes, active.relPath);

        if (!match?.stream_url) {
          refreshAutoPlayPendingRef.current.delete(active.id);
          showFallbackToast();
          return;
        }

        const { streamUrl, originalUrl, lowQualityUrl } = resolveNodeStreamUrl(
          match,
          active.workCode,
          streamQualityRef.current,
        );

        const updatedTrack: PlayerTrack = {
          ...active,
          streamUrl,
          originalStreamUrl: originalUrl,
          lowQualityStreamUrl: lowQualityUrl,
          lyricsUrl: match.lyrics_url ?? active.lyricsUrl,
        };

        const isStillCurrent = currentTrackRef.current?.id === active.id;
        if (isStillCurrent) {
          const prevEffective = resolveEffectiveStreamUrl(active, streamQualityRef.current);
          const nextEffective = resolveEffectiveStreamUrl(updatedTrack, streamQualityRef.current);
          if (!nextEffective || nextEffective === prevEffective) {
            refreshAutoPlayPendingRef.current.delete(active.id);
            showFallbackToast();
            return;
          }

          const audio = audioRef.current;
          const liveAudioSec =
            audio && Number.isFinite(audio.currentTime) && audio.currentTime > 0
              ? audio.currentTime
              : null;
          const resumeSec =
            liveAudioSec ??
            pendingResumeSecRef.current ??
            unappliedResumeSecRef.current ??
            (currentTimeRef.current > 1 ? currentTimeRef.current : null);
          if (resumeSec !== null && resumeSec > 0) {
            pendingResumeSecRef.current = resumeSec;
          }

          const wantsPlay = autoPlay || refreshAutoPlayPendingRef.current.has(active.id);
          refreshAutoPlayPendingRef.current.delete(active.id);
          if (wantsPlay) {
            shouldAutoPlayRef.current = true;
          }
        } else {
          refreshAutoPlayPendingRef.current.delete(active.id);
        }

        if (isStale()) return;
        setPlaylist((prev) =>
          prev.map((item) => (item.id === active.id ? updatedTrack : item)),
        );
      } catch {
        if (isStale()) return;
        refreshAutoPlayPendingRef.current.delete(active.id);
        showFallbackToast();
      } finally {
        if (!isStale()) {
          refreshingOnlineTrackIdsRef.current.delete(active.id);
        }
      }
    },
    [],
  );

  const playAudioElement = useCallback(
    (fallbackErrorMessage?: string) => {
      const audio = audioRef.current;
      if (!audio) return;
      isAttemptingPlayRef.current = true;
      void audio.play().catch((err: unknown) => {
        isAttemptingPlayRef.current = false;
        setIsPlaying(false);
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const active = currentTrackRef.current;
        if (active && refreshingOnlineTrackIdsRef.current.has(active.id)) {
          refreshAutoPlayPendingRef.current.add(active.id);
          return;
        }
        if (active && canRefreshRestoredOnlineTrack(active)) {
          void refreshStaleOnlineTrack(
            active,
            true,
            fallbackErrorMessage ?? `Unable to play audio: ${active.title}`,
          );
          return;
        }
        if (fallbackErrorMessage) {
          const errKey = `${active?.id ?? "none"}::${audio.currentSrc || active?.streamUrl || ""}`;
          if (errorToastedForTrackRef.current !== errKey) {
            errorToastedForTrackRef.current = errKey;
            toast.error(fallbackErrorMessage);
          }
        }
      });
    },
    [canRefreshRestoredOnlineTrack, refreshStaleOnlineTrack],
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : Math.min(1, Math.max(0, volume));
  }, [volume, isMuted]);

  useEffect(() => {
    savePlayerVolume(volume);
    savePlayerMuted(isMuted);
  }, [volume, isMuted]);

  useEffect(() => {
    savePlayerStreamQuality(streamQuality);
  }, [streamQuality]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
    if ("preservesPitch" in audio) {
      audio.preservesPitch = true;
    }
  }, [playbackRate]);

  const trackId = currentTrack?.id ?? null;
  const effectiveStreamUrl = resolveEffectiveStreamUrl(currentTrack, streamQuality);

  // Reset A-B loop when switching to a different track ID
  useEffect(() => {
    setAbLoopA(null);
    setAbLoopB(null);
  }, [trackId]);

  // Load and start playing when track selection or quality stream URL changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!trackId || !effectiveStreamUrl) {
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      isAttemptingPlayRef.current = false;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setCurrentTime(0);
      setDuration(0);
      setBuffered(0);
      setIsPlaying(false);
      return;
    }

    errorToastedForTrackRef.current = null;
    const resumeTarget = pendingResumeSecRef.current;
    pendingResumeSecRef.current = null;
    unappliedResumeSecRef.current = resumeTarget !== null && resumeTarget > 0 ? resumeTarget : null;

    setDuration(currentTrackRef.current?.durationHint ?? 0);
    setBuffered(0);
    setCurrentTime(resumeTarget !== null && resumeTarget > 0 ? resumeTarget : 0);

    audio.src = effectiveStreamUrl;
    audio.load();
    audio.volume = isMutedRef.current ? 0 : Math.min(1, Math.max(0, volumeRef.current));
    audio.playbackRate = playbackRateRef.current;
    if ("preservesPitch" in audio) {
      audio.preservesPitch = true;
    }

    if (shouldAutoPlayRef.current) {
      shouldAutoPlayRef.current = false;
      playAudioElement(`Unable to play audio: ${currentTrackRef.current?.title ?? "track"}`);
    }

    return () => {
      if (
        unappliedResumeSecRef.current !== null &&
        pendingResumeSecRef.current === null
      ) {
        pendingResumeSecRef.current = unappliedResumeSecRef.current;
      }
    };
  }, [trackId, effectiveStreamUrl, playNonce, playAudioElement]);

  // Wire audio element events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateBuffered = () => {
      if (audio.buffered.length > 0) {
        const end = audio.buffered.end(audio.buffered.length - 1);
        setBuffered(Number.isFinite(end) ? end : 0);
      } else {
        setBuffered(0);
      }
    };

    const saveCheckpoint = (posSec: number, force = false) => {
      const active = currentTrackRef.current;
      if (!active?.workCode || (!force && posSec <= 1)) return;
      void api
        .savePlayHistory({
          rj_id: active.workCode,
          title: active.workTitle || active.title,
          cover_url: active.coverUrl || "",
          track_path: active.relPath || active.title,
          track_title: active.title,
          position_sec: posSec,
        })
        .then(() => {
          window.dispatchEvent(
            new CustomEvent("asmr:work-played", {
              detail: { rjId: active.workCode, isPlayed: true },
            }),
          );
        })
        .catch(() => {
          // Non-fatal checkpoint persistence
        });
    };

    const applyResume = () => {
      const target = pendingResumeSecRef.current ?? unappliedResumeSecRef.current;
      if (target === null || !Number.isFinite(target)) return;

      const maxDur =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
      const clampedTarget = Math.min(Math.max(0, target), maxDur);
      audio.currentTime = clampedTarget;
      setCurrentTime(clampedTarget);
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
    };

    const handleTimeUpdate = () => {
      const nowSec = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const pendingResume = pendingResumeSecRef.current ?? unappliedResumeSecRef.current;
      if (nowSec === 0 && pendingResume !== null && pendingResume > 0) {
        updateBuffered();
        return;
      }

      const loopA = abLoopARef.current;
      const loopB = abLoopBRef.current;
      if (loopA !== null && loopB !== null && loopB > loopA && nowSec >= loopB) {
        audio.currentTime = loopA;
        setCurrentTime(loopA);
        return;
      }

      setCurrentTime(nowSec);
      updateBuffered();

      const nowMs = Date.now();
      if (nowMs - lastSnapshotSaveTimeRef.current >= 5000) {
        lastSnapshotSaveTimeRef.current = nowMs;
        persistCurrentSnapshot(nowSec);
      }
      if (nowMs - lastHistorySaveTimeRef.current >= 15000 && nowSec > 2) {
        lastHistorySaveTimeRef.current = nowMs;
        saveCheckpoint(nowSec);
      }
    };

    const handleLoadedMetadata = () => {
      const dur = Number.isFinite(audio.duration)
        ? audio.duration
        : (currentTrackRef.current?.durationHint ?? 0);
      setDuration(dur);
      audio.playbackRate = playbackRateRef.current;
      applyResume();
      updateBuffered();
    };

    const handleDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };

    const handleProgress = () => {
      updateBuffered();
    };

    const handlePlay = () => {
      isAttemptingPlayRef.current = false;
      audio.playbackRate = playbackRateRef.current;
      setIsPlaying(true);
      const audioTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const resumeTarget = pendingResumeSecRef.current ?? unappliedResumeSecRef.current;
      const effectivePos =
        audioTime > 1
          ? audioTime
          : resumeTarget && resumeTarget > 0
            ? resumeTarget
            : audioTime;
      saveCheckpoint(effectivePos, true);
    };

    const handlePause = () => {
      isAttemptingPlayRef.current = false;
      setIsPlaying(false);
      persistCurrentSnapshot();
      if (Number.isFinite(audio.currentTime) && audio.currentTime > 2) {
        saveCheckpoint(audio.currentTime);
      }
    };

    const handleError = () => {
      const active = currentTrackRef.current;
      if (!active) return;
      const retryAutoPlay = isAttemptingPlayRef.current || shouldAutoPlayRef.current;
      isAttemptingPlayRef.current = false;
      setIsPlaying(false);

      if (refreshingOnlineTrackIdsRef.current.has(active.id)) {
        if (retryAutoPlay) {
          refreshAutoPlayPendingRef.current.add(active.id);
        }
        return;
      }

      if (canRefreshRestoredOnlineTrack(active)) {
        void refreshStaleOnlineTrack(
          active,
          retryAutoPlay,
          `Failed to load audio: ${active.title}`,
        );
        return;
      }

      const errKey = `${active.id}::${audio.currentSrc || active.streamUrl}`;
      if (errorToastedForTrackRef.current !== errKey) {
        errorToastedForTrackRef.current = errKey;
        toast.error(`Failed to load audio: ${active.title}`);
      }
    };

    const handleEnded = () => {
      isAttemptingPlayRef.current = false;
      if (sleepAtTrackEndRef.current) {
        setSleepAtTrackEnd(false);
        setIsPlaying(false);
        return;
      }

      const mode = loopModeRef.current;
      const idx = currentIndexRef.current;
      const len = playlistRef.current.length;

      if (mode === "one") {
        audio.currentTime = 0;
        setCurrentTime(0);
        playAudioElement();
        return;
      }

      if (idx >= 0 && idx < len - 1) {
        shouldAutoPlayRef.current = true;
        setCurrentIndex(idx + 1);
        setPlayNonce((n) => n + 1);
        return;
      }

      if (mode === "all" && len > 0) {
        if (len === 1) {
          audio.currentTime = 0;
          setCurrentTime(0);
          playAudioElement();
        } else {
          shouldAutoPlayRef.current = true;
          setCurrentIndex(0);
          setPlayNonce((n) => n + 1);
        }
        return;
      }

      setIsPlaying(false);
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("durationchange", handleDurationChange);
    audio.addEventListener("progress", handleProgress);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("error", handleError);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("durationchange", handleDurationChange);
      audio.removeEventListener("progress", handleProgress);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [canRefreshRestoredOnlineTrack, persistCurrentSnapshot, playAudioElement, refreshStaleOnlineTrack]);

  // Persist player snapshot on queue, track, speed, loop, or drawer state changes
  useEffect(() => {
    persistCurrentSnapshot();
  }, [playlist, currentIndex, playbackRate, loopMode, isDrawerOpen, persistCurrentSnapshot]);

  // Flush player snapshot when the tab hides or before the window unloads
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        persistCurrentSnapshot();
      }
    };
    const handleBeforeUnload = () => {
      persistCurrentSnapshot();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [persistCurrentSnapshot]);

  // Automatically fetch synced lyrics (supports both local work files and online stream lyricsUrl)
  useEffect(() => {
    const lyricsUrl = currentTrack?.lyricsUrl;
    const workCode = currentTrack?.workCode;
    const relPath = currentTrack?.relPath;
    const isOnline = currentTrack?.source === "online";

    if (!lyricsUrl && (isOnline || !workCode || !relPath)) {
      setLyrics([]);
      setLyricsSourceFile(null);
      setLyricsLoading(false);
      return;
    }

    let active = true;
    setLyricsLoading(true);
    setLyrics([]);
    setLyricsSourceFile(null);

    const requestPromise = lyricsUrl
      ? api.getOnlineMediaLyrics(lyricsUrl)
      : api.getMediaLyrics(workCode!, relPath!);

    requestPromise
      .then((res) => {
        if (!active) return;
        if (res.found && Array.isArray(res.lines)) {
          setLyrics(res.lines);
          setLyricsSourceFile(res.source_file ?? null);
        } else {
          setLyrics([]);
          setLyricsSourceFile(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setLyrics([]);
        setLyricsSourceFile(null);
      })
      .finally(() => {
        if (active) {
          setLyricsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentTrack?.id, currentTrack?.source, currentTrack?.lyricsUrl, currentTrack?.workCode, currentTrack?.relPath]);

  const hasSleepCountdown = sleepRemainingSec !== null && sleepRemainingSec > 0;

  useEffect(() => {
    if (!hasSleepCountdown) return;

    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null || prev <= 0) return prev;
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [hasSleepCountdown]);

  useEffect(() => {
    if (sleepRemainingSec === 0) {
      audioRef.current?.pause();
      setSleepRemainingSec(null);
    }
  }, [sleepRemainingSec]);

  const activeLyricIndex = useMemo(() => {
    if (lyrics.length === 0) return -1;
    const posMs = currentTime * 1000;
    let active = -1;
    for (let i = 0; i < lyrics.length; i += 1) {
      if (lyrics[i].ms <= posMs) {
        active = i;
      } else {
        break;
      }
    }
    return active;
  }, [lyrics, currentTime]);

  const playTrack = useCallback(
    (track: PlayerTrack) => {
      resetTrackRefreshState();
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      shouldAutoPlayRef.current = true;
      setPlaylist([track]);
      setCurrentIndex(0);
      setPlayNonce((n) => n + 1);
    },
    [resetTrackRefreshState],
  );

  const playQueue = useCallback(
    (tracks: PlayerTrack[], startIndex = 0, startSec?: number) => {
      resetTrackRefreshState();
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      if (tracks.length === 0) {
        shouldAutoPlayRef.current = false;
        setPlaylist([]);
        setCurrentIndex(-1);
        setIsDrawerOpen(false);
        return;
      }
      const clampedIndex = Math.min(Math.max(0, startIndex), tracks.length - 1);
      if (typeof startSec === "number" && startSec > 0) {
        pendingResumeSecRef.current = startSec;
      }
      shouldAutoPlayRef.current = true;
      setPlaylist(tracks);
      setCurrentIndex(clampedIndex);
      setPlayNonce((n) => n + 1);
    },
    [resetTrackRefreshState],
  );

  const appendToQueue = useCallback(
    (tracks: PlayerTrack[]) => {
      if (tracks.length === 0) return;
      const currentList = playlistRef.current;
      const existingIds = new Set(currentList.map((item) => item.id));
      const additions = tracks.filter((item) => !existingIds.has(item.id));
      if (additions.length === 0) return;

      resetTrackRefreshState(additions.map((track) => track.id));

      const wasEmpty = currentList.length === 0 || currentIndexRef.current < 0;
      setPlaylist((prev) => {
        const prevIds = new Set(prev.map((item) => item.id));
        const nextAdditions = tracks.filter((item) => !prevIds.has(item.id));
        if (nextAdditions.length === 0) return prev;
        return [...prev, ...nextAdditions];
      });

      if (wasEmpty) {
        shouldAutoPlayRef.current = false;
        setCurrentIndex(0);
      }
    },
    [resetTrackRefreshState],
  );

  const playNextInQueue = useCallback(
    (tracks: PlayerTrack[]) => {
      if (tracks.length === 0) return;
      const currentList = playlistRef.current;
      if (currentList.length === 0 || currentIndexRef.current < 0) {
        playQueue(tracks, 0);
        return;
      }
      resetTrackRefreshState(tracks.map((track) => track.id));
      const insertAt = currentIndexRef.current + 1;
      setPlaylist((prev) => {
        const next = [...prev];
        next.splice(insertAt, 0, ...tracks);
        return next;
      });
    },
    [playQueue, resetTrackRefreshState],
  );

  const removeTrackFromQueue = useCallback((index: number) => {
    const prevList = playlistRef.current;
    if (index < 0 || index >= prevList.length) return;

    const prevIdx = currentIndexRef.current;
    const nextList = prevList.filter((_, idx) => idx !== index);
    let nextIdx = prevIdx;
    if (index < prevIdx) {
      nextIdx = prevIdx - 1;
    } else if (index === prevIdx) {
      nextIdx = nextList.length === 0 ? -1 : Math.min(prevIdx, nextList.length - 1);
    }

    const isRemovingCurrent = index === prevIdx;
    if (isRemovingCurrent) {
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
    }

    playlistRef.current = nextList;
    currentIndexRef.current = nextIdx;
    setPlaylist(nextList);
    setCurrentIndex(nextIdx);

    if (isRemovingCurrent && nextList.length > 0) {
      shouldAutoPlayRef.current = Boolean(audioRef.current && !audioRef.current.paused);
      setPlayNonce((n) => n + 1);
    }
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const active = currentTrackRef.current;
    if (!audio || !active) return;
    if (audio.paused) {
      playAudioElement("Unable to resume audio playback");
    } else {
      audio.pause();
    }
  }, [playAudioElement]);

  const seek = useCallback(
    (sec: number) => {
      const audio = audioRef.current;
      const active = currentTrackRef.current;
      if (!audio || !active) return;
      const maxDur = Number.isFinite(audio.duration)
        ? audio.duration
        : active.durationHint && Number.isFinite(active.durationHint)
          ? active.durationHint
          : Infinity;
      const clamped = Math.min(Math.max(0, sec), maxDur);
      unappliedResumeSecRef.current = null;
      if (audio.readyState === 0) {
        pendingResumeSecRef.current = clamped;
      } else {
        pendingResumeSecRef.current = null;
        audio.currentTime = clamped;
      }
      setCurrentTime(clamped);
      persistCurrentSnapshot(clamped);
    },
    [persistCurrentSnapshot],
  );

  const skip = useCallback(
    (deltaSec: number) => {
      const audio = audioRef.current;
      if (!audio || !currentTrackRef.current) return;
      const base =
        audio.readyState === 0
          ? currentTimeRef.current
          : Number.isFinite(audio.currentTime)
            ? audio.currentTime
            : currentTimeRef.current;
      seek(base + deltaSec);
    },
    [seek],
  );

  const next = useCallback(() => {
    const len = playlistRef.current.length;
    const idx = currentIndexRef.current;
    if (len === 0) return;
    if (idx < len - 1) {
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      shouldAutoPlayRef.current = true;
      setCurrentIndex(idx + 1);
      setPlayNonce((n) => n + 1);
      return;
    }
    if (loopModeRef.current === "all") {
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      shouldAutoPlayRef.current = true;
      setCurrentIndex(0);
      setPlayNonce((n) => n + 1);
    }
  }, []);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    const len = playlistRef.current.length;
    const idx = currentIndexRef.current;
    if (len === 0) return;

    if (audio && audio.currentTime > 3) {
      seek(0);
      return;
    }

    if (idx > 0) {
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      shouldAutoPlayRef.current = true;
      setCurrentIndex(idx - 1);
      setPlayNonce((n) => n + 1);
      return;
    }

    if (loopModeRef.current === "all") {
      pendingResumeSecRef.current = null;
      unappliedResumeSecRef.current = null;
      shouldAutoPlayRef.current = true;
      setCurrentIndex(len - 1);
      setPlayNonce((n) => n + 1);
      return;
    }

    seek(0);
  }, [seek]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.min(1, Math.max(0, v));
    setVolumeState(clamped);
    if (clamped > 0) {
      setIsMuted(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    if (!nextMuted && volumeRef.current === 0) {
      setVolumeState(0.5);
    }
    setIsMuted(nextMuted);
  }, []);

  const setPlaybackRate = useCallback((r: PlaybackRate) => {
    setPlaybackRateState(r);
  }, []);

  const cycleLoop = useCallback(() => {
    setLoopMode((prevMode) => {
      if (prevMode === "none") return "one";
      if (prevMode === "one") return "all";
      return "none";
    });
  }, []);

  const setStreamQuality = useCallback((quality: StreamQualityMode) => {
    if (streamQualityRef.current === quality) return;
    const audio = audioRef.current;
    const audioTime =
      audio && Number.isFinite(audio.currentTime) && audio.currentTime > 0
        ? audio.currentTime
        : null;
    const resumeSec =
      audioTime ?? unappliedResumeSecRef.current ?? pendingResumeSecRef.current;
    if (resumeSec !== null && resumeSec > 0) {
      pendingResumeSecRef.current = resumeSec;
    }
    unappliedResumeSecRef.current = null;
    if (audio && !audio.paused) {
      shouldAutoPlayRef.current = true;
    }
    streamQualityRef.current = quality;
    setStreamQualityState(quality);
  }, []);

  const setAbLoopPointA = useCallback(() => {
    const audio = audioRef.current;
    const pos =
      audio && audio.readyState > 0 && Number.isFinite(audio.currentTime)
        ? audio.currentTime
        : currentTimeRef.current;
    setAbLoopA(pos);
    if (abLoopBRef.current !== null && abLoopBRef.current <= pos) {
      setAbLoopB(null);
    }
  }, []);

  const setAbLoopPointB = useCallback(() => {
    const audio = audioRef.current;
    const pos =
      audio && audio.readyState > 0 && Number.isFinite(audio.currentTime)
        ? audio.currentTime
        : currentTimeRef.current;
    const startA = abLoopARef.current ?? 0;
    if (pos > startA + 0.5) {
      if (abLoopARef.current === null) {
        setAbLoopA(0);
      }
      setAbLoopB(pos);
    }
  }, []);

  const clearAbLoop = useCallback(() => {
    setAbLoopA(null);
    setAbLoopB(null);
  }, []);

  const setSleepTimer = useCallback((minutes: SleepTimerOption) => {
    if (minutes === null) {
      setSleepRemainingSec(null);
      setSleepAtTrackEnd(false);
      return;
    }
    if (minutes === "track") {
      setSleepRemainingSec(null);
      setSleepAtTrackEnd(true);
      return;
    }
    setSleepAtTrackEnd(false);
    setSleepRemainingSec(Math.max(1, Math.round(minutes * 60)));
  }, []);

  const clearQueue = useCallback(() => {
    shouldAutoPlayRef.current = false;
    isAttemptingPlayRef.current = false;
    pendingResumeSecRef.current = null;
    unappliedResumeSecRef.current = null;
    resetTrackRefreshState();
    clearPlayerSnapshot();
    setPlaylist([]);
    setCurrentIndex(-1);
    setLyrics([]);
    setLyricsSourceFile(null);
    setAbLoopA(null);
    setAbLoopB(null);
    setSleepRemainingSec(null);
    setSleepAtTrackEnd(false);
    setIsDrawerOpen(false);
  }, [resetTrackRefreshState]);

  // Wire navigator.mediaSession for OS hardware media controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    if (!currentTrack) {
      ms.metadata = null;
      return;
    }
    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.workCode || "ASMR.ONE Studio",
        album: currentTrack.workTitle || currentTrack.folderPath || "ASMR.ONE",
        artwork: currentTrack.coverUrl
          ? [{ src: currentTrack.coverUrl, sizes: "512x512", type: "image/jpeg" }]
          : [],
      });
      ms.setActionHandler("play", () => {
        const audio = audioRef.current;
        if (audio && audio.paused) {
          togglePlay();
        }
      });
      ms.setActionHandler("pause", () => {
        const audio = audioRef.current;
        if (audio && !audio.paused) {
          audio.pause();
        }
      });
      ms.setActionHandler("previoustrack", () => prev());
      ms.setActionHandler("nexttrack", () => next());
      ms.setActionHandler("seekbackward", () => skip(-10));
      ms.setActionHandler("seekforward", () => skip(10));
      ms.setActionHandler("seekto", (details) => {
        if (typeof details.seekTime === "number") {
          seek(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported mediaSession action handlers
    }
  }, [currentTrack, togglePlay, prev, next, skip, seek]);

  // Global keyboard shortcuts when not typing in inputs or inside modal dialogs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!currentTrackRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Do not hijack Space/Arrow keys when a modal dialog (Video/Lightbox/Text/Inspector) is open
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }

      const target = e.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
        if (
          e.code === "Space" &&
          (tag === "BUTTON" || tag === "A" || target.getAttribute("role") === "button")
        ) {
          return;
        }
      }

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        skip(-10);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        skip(10);
      } else if (e.key === "Escape" && isDrawerOpenRef.current) {
        e.preventDefault();
        setIsDrawerOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [togglePlay, skip]);

  const value = useMemo<PlayerContextValue>(
    () => ({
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
      abLoopA,
      abLoopB,
      sleepRemainingSec,
      sleepAtTrackEnd,
      lyrics,
      lyricsSourceFile,
      lyricsLoading,
      activeLyricIndex,
      isDrawerOpen,
      setIsDrawerOpen,
      playTrack,
      playQueue,
      appendToQueue,
      playNextInQueue,
      removeTrackFromQueue,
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
      setAbLoopPointA,
      setAbLoopPointB,
      clearAbLoop,
      setSleepTimer,
      clearQueue,
    }),
    [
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
      abLoopA,
      abLoopB,
      sleepRemainingSec,
      sleepAtTrackEnd,
      lyrics,
      lyricsSourceFile,
      lyricsLoading,
      activeLyricIndex,
      isDrawerOpen,
      playTrack,
      playQueue,
      appendToQueue,
      playNextInQueue,
      removeTrackFromQueue,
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
      setAbLoopPointA,
      setAbLoopPointB,
      clearAbLoop,
      setSleepTimer,
      clearQueue,
    ],
  );

  return (
    <PlayerTrackOnlyContext.Provider value={currentTrack}>
      <PlayerContext.Provider value={value}>
        <audio ref={audioRef} preload="metadata" className="hidden" />
        {children}
      </PlayerContext.Provider>
    </PlayerTrackOnlyContext.Provider>
  );
}

export function useCurrentTrack(): PlayerTrack | null {
  return useContext(PlayerTrackOnlyContext);
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return ctx;
}

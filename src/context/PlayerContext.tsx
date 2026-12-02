import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  EMPTY_PLACEHOLDER_TRACK,
  getTrackById,
  type Track,
} from '../data/catalog';
import {
  fetchTrendingTracks,
  getCachedFallbackStreamUrl,
  resolveFallbackStreamUrl,
} from '../services/onlineMusic';
import { useLibrary } from './LibraryContext';

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerContextValue {
  currentTrack: Track;
  queue: Track[];
  isPlaying: boolean;
  isBuffering: boolean;
  audioError: string | null;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  analyser: AnalyserNode | null;
  isNowPlayingOpen: boolean;
  isQueueOpen: boolean;
  playTrack: (track: Track, newQueue?: Track[]) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  seek: (seconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  addToQueue: (track: Track) => void;
  playNextInQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  setNowPlayingOpen: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  retryPlayback: () => void;
}

interface PlayerTimeValue {
  currentTime: number;
  duration: number;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const PlayerTimeContext = createContext<PlayerTimeValue>({
  currentTime: 0,
  duration: 0,
});

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { recordPlay } = useLibrary();

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track>(EMPTY_PLACEHOLDER_TRACK);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [isNowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [isQueueOpen, setQueueOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recordedTrackRef = useRef<string | null>(null);
  const playRequestIdRef = useRef(0);
  const streamFallbackTriedRef = useRef<Set<string>>(new Set());

  // Refs for latest state inside event listeners
  const queueRef = useRef(queue);
  const currentTrackRef = useRef(currentTrack);
  const isPlayingRef = useRef(isPlaying);
  const shuffleRef = useRef(shuffle);
  const repeatModeRef = useRef(repeatMode);
  const durationRef = useRef(duration);
  const isMutedRef = useRef(isMuted);

  queueRef.current = queue;
  currentTrackRef.current = currentTrack;
  isPlayingRef.current = isPlaying;
  shuffleRef.current = shuffle;
  repeatModeRef.current = repeatMode;
  durationRef.current = duration;
  isMutedRef.current = isMuted;

  const ensureAudioGraph = useCallback(async () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    if (!audioCtxRef.current) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioContextCtor();
      const node = ctx.createAnalyser();
      node.fftSize = 512;
      node.smoothingTimeConstant = 0.78;

      const source = ctx.createMediaElementSource(audioEl);
      source.connect(node);
      node.connect(ctx.destination);

      audioCtxRef.current = ctx;
      sourceRef.current = source;
      analyserRef.current = node;
      setAnalyser(node);
    }

    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
  }, []);

  const resolveAudioSrc = useCallback(async (track: Track): Promise<string | null> => {
    const cachedDirect = getCachedFallbackStreamUrl(track.id);
    if (cachedDirect) {
      return cachedDirect;
    }
    if (
      track.audioUrl &&
      (track.audioUrl.startsWith('/api/') || track.audioUrl.startsWith('https://'))
    ) {
      return track.audioUrl;
    }
    return null;
  }, []);

  const loadAndPlay = useCallback(
    async (track: Track) => {
      const audioEl = audioRef.current;
      if (!audioEl || track.id === '__loading__') return;

      const reqId = ++playRequestIdRef.current;
      setAudioError(null);
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(track.duration);

      try {
        await ensureAudioGraph();
        if (reqId !== playRequestIdRef.current) return;

        const targetSrc = await resolveAudioSrc(track);
        if (reqId !== playRequestIdRef.current) return;
        if (!targetSrc) {
          setIsPlaying(false);
          setIsBuffering(false);
          setAudioError('Online audio stream unavailable for this track.');
          return;
        }

        if (audioEl.src !== targetSrc && !audioEl.src.endsWith(targetSrc)) {
          if (!audioEl.paused) {
            audioEl.pause();
          }
          audioEl.src = targetSrc;
          audioEl.load();
        }

        await audioEl.play();
        if (reqId !== playRequestIdRef.current) {
          audioEl.pause();
          return;
        }

        setIsPlaying(true);
        setIsBuffering(false);

        if (recordedTrackRef.current !== track.id) {
          recordedTrackRef.current = track.id;
          void recordPlay(track.id);
        }
      } catch (err) {
        const isAbort =
          (err instanceof DOMException && err.name === 'AbortError') ||
          reqId !== playRequestIdRef.current;
        if (isAbort) {
          setIsBuffering(false);
          return;
        }
        console.error('Audio playback failed:', err);
        setIsPlaying(false);
        setIsBuffering(false);
        setAudioError('Playback was interrupted. Click play to retry.');
      }
    },
    [ensureAudioGraph, resolveAudioSrc, recordPlay]
  );

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[]) => {
      if (newQueue && newQueue.length > 0) {
        setQueue(newQueue);
      } else if (!queueRef.current.some((t) => t.id === track.id)) {
        setQueue((prev) => [track, ...prev]);
      }
      setCurrentTrack(track);
      recordedTrackRef.current = null;
      void loadAndPlay(track);
    },
    [loadAndPlay]
  );

  const nextTrack = useCallback(() => {
    const activeQueue = queueRef.current;
    if (activeQueue.length === 0) return;

    const currentIdx = activeQueue.findIndex(
      (t) => t.id === currentTrackRef.current.id
    );

    let nextItem: Track;
    if (shuffleRef.current && activeQueue.length > 1) {
      let randIdx = Math.floor(Math.random() * activeQueue.length);
      if (randIdx === currentIdx) {
        randIdx = (currentIdx + 1) % activeQueue.length;
      }
      nextItem = activeQueue[randIdx];
    } else {
      const nextIdx = (currentIdx + 1) % activeQueue.length;
      nextItem = activeQueue[nextIdx];
    }

    setCurrentTrack(nextItem);
    recordedTrackRef.current = null;
    void loadAndPlay(nextItem);
  }, [loadAndPlay]);

  const previousTrack = useCallback(() => {
    const audioEl = audioRef.current;
    if (audioEl && audioEl.currentTime > 3) {
      audioEl.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const activeQueue = queueRef.current;
    if (activeQueue.length === 0) return;
    const currentIdx = activeQueue.findIndex(
      (t) => t.id === currentTrackRef.current.id
    );
    const prevIdx =
      currentIdx <= 0 ? activeQueue.length - 1 : currentIdx - 1;
    const prevItem = activeQueue[prevIdx];
    setCurrentTrack(prevItem);
    recordedTrackRef.current = null;
    void loadAndPlay(prevItem);
  }, [loadAndPlay]);

  const togglePlayPause = useCallback(async () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    if (isPlayingRef.current || (!audioEl.paused && !audioEl.ended)) {
      playRequestIdRef.current += 1;
      audioEl.pause();
      setIsPlaying(false);
      setIsBuffering(false);
    } else {
      if (!audioEl.src) {
        void loadAndPlay(currentTrackRef.current);
      } else {
        const reqId = ++playRequestIdRef.current;
        try {
          setAudioError(null);
          await ensureAudioGraph();
          if (reqId !== playRequestIdRef.current) return;

          await audioEl.play();
          if (reqId !== playRequestIdRef.current) {
            audioEl.pause();
            return;
          }

          setIsPlaying(true);
          if (recordedTrackRef.current !== currentTrackRef.current.id) {
            recordedTrackRef.current = currentTrackRef.current.id;
            void recordPlay(currentTrackRef.current.id);
          }
        } catch (err) {
          const isAbort =
            (err instanceof DOMException && err.name === 'AbortError') ||
            reqId !== playRequestIdRef.current;
          if (isAbort) {
            setIsBuffering(false);
            return;
          }
          console.error('Resume failed:', err);
          setAudioError('Unable to start audio playback. Click play to retry.');
        }
      }
    }
  }, [ensureAudioGraph, loadAndPlay, recordPlay]);

  const seek = useCallback((seconds: number) => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    const maxDur = audioEl.duration || durationRef.current;
    const clamped = Math.max(0, Math.min(seconds, maxDur));
    audioEl.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const seekBy = useCallback((deltaSeconds: number) => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    const maxDur = audioEl.duration || durationRef.current;
    const clamped = Math.max(0, Math.min(audioEl.currentTime + deltaSeconds, maxDur));
    audioEl.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      if (clamped > 0 && isMutedRef.current) {
        audioRef.current.muted = false;
        setIsMuted(false);
      }
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) =>
      prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
    );
  }, []);

  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => {
      if (prev.some((t) => t.id === track.id)) {
        return prev;
      }
      return [...prev, track];
    });
  }, []);

  const playNextInQueue = useCallback((track: Track) => {
    setQueue((prev) => {
      const filtered = prev.filter((t) => t.id !== track.id);
      const currIdx = filtered.findIndex(
        (t) => t.id === currentTrackRef.current.id
      );
      const insertAt = currIdx >= 0 ? currIdx + 1 : 0;
      const copy = [...filtered];
      copy.splice(insertAt, 0, track);
      return copy;
    });
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([currentTrackRef.current]);
  }, []);

  const retryPlayback = useCallback(() => {
    const fresh =
      getTrackById(currentTrackRef.current.id) ??
      currentTrackRef.current;
    if (fresh.id !== '__loading__') {
      void loadAndPlay(fresh);
    }
  }, [loadAndPlay]);

  // Seed initial player queue with live trending online songs when ready
  useEffect(() => {
    const controller = new AbortController();
    fetchTrendingTracks(15, controller.signal)
      .then((tracks) => {
        if (controller.signal.aborted || tracks.length === 0) return;
        setQueue((prev) => (prev.length === 0 ? tracks : prev));
        setCurrentTrack((prev) => {
          if (prev.id === '__loading__') {
            setDuration(tracks[0].duration);
            return tracks[0];
          }
          return prev;
        });
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
    };
  }, []);

  // Initialize hidden <audio> element once
  useEffect(() => {
    const audioEl = new Audio();
    audioEl.preload = 'metadata';
    audioEl.crossOrigin = 'anonymous';
    audioEl.volume = volume;
    audioRef.current = audioEl;

    const handleTimeUpdate = () => {
      setCurrentTime(audioEl.currentTime);
    };
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        setDuration(audioEl.duration);
      }
      setIsBuffering(false);
    };
    const handleWaiting = () => setIsBuffering(true);
    const handleCanPlay = () => setIsBuffering(false);
    const handleError = () => {
      const currentSrc = audioEl.getAttribute('src');
      if (!currentSrc) return;

      const track = currentTrackRef.current;
      if (
        currentSrc.startsWith('/api/music/stream/') &&
        !streamFallbackTriedRef.current.has(track.id)
      ) {
        streamFallbackTriedRef.current.add(track.id);
        const reqId = playRequestIdRef.current;
        void resolveFallbackStreamUrl(track).then((directUrl) => {
          if (!directUrl || reqId !== playRequestIdRef.current) {
            setIsBuffering(false);
            setIsPlaying(false);
            setAudioError('Audio stream could not be loaded.');
            return;
          }
          audioEl.src = directUrl;
          audioEl.load();
          void audioEl.play().then(
            () => {
              if (reqId === playRequestIdRef.current) {
                setIsPlaying(true);
                setIsBuffering(false);
              }
            },
            () => {
              if (reqId === playRequestIdRef.current) {
                setIsBuffering(false);
                setIsPlaying(false);
                setAudioError('Audio stream could not be loaded.');
              }
            }
          );
        });
        return;
      }

      setIsBuffering(false);
      setIsPlaying(false);
      setAudioError('Audio stream could not be loaded.');
    };
    const handleEnded = () => {
      if (repeatModeRef.current === 'one') {
        const reqId = ++playRequestIdRef.current;
        audioEl.currentTime = 0;
        audioEl.play().catch((err) => {
          if (
            (err instanceof DOMException && err.name === 'AbortError') ||
            reqId !== playRequestIdRef.current
          ) {
            return;
          }
          console.error('Repeat playback failed:', err);
        });
        return;
      }

      const activeQueue = queueRef.current;
      const currentIdx = activeQueue.findIndex(
        (t) => t.id === currentTrackRef.current.id
      );
      const isLast = currentIdx === activeQueue.length - 1;

      if (repeatModeRef.current === 'off' && isLast && !shuffleRef.current) {
        setIsPlaying(false);
        setCurrentTime(0);
        return;
      }

      nextTrack();
    };

    audioEl.addEventListener('timeupdate', handleTimeUpdate);
    audioEl.addEventListener('loadedmetadata', handleLoadedMetadata);
    audioEl.addEventListener('waiting', handleWaiting);
    audioEl.addEventListener('canplay', handleCanPlay);
    audioEl.addEventListener('error', handleError);
    audioEl.addEventListener('ended', handleEnded);

    return () => {
      playRequestIdRef.current += 1;
      audioEl.pause();
      audioEl.removeEventListener('timeupdate', handleTimeUpdate);
      audioEl.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audioEl.removeEventListener('waiting', handleWaiting);
      audioEl.removeEventListener('canplay', handleCanPlay);
      audioEl.removeEventListener('error', handleError);
      audioEl.removeEventListener('ended', handleEnded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const contextValue = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      queue,
      isPlaying,
      isBuffering,
      audioError,
      volume,
      isMuted,
      shuffle,
      repeatMode,
      analyser,
      isNowPlayingOpen,
      isQueueOpen,
      playTrack,
      togglePlayPause,
      nextTrack,
      previousTrack,
      seek,
      seekBy,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeatMode,
      addToQueue,
      playNextInQueue,
      removeFromQueue,
      clearQueue,
      setNowPlayingOpen,
      setQueueOpen,
      retryPlayback,
    }),
    [
      currentTrack,
      queue,
      isPlaying,
      isBuffering,
      audioError,
      volume,
      isMuted,
      shuffle,
      repeatMode,
      analyser,
      isNowPlayingOpen,
      isQueueOpen,
      playTrack,
      togglePlayPause,
      nextTrack,
      previousTrack,
      seek,
      seekBy,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeatMode,
      addToQueue,
      playNextInQueue,
      removeFromQueue,
      clearQueue,
      retryPlayback,
    ]
  );

  const timeValue = useMemo<PlayerTimeValue>(
    () => ({ currentTime, duration }),
    [currentTime, duration]
  );

  return (
    <PlayerContext.Provider value={contextValue}>
      <PlayerTimeContext.Provider value={timeValue}>
        {children}
      </PlayerTimeContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used inside PlayerProvider');
  }
  return ctx;
}

export function usePlayerTime(): PlayerTimeValue {
  return useContext(PlayerTimeContext);
}

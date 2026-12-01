import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlayer, usePlayerTime } from '../context/PlayerContext';
import { useLibrary, type VisualizerStyle } from '../context/LibraryContext';
import { formatTime } from '../utils/format';
import { extractArtworkPalette, type ExtractedPalette } from '../utils/colorExtract';
import { AudioVisualizer } from './AudioVisualizer';
import type { Track } from '../data/catalog';

interface NowPlayingOverlayProps {
  onOpenAddToPlaylist: (track: Track) => void;
}

const VISUALIZER_STYLES: { id: VisualizerStyle; label: string }[] = [
  { id: 'bars', label: 'Bars' },
  { id: 'radial', label: 'Radial' },
  { id: 'wave', label: 'Wave' },
  { id: 'particles', label: 'Particles' },
];

export function NowPlayingOverlay({
  onOpenAddToPlaylist,
}: NowPlayingOverlayProps) {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    isNowPlayingOpen,
    setNowPlayingOpen,
    setQueueOpen,
    togglePlayPause,
    nextTrack,
    previousTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
  } = usePlayer();
  const { currentTime, duration } = usePlayerTime();

  const { isFavorite, toggleFavorite, visualizerStyle, setVisualizerStyle } =
    useLibrary();

  const [focusMode, setFocusMode] = useState<'split' | 'visualizer'>('split');
  const [artworkPalette, setArtworkPalette] = useState<ExtractedPalette>({
    accentColor: currentTrack.accentColor,
    glowColor: currentTrack.glowColor,
    secondaryGlow: currentTrack.glowColor,
  });
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setArtworkPalette({
      accentColor: currentTrack.accentColor,
      glowColor: currentTrack.glowColor,
      secondaryGlow: currentTrack.glowColor,
    });
    void extractArtworkPalette(
      currentTrack.coverUrl,
      currentTrack.accentColor,
      currentTrack.glowColor
    ).then((palette) => {
      if (!cancelled) {
        setArtworkPalette(palette);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack.id, currentTrack.coverUrl, currentTrack.accentColor, currentTrack.glowColor]);

  const liked = isFavorite(currentTrack.id);
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const bar = barRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seek(ratio * duration);
  };

  return (
    <AnimatePresence>
      {isNowPlayingOpen && (
        <motion.div
          key="now-playing-overlay"
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 28 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0c0609]"
        >
          {/* Dynamic full-bleed song-artwork atmospheric backdrop */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <AnimatePresence mode="sync">
              <motion.div
                key={currentTrack.coverUrl}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: 'easeInOut' }}
                className="absolute inset-0"
              >
                <img
                  src={currentTrack.coverUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-full w-full scale-125 object-cover blur-[85px] saturate-[1.85] brightness-[0.62] sm:blur-[110px]"
                />
                <img
                  src={currentTrack.coverUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full rotate-180 scale-150 object-cover opacity-40 mix-blend-screen blur-[120px] saturate-150"
                />
              </motion.div>
            </AnimatePresence>

            {/* Extracted dominant color glow highlights */}
            <div
              className="absolute inset-0 transition-all duration-700"
              style={{
                background: `radial-gradient(circle at 26% 28%, ${artworkPalette.glowColor}, transparent 58%), radial-gradient(circle at 76% 72%, ${artworkPalette.secondaryGlow}, transparent 58%)`,
              }}
            />

            {/* Balanced dark scrim for crisp readability across bright or dark covers */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(8, 5, 8, 0.42) 0%, rgba(8, 5, 8, 0.28) 42%, rgba(7, 4, 7, 0.72) 100%)',
              }}
            />
          </div>

          {/* Top Bar */}
          <header className="relative z-10 flex shrink-0 items-center justify-between gap-2 px-3.5 py-3 sm:gap-4 sm:px-6 sm:py-4 md:px-10 md:py-6">
            <button
              type="button"
              onClick={() => setNowPlayingOpen(false)}
              aria-label="Minimize Now Playing"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-black/25 text-white/85 backdrop-blur-md transition-colors hover:bg-white/[0.14] hover:text-white sm:h-10 sm:w-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <ChevronDown className="h-5 w-5" />
            </button>

            {/* Segmented Mode Controls */}
            <div className="flex min-w-0 items-center">
              <div className="flex items-center rounded-full border border-white/[0.14] bg-black/25 p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setFocusMode('split')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors sm:px-3 sm:py-1.5 sm:text-xs whitespace-nowrap ${
                    focusMode === 'split'
                      ? 'bg-white text-zinc-950'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  Studio View
                </button>
                <button
                  type="button"
                  onClick={() => setFocusMode('visualizer')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors sm:px-3 sm:py-1.5 sm:text-xs whitespace-nowrap ${
                    focusMode === 'visualizer'
                      ? 'bg-white text-zinc-950'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  Full Visualizer
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNowPlayingOpen(false);
                setQueueOpen(true);
              }}
              aria-label="Open queue"
              className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/[0.14] bg-black/25 px-3 text-xs font-medium text-white/85 backdrop-blur-md transition-colors hover:bg-white/[0.14] hover:text-white sm:h-10 sm:px-3.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <ListMusic className="h-4 w-4" />
              <span className="hidden sm:inline">Queue</span>
            </button>
          </header>

          {/* Main Stage */}
          <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col justify-between gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:gap-6 sm:px-6 md:px-10 md:pb-10">
            {focusMode === 'visualizer' ? (
              <div className="relative flex min-h-[200px] flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-black/20 backdrop-blur-md">
                <AudioVisualizer
                  styleMode={visualizerStyle}
                  accentColor={artworkPalette.accentColor}
                  className="min-h-0 flex-1"
                />

                {/* Visualizer Style Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.07] bg-black/40 px-3 py-2.5 sm:px-4 sm:py-3">
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <img
                      src={currentTrack.coverUrl}
                      alt={currentTrack.albumTitle}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 shrink-0 rounded-md border border-white/[0.1] object-cover sm:h-10 sm:w-10"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white sm:text-sm">
                        {currentTrack.title}
                      </p>
                      <p className="truncate text-[11px] text-white/75 sm:text-xs">
                        {currentTrack.sourceLabel
                          ? `${currentTrack.artist} · ${currentTrack.genre} · ${currentTrack.sourceLabel}`
                          : `${currentTrack.artist} · ${currentTrack.bpm} BPM · ${currentTrack.musicalKey}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] p-1">
                    {VISUALIZER_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => void setVisualizerStyle(st.id)}
                        className={`rounded-full px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs whitespace-nowrap ${
                          visualizerStyle === st.id
                            ? 'bg-white text-zinc-950'
                            : 'text-white/75 hover:text-white'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="no-scrollbar flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overscroll-contain py-2">
                <div className="flex w-full max-w-[380px] flex-col items-center gap-5 sm:max-w-[420px] sm:gap-6">
                  {/* Album Thumbnail */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentTrack.id}
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.25 }}
                      className="relative aspect-square w-full max-w-[250px] overflow-hidden rounded-2xl border border-white/[0.16] shadow-2xl sm:max-w-[340px] md:max-w-[380px]"
                      style={{
                        boxShadow: `0 28px 80px -16px ${artworkPalette.glowColor}`,
                      }}
                    >
                      <img
                        src={currentTrack.coverUrl}
                        alt={currentTrack.albumTitle}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </motion.div>
                  </AnimatePresence>

                  {/* Track Title, Artist & Actions */}
                  <div className="flex w-full items-center justify-between gap-3 sm:gap-4">
                    <div className="min-w-0 flex-1 text-left">
                      <h2 className="font-display truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
                        {currentTrack.title}
                      </h2>
                      <p className="mt-0.5 truncate text-sm text-white/85 sm:text-base">
                        {currentTrack.artist}
                      </p>
                      <p className="mt-1 truncate text-[11px] font-medium text-white/60 sm:text-xs">
                        {currentTrack.sourceLabel
                          ? `${currentTrack.albumTitle} · ${currentTrack.genre} · ${currentTrack.sourceLabel}`
                          : `${currentTrack.albumTitle} · ${currentTrack.genre}`}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(currentTrack.id)}
                        aria-label={liked ? 'Unlike track' : 'Like track'}
                        className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors sm:h-11 sm:w-11 ${
                          liked
                            ? 'border-[#dfff00]/45 bg-[#dfff00]/15 text-[#dfff00]'
                            : 'border-white/20 bg-white/[0.06] text-white/80 hover:bg-white/[0.14] hover:text-white'
                        }`}
                      >
                        <Heart className={`h-4 w-4 sm:h-5 sm:w-5 ${liked ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAddToPlaylist(currentTrack)}
                        aria-label="Add to playlist"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white sm:h-11 sm:w-11"
                      >
                        <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Transport & Seek Controls */}
            <div className="mx-auto w-full max-w-3xl shrink-0 space-y-3 sm:space-y-4">
              {/* Seekbar */}
              <div className="space-y-1">
                <div
                  ref={barRef}
                  onClick={handleSeek}
                  role="slider"
                  aria-label="Seek track position"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(currentTime)}
                  tabIndex={0}
                  className="group relative flex h-5 cursor-pointer items-center"
                >
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.16]">
                    <div
                      className="h-full rounded-full transition-colors duration-500"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: artworkPalette.accentColor,
                      }}
                    />
                  </div>
                  <span
                    className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-white shadow transition-transform group-hover:scale-110"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono-tabular text-[11px] text-white/75 sm:text-xs">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Transport Buttons + Volume */}
              <div className="flex items-center justify-between gap-2 sm:gap-4">
                <div className="hidden items-center gap-2 sm:flex sm:w-36">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#dfff00] transition-colors hover:bg-[#dfff00]/12 hover:text-[#e9ff4d]"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                    aria-label="Volume"
                    className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-white/[0.18] accent-[#dfff00]"
                  />
                </div>

                <div className="mx-auto flex items-center gap-2.5 sm:gap-6">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    aria-label="Toggle shuffle"
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors sm:h-10 sm:w-10 ${
                      shuffle
                        ? 'bg-white/[0.1]'
                        : 'text-white/75 hover:text-white'
                    }`}
                    style={
                      shuffle ? { color: artworkPalette.accentColor } : undefined
                    }
                  >
                    <Shuffle className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={previousTrack}
                    aria-label="Previous track"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/[0.1] hover:text-white sm:h-11 sm:w-11"
                  >
                    <SkipBack className="h-5 w-5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void togglePlayPause()}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-zinc-950 shadow-xl transition-transform hover:scale-105 active:scale-95 sm:h-14 sm:w-14"
                    style={{
                      boxShadow: `0 12px 32px -6px ${artworkPalette.glowColor}`,
                    }}
                  >
                    {isBuffering ? (
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-900 border-t-transparent" />
                    ) : isPlaying ? (
                      <Pause className="h-5 w-5 fill-current sm:h-6 sm:w-6" />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5 fill-current sm:h-6 sm:w-6" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={nextTrack}
                    aria-label="Next track"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/[0.1] hover:text-white sm:h-11 sm:w-11"
                  >
                    <SkipForward className="h-5 w-5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={cycleRepeatMode}
                    aria-label={`Repeat mode: ${repeatMode}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors sm:h-10 sm:w-10 ${
                      repeatMode !== 'off'
                        ? 'bg-white/[0.1]'
                        : 'text-white/75 hover:text-white'
                    }`}
                    style={
                      repeatMode !== 'off'
                        ? { color: artworkPalette.accentColor }
                        : undefined
                    }
                  >
                    {repeatMode === 'one' ? (
                      <Repeat1 className="h-4 w-4" />
                    ) : (
                      <Repeat className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="hidden sm:block sm:w-36" />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

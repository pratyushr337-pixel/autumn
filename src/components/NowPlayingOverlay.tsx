import React, { useRef, useState } from 'react';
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
import { AudioVisualizer } from './AudioVisualizer';
import { WaterRippleSurface } from './WaterRippleSurface';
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
  const barRef = useRef<HTMLDivElement | null>(null);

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
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#280915]"
        >
          {/* Dynamic ambient radial glow derived from current album artwork */}
          <div
            className="pointer-events-none absolute inset-0 transition-all duration-700"
            style={{
              background: `radial-gradient(circle at 30% 25%, ${currentTrack.glowColor}, transparent 58%), radial-gradient(circle at 75% 75%, ${currentTrack.accentColor}1f, transparent 55%)`,
            }}
          />

          {/* Top Bar */}
          <header className="relative z-10 flex shrink-0 items-center justify-between gap-2 px-3.5 py-3 sm:gap-4 sm:px-6 sm:py-4 md:px-10 md:py-6">
            <button
              type="button"
              onClick={() => setNowPlayingOpen(false)}
              aria-label="Minimize Now Playing"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-[#f7cad0] transition-colors hover:bg-white/[0.1] hover:text-white sm:h-10 sm:w-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <ChevronDown className="h-5 w-5" />
            </button>

            {/* Segmented Mode Controls */}
            <div className="flex min-w-0 items-center">
              <div className="flex items-center rounded-full border border-white/[0.1] bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setFocusMode('split')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors sm:px-3 sm:py-1.5 sm:text-xs whitespace-nowrap ${
                    focusMode === 'split'
                      ? 'bg-white text-zinc-950'
                      : 'text-[#f4b6c2]/85 hover:text-[#f9bec7]'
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
                      : 'text-[#f4b6c2]/85 hover:text-[#f9bec7]'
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
              className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.05] px-3 text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.1] hover:text-white sm:h-10 sm:px-3.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <ListMusic className="h-4 w-4" />
              <span className="hidden sm:inline">Queue</span>
            </button>
          </header>

          {/* Main Stage */}
          <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col justify-between gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:gap-6 sm:px-6 md:px-10 md:pb-10">
            {focusMode === 'visualizer' ? (
              <div className="relative flex min-h-[200px] flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-transparent">
                <AudioVisualizer
                  styleMode={visualizerStyle}
                  accentColor={currentTrack.accentColor}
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
                      <p className="truncate text-[11px] text-[#f4b6c2]/80 sm:text-xs">
                        {currentTrack.artist} · {currentTrack.bpm} BPM · {currentTrack.musicalKey}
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
                            : 'text-[#f4b6c2]/80 hover:text-[#f9bec7]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex lg:items-center">
                <div className="grid w-full grid-cols-1 items-center gap-4 py-1 sm:gap-6 lg:grid-cols-12 lg:gap-8">
                  {/* Left: Album Artwork */}
                  <div className="flex flex-col items-center justify-center lg:col-span-5">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentTrack.id}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.25 }}
                        className="relative aspect-square w-full max-w-[168px] overflow-hidden rounded-2xl border border-white/[0.12] shadow-2xl sm:max-w-[260px] md:max-w-[320px] lg:max-w-[400px]"
                        style={{
                          boxShadow: `0 28px 80px -20px ${currentTrack.glowColor}`,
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
                  </div>

                  {/* Right: Track Metadata + Live Visualizer Panel */}
                  <div className="flex min-w-0 flex-col justify-center gap-4 sm:gap-5 lg:col-span-7">
                    <div className="flex items-start justify-between gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-medium text-[#f4b6c2]/80 sm:text-xs">
                          {currentTrack.albumTitle} · {currentTrack.genre} · {currentTrack.bpm} BPM
                        </p>
                        <h2 className="font-display mt-1 text-xl font-bold tracking-tight text-white sm:mt-1.5 sm:text-4xl text-balance">
                          {currentTrack.title}
                        </h2>
                        <p className="mt-0.5 truncate text-sm text-[#f4b6c2] sm:mt-1 sm:text-base">
                          {currentTrack.artist}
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
                              : 'border-[#dfff00]/25 bg-white/[0.04] text-[#dfff00]/80 hover:bg-[#dfff00]/12 hover:text-[#dfff00]'
                          }`}
                        >
                          <Heart className={`h-4 w-4 sm:h-5 sm:w-5 ${liked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAddToPlaylist(currentTrack)}
                          aria-label="Add to playlist"
                          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-[#f4b6c2] transition-colors hover:bg-white/[0.1] hover:text-[#f9bec7] sm:h-11 sm:w-11"
                        >
                          <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Audio Visualizer Window */}
                    <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-transparent">
                      <WaterRippleSurface accentColor={currentTrack.accentColor} />
                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 sm:px-4 sm:py-2.5">
                        <span className="text-[11px] font-medium text-[#f4b6c2]/80 sm:text-xs">
                          Live Frequency Spectrum
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {VISUALIZER_STYLES.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => void setVisualizerStyle(st.id)}
                              className={`rounded-full px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs whitespace-nowrap ${
                                visualizerStyle === st.id
                                  ? 'bg-white/[0.14] text-white'
                                  : 'text-[#f4b6c2]/65 hover:text-[#f7cad0]'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="h-32 sm:h-44 md:h-48">
                        <AudioVisualizer
                          styleMode={visualizerStyle}
                          accentColor={currentTrack.accentColor}
                        />
                      </div>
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
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.14]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: currentTrack.accentColor,
                      }}
                    />
                  </div>
                  <span
                    className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-white shadow transition-transform group-hover:scale-110"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono-tabular text-[11px] text-[#f4b6c2]/80 sm:text-xs">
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
                        : 'text-[#f4b6c2]/80 hover:text-[#f9bec7]'
                    }`}
                    style={
                      shuffle ? { color: currentTrack.accentColor } : undefined
                    }
                  >
                    <Shuffle className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={previousTrack}
                    aria-label="Previous track"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#f7cad0] transition-colors hover:bg-white/[0.08] hover:text-white sm:h-11 sm:w-11"
                  >
                    <SkipBack className="h-5 w-5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void togglePlayPause()}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 shadow-xl transition-transform hover:scale-105 active:scale-95 sm:h-14 sm:w-14"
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
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#f7cad0] transition-colors hover:bg-white/[0.08] hover:text-white sm:h-11 sm:w-11"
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
                        : 'text-[#f4b6c2]/80 hover:text-[#f9bec7]'
                    }`}
                    style={
                      repeatMode !== 'off'
                        ? { color: currentTrack.accentColor }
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

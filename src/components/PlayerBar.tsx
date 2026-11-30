import React, { useRef } from 'react';
import {
  AlertCircle,
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  AudioWaveform,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlayer, usePlayerTime } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { formatTime } from '../utils/format';
import { MiniSpectrum } from './AudioVisualizer';

export function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    audioError,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    isQueueOpen,
    togglePlayPause,
    nextTrack,
    previousTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    setNowPlayingOpen,
    setQueueOpen,
    retryPlayback,
  } = usePlayer();
  const { currentTime, duration } = usePlayerTime();

  const { isFavorite, toggleFavorite } = useLibrary();
  const liked = isFavorite(currentTrack.id);
  const progressRef = useRef<HTMLDivElement | null>(null);

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const bar = progressRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seek(ratio * duration);
  };

  return (
    <div className="relative w-full border-t border-white/[0.12] bg-[#2f0e1a]/45 backdrop-blur-xl md:fixed md:bottom-0 md:left-0 md:right-0 md:z-30 md:h-[84px]">
      {/* Mobile ultra-slim top progress strip */}
      <div className="h-[2px] w-full bg-white/[0.08] md:hidden">
        <div
          className="h-full transition-[width] duration-150"
          style={{
            width: `${progressPct}%`,
            backgroundColor: currentTrack.accentColor,
          }}
        />
      </div>

      {/* Audio error bar if needed */}
      {audioError && (
        <div className="flex items-center justify-between border-b border-rose-500/20 bg-rose-950/70 px-4 py-1 text-xs text-rose-200">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{audioError}</span>
          </span>
          <button
            type="button"
            onClick={retryPlayback}
            className="flex items-center gap-1 font-medium text-white underline-offset-2 hover:underline"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <div className="mx-auto flex h-14 max-w-screen-2xl items-center justify-between gap-2 px-3 sm:gap-3 md:h-full md:px-6">
        {/* Left: Current Track Info */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 md:max-w-[30%]">
          <button
            type="button"
            onClick={() => setNowPlayingOpen(true)}
            aria-label="Open full-screen Now Playing view"
            className="group relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/[0.1] bg-[#521a2f] md:h-12 md:w-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={currentTrack.id}
                src={currentTrack.coverUrl}
                alt={currentTrack.albumTitle}
                referrerPolicy="no-referrer"
                initial={{ opacity: 0.4, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4, scale: 0.94 }}
                transition={{ duration: 0.2 }}
                className="h-full w-full object-cover"
              />
            </AnimatePresence>
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
              <Maximize2 className="h-4 w-4 text-white" />
            </span>
          </button>

          <div
            onClick={() => setNowPlayingOpen(true)}
            className="min-w-0 flex-1 cursor-pointer"
          >
            <div className="flex items-center gap-1.5 sm:gap-2">
              <p className="truncate text-sm font-medium text-white">
                {currentTrack.title}
              </p>
              {isPlaying && (
                <span className="inline-flex shrink-0">
                  <MiniSpectrum accentColor={currentTrack.accentColor} active />
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[#f4b6c2]/80">
              {currentTrack.artist}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void toggleFavorite(currentTrack.id)}
            aria-label={liked ? 'Unlike current track' : 'Like current track'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors sm:h-9 sm:w-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dfff00]/50 ${
              liked
                ? 'text-[#dfff00] hover:bg-[#dfff00]/12'
                : 'text-[#dfff00]/75 hover:bg-[#dfff00]/12 hover:text-[#dfff00]'
            }`}
          >
            <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Center: Transport + Interactive Seekbar */}
        <div className="flex items-center gap-1 md:flex-[1.2] md:max-w-xl md:flex-col md:justify-center md:gap-1.5">
          <div className="flex items-center gap-2 md:gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
              aria-pressed={shuffle}
              className={`hidden h-8 w-8 items-center justify-center rounded-lg transition-colors md:flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                shuffle
                  ? 'text-white bg-white/[0.08]'
                  : 'text-[#f4b6c2]/80 hover:text-[#f9bec7]'
              }`}
              style={shuffle ? { color: currentTrack.accentColor } : undefined}
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={previousTrack}
              aria-label="Previous track"
              className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#f4b6c2] transition-colors hover:bg-white/[0.06] hover:text-[#f9bec7] sm:flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => void togglePlayPause()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isBuffering ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-900 border-t-transparent" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#f4b6c2] transition-colors hover:bg-white/[0.06] hover:text-[#f9bec7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeatMode}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`hidden h-8 w-8 items-center justify-center rounded-lg transition-colors md:flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                repeatMode !== 'off'
                  ? 'bg-white/[0.08]'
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

          {/* Desktop Seekbar */}
          <div className="hidden w-full items-center gap-2.5 md:flex">
            <span className="font-mono-tabular w-9 text-right text-[11px] text-[#f4b6c2]/80">
              {formatTime(currentTime)}
            </span>
            <div
              ref={progressRef}
              onClick={handleSeekClick}
              role="slider"
              aria-label="Seek track position"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') seek(currentTime + 5);
                if (e.key === 'ArrowLeft') seek(currentTime - 5);
              }}
              className="group relative flex h-4 flex-1 cursor-pointer items-center focus-visible:outline-none"
            >
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.12] transition-all group-hover:h-1.5">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: currentTrack.accentColor,
                  }}
                />
              </div>
              <span
                className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white opacity-0 shadow transition-opacity group-hover:opacity-100"
                style={{ left: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono-tabular w-9 text-[11px] text-[#f4b6c2]/80">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right: Visualizer Toggle, Queue, Volume, Expand */}
        <div className="hidden md:flex md:flex-1 md:max-w-[30%] md:items-center md:justify-end md:gap-2">
          <button
            type="button"
            onClick={() => setNowPlayingOpen(true)}
            aria-label="Open Studio Visualizer"
            title="Open Visualizer"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#f4b6c2]/80 transition-colors hover:bg-white/[0.06] hover:text-[#f9bec7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <AudioWaveform className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setQueueOpen(!isQueueOpen)}
            aria-label="Toggle playback queue"
            aria-pressed={isQueueOpen}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              isQueueOpen
                ? 'bg-white/[0.1] text-white'
                : 'text-[#f4b6c2]/80 hover:bg-white/[0.06] hover:text-[#f9bec7]'
            }`}
          >
            <ListMusic className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1.5 pl-1">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#dfff00] transition-colors hover:bg-[#dfff00]/12 hover:text-[#e9ff4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dfff00]/50"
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
              className="h-1 w-20 cursor-pointer appearance-none rounded-full bg-white/[0.15] accent-[#dfff00]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

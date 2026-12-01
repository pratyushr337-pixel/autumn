import { memo, useState } from 'react';
import {
  Heart,
  ListPlus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Track } from '../data/catalog';
import { formatTime } from '../utils/format';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { MiniSpectrum } from './AudioVisualizer';

interface TrackRowProps {
  track: Track;
  index: number;
  contextQueue?: Track[];
  onOpenAddToPlaylist: (track: Track) => void;
  onRemoveFromPlaylist?: (trackId: string) => void;
  showAlbum?: boolean;
}

export const TrackRow = memo(function TrackRow({
  track,
  index,
  contextQueue,
  onOpenAddToPlaylist,
  onRemoveFromPlaylist,
  showAlbum = true,
}: TrackRowProps) {
  const { currentTrack, isPlaying, playTrack, togglePlayPause, addToQueue, playNextInQueue } =
    usePlayer();
  const { isFavorite, toggleFavorite } = useLibrary();
  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentTrack.id === track.id;
  const liked = isFavorite(track.id);

  const handlePlay = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playTrack(track, contextQueue);
    }
  };

  return (
    <div
      className={`group relative flex items-center gap-2 rounded-xl px-2 py-2 transition-colors duration-150 sm:gap-3 sm:px-3 ${
        isCurrent
          ? 'bg-white/[0.06]'
          : 'hover:bg-white/[0.04]'
      }`}
    >
      {/* Index / Play toggle */}
      <button
        type="button"
        onClick={handlePlay}
        aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className="flex h-10 w-7 shrink-0 items-center justify-center rounded-md text-[#f4b6c2]/80 sm:w-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        {isCurrent && isPlaying ? (
          <>
            <span className="group-hover:hidden">
              <MiniSpectrum accentColor={track.accentColor} active />
            </span>
            <Pause className="hidden h-4 w-4 fill-current text-white group-hover:block" />
          </>
        ) : (
          <>
            <span
              className={`font-mono-tabular text-xs group-hover:hidden ${
                isCurrent ? 'font-medium text-white' : 'text-[#f4b6c2]/70'
              }`}
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <Play className="hidden h-4 w-4 fill-current text-white group-hover:block" />
          </>
        )}
      </button>

      {/* Cover + Title + Artist */}
      <button
        type="button"
        onClick={handlePlay}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-3 focus-visible:outline-none"
      >
        <img
          src={track.coverUrl}
          alt={track.albumTitle}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="h-10 w-10 shrink-0 rounded-md border border-white/[0.08] object-cover"
        />
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-sm font-medium leading-tight"
            style={{ color: isCurrent ? track.accentColor : '#f4f4f5' }}
          >
            {track.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-[#f4b6c2]/80">
            {track.artist}
            {track.sourceLabel ? (
              <span className="text-[#f4b6c2]/55 md:hidden">
                {' '}
                · {track.sourceLabel}
              </span>
            ) : null}
          </p>
        </div>
      </button>

      {/* Album & Genre metadata (unboxed text, hidden on small viewports) */}
      {showAlbum && (
        <div className="hidden min-w-0 flex-[0.8] items-center gap-2 text-xs text-[#f4b6c2]/80 md:flex">
          <span className="truncate">{track.albumTitle}</span>
          <span aria-hidden="true" className="text-[#f4b6c2]/50">
            ·
          </span>
          <span className="shrink-0 text-[#f4b6c2]/65">{track.genre}</span>
          {track.sourceLabel ? (
            <>
              <span aria-hidden="true" className="text-[#f4b6c2]/40">
                ·
              </span>
              <span className="shrink-0 text-[#f4b6c2]/55">
                {track.sourceLabel}
              </span>
            </>
          ) : null}
        </div>
      )}

      {/* Actions + Tabular Duration */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={() => void toggleFavorite(track.id)}
          aria-label={liked ? `Remove ${track.title} from favorites` : `Like ${track.title}`}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors sm:h-9 sm:w-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dfff00]/50 ${
            liked
              ? 'text-[#dfff00] hover:bg-[#dfff00]/12'
              : 'text-[#dfff00]/70 opacity-80 hover:bg-[#dfff00]/12 hover:text-[#dfff00] group-hover:opacity-100'
          }`}
        >
          <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
        </button>

        <span className="font-mono-tabular w-10 text-right text-[11px] text-[#f4b6c2]/80 sm:w-12 sm:text-xs">
          {formatTime(track.duration)}
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`More options for ${track.title}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#f4b6c2]/80 transition-colors hover:bg-white/[0.06] hover:text-[#f9bec7] sm:h-9 sm:w-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setMenuOpen(false)}
              />
              <div className="shadow-burgundy absolute right-0 top-10 z-40 w-48 rounded-xl border border-white/[0.1] bg-[#3c1021] p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playNextInQueue(track);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.07]"
                >
                  <Play className="h-3.5 w-3.5 text-[#f4b6c2]/80" />
                  <span>Play next</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addToQueue(track);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.07]"
                >
                  <ListPlus className="h-3.5 w-3.5 text-[#f4b6c2]/80" />
                  <span>Add to queue</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAddToPlaylist(track);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.07]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#f4b6c2]/80" />
                  <span>Add to playlist</span>
                </button>
                {onRemoveFromPlaylist && (
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFromPlaylist(track.id);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove from playlist</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

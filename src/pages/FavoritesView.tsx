import { Heart, Play, Shuffle } from 'lucide-react';
import { getTrackById, type Track } from '../data/catalog';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';
import { TrackRow } from '../components/TrackRow';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface FavoritesViewProps {
  onNavigate: (route: RouteState) => void;
  onOpenAddToPlaylist: (track: Track) => void;
}

export function FavoritesView({
  onNavigate,
  onOpenAddToPlaylist,
}: FavoritesViewProps) {
  const { favoriteIds } = useLibrary();
  const { playTrack } = usePlayer();

  const favoriteTracks = favoriteIds
    .map((id) => getTrackById(id))
    .filter((t): t is Track => Boolean(t));

  const totalDuration = favoriteTracks.reduce((acc, t) => acc + t.duration, 0);

  return (
    <div className="space-y-8 pb-8">
      <div className="relative flex flex-col gap-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-transparent p-6 sm:flex-row sm:items-end sm:p-8">
        <WaterRippleSurface ambient />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 18% 45%, rgba(244, 182, 194, 0.28), transparent 60%)',
          }}
        />

        <div
          className="relative z-10 flex h-36 w-36 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] sm:h-44 sm:w-44"
          style={{
            background:
              'radial-gradient(circle at 30% 30%, rgba(244, 182, 194, 0.4), #340c1b 78%)',
          }}
        >
          <Heart className="h-14 w-14 fill-[#f4b6c2] text-[#f4b6c2]" />
        </div>

        <div className="relative z-10 min-w-0 flex-1 space-y-3">
          <div className="flex items-center gap-2 text-xs text-[#f4b6c2]/80">
            <span>Collection</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {favoriteTracks.length}{' '}
              {favoriteTracks.length === 1 ? 'track' : 'tracks'}
            </span>
            {totalDuration > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {formatTime(totalDuration)}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Favorites
          </h1>

          <p className="text-sm text-[#f4b6c2]/80">
            Tracks you have saved across your listening sessions.
          </p>

          {favoriteTracks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => playTrack(favoriteTracks[0], favoriteTracks)}
                className="flex items-center gap-2 rounded-full bg-[#f4b6c2] px-5 py-2.5 text-xs font-semibold text-zinc-950 transition-transform hover:scale-[1.02] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play Favorites</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const shuffled = [...favoriteTracks].sort(
                    () => Math.random() - 0.5
                  );
                  playTrack(shuffled[0], shuffled);
                }}
                className="flex items-center gap-2 rounded-full border border-white/[0.14] bg-transparent px-4 py-2.5 text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Shuffle</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {favoriteTracks.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-dashed border-white/[0.16] bg-transparent px-6 py-16 text-center">
          <WaterRippleSurface />
          <p className="font-display relative z-10 text-lg font-semibold text-white">
            No liked tracks yet
          </p>
          <p className="relative z-10 mx-auto mt-1 max-w-md text-sm text-[#f4b6c2]/80">
            Tap the heart icon on any track or inside the player bar to save your favorites here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ section: 'explore' })}
            className="relative z-10 mt-5 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Explore Catalog
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
          {favoriteTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextQueue={favoriteTracks}
              onOpenAddToPlaylist={onOpenAddToPlaylist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

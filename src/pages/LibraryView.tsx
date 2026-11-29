import { Heart, ListMusic, Play, Plus } from 'lucide-react';
import { getTrackById, type Track } from '../data/catalog';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { CollectionArtwork } from '../components/CollectionArtwork';
import { TrackRow } from '../components/TrackRow';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface LibraryViewProps {
  onNavigate: (route: RouteState) => void;
  onCreatePlaylist: () => void;
  onOpenAddToPlaylist: (track: Track) => void;
}

export function LibraryView({
  onNavigate,
  onCreatePlaylist,
  onOpenAddToPlaylist,
}: LibraryViewProps) {
  const { user, signInWithGoogle, authLoading } = useAuth();
  const {
    favoriteIds,
    playlists,
    recentTrackIds,
    libraryLoading,
  } = useLibrary();
  const { playTrack } = usePlayer();

  const recentTracks = recentTrackIds
    .map((id) => getTrackById(id))
    .filter((t): t is Track => Boolean(t));

  const favoriteTracks = favoriteIds
    .map((id) => getTrackById(id))
    .filter((t): t is Track => Boolean(t));

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Your Library
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Saved playlists, liked tracks, and listening history.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreatePlaylist}
          className="flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Playlist</span>
        </button>
      </div>

      {/* Account Cloud Sync Card */}
      {!user && (
        <div className="shadow-burgundy relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:flex-row sm:items-center sm:justify-between">
          <WaterRippleSurface />
          <div className="relative z-10">
            <h2 className="font-display text-base font-semibold text-white">
              Sync Your Library Across Devices
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Sign in with Google to persist playlists, favorites, and visualizer preferences in the cloud.
            </p>
          </div>
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithGoogle()}
            className="relative z-10 shrink-0 rounded-xl border border-white/[0.15] bg-white/[0.08] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.14] whitespace-nowrap disabled:opacity-50"
          >
            {authLoading ? 'Connecting...' : 'Sign in with Google'}
          </button>
        </div>
      )}

      {/* Library Loading Skeleton */}
      {libraryLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-square animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.04]"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Quick Library Anchors + Playlists */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-white">
                Playlists &amp; Collections
              </h2>
              <button
                type="button"
                onClick={() => onNavigate({ section: 'playlists' })}
                className="text-xs font-medium text-zinc-400 hover:text-white"
              >
                Manage playlists
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {/* Liked Songs Anchor Card */}
              <div
                onClick={() => onNavigate({ section: 'favorites' })}
                className="group cursor-pointer space-y-2"
              >
                <div
                  className="shadow-burgundy relative flex aspect-square flex-col justify-between overflow-hidden rounded-xl border border-white/[0.1] p-4"
                  style={{
                    background:
                      'radial-gradient(circle at 20% 20%, rgba(244, 182, 194, 0.35), #471628 72%)',
                  }}
                >
                  <WaterRippleSurface />
                  <Heart className="relative z-10 h-6 w-6 fill-[#f4b6c2] text-[#f4b6c2]" />
                  <div className="relative z-10">
                    <p className="font-display text-base font-semibold text-white">
                      Liked Songs
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-xs text-zinc-300">
                      {favoriteTracks.length}{' '}
                      {favoriteTracks.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>

                  {favoriteTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playTrack(favoriteTracks[0], favoriteTracks);
                      }}
                      aria-label="Play Liked Songs"
                      className="absolute bottom-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 opacity-90 shadow-lg transition-all duration-200 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </button>
                  )}
                </div>
              </div>

              {/* User Playlists */}
              {playlists.map((pl) => {
                const tracks = pl.trackIds
                  .map((id) => getTrackById(id))
                  .filter((t): t is Track => Boolean(t));
                return (
                  <div
                    key={pl.id}
                    onClick={() =>
                      onNavigate({ section: 'playlist', id: pl.id })
                    }
                    className="group cursor-pointer space-y-2"
                  >
                    <div className="relative">
                      <CollectionArtwork
                        title={pl.name}
                        accentColor={pl.accentColor}
                        trackIds={pl.trackIds}
                      />
                      {tracks.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playTrack(tracks[0], tracks);
                          }}
                          aria-label={`Play ${pl.name}`}
                          className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 opacity-90 shadow-lg transition-all duration-200 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
                        >
                          <Play className="ml-0.5 h-4 w-4 fill-current" />
                        </button>
                      )}
                    </div>
                    <div className="px-0.5">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {pl.name}
                      </p>
                      <p className="font-mono-tabular text-xs text-zinc-400">
                        {pl.trackIds.length}{' '}
                        {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                  </div>
                );
              })}

              {playlists.length === 0 && (
                <button
                  type="button"
                  onClick={onCreatePlaylist}
                  className="shadow-burgundy-sm relative flex aspect-square flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-white/[0.14] bg-white/[0.02] p-4 text-center text-zinc-400 transition-colors hover:border-white/30 hover:text-white"
                >
                  <WaterRippleSurface />
                  <ListMusic className="relative z-10 h-6 w-6" />
                  <span className="relative z-10 text-xs font-medium">Create Playlist</span>
                </button>
              )}
            </div>
          </section>

          {/* Recently Played History */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-white">
              Recently Played
            </h2>
            {recentTracks.length === 0 ? (
              <div className="shadow-burgundy relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-8 text-center">
                <WaterRippleSurface />
                <p className="relative z-10 text-sm text-zinc-400">
                  Play any track to start building your listening history.
                </p>
              </div>
            ) : (
              <div className="shadow-burgundy divide-y divide-white/[0.04] rounded-2xl border border-white/[0.07] bg-white/[0.015] p-2">
                {recentTracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    contextQueue={recentTracks}
                    onOpenAddToPlaylist={onOpenAddToPlaylist}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

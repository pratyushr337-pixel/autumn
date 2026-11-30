import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { getTrackById, type Track } from '../data/catalog';
import { useLibrary, type UserPlaylist } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { CollectionArtwork } from '../components/CollectionArtwork';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface PlaylistsViewProps {
  onNavigate: (route: RouteState) => void;
  onCreatePlaylist: () => void;
  onEditPlaylist: (playlist: UserPlaylist) => void;
}

export function PlaylistsView({
  onNavigate,
  onCreatePlaylist,
  onEditPlaylist,
}: PlaylistsViewProps) {
  const { playlists, deletePlaylist } = useLibrary();
  const { playTrack } = usePlayer();

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Playlists
          </h1>
          <p className="mt-1 text-sm text-[#f4b6c2]/80">
            Create, rename, and organize your personal listening sequences.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreatePlaylist}
          className="flex items-center gap-2 self-start rounded-none bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Playlist</span>
        </button>
      </div>

      {playlists.length === 0 ? (
        <div className="ios-glass-surface shadow-burgundy relative overflow-hidden rounded-none border border-dashed border-[#f4b6c2]/30 px-6 py-16 text-center">
          <WaterRippleSurface />
          <p className="font-display relative z-10 text-lg font-semibold text-white">
            No playlists created yet
          </p>
          <p className="relative z-10 mx-auto mt-1 max-w-md text-sm text-[#f4b6c2]/80">
            Build your first custom playlist for late-night focus, studio listening, or weekend drives.
          </p>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="relative z-10 mt-5 inline-flex items-center gap-2 rounded-none bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Playlist</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {playlists.map((pl) => {
            const tracks = pl.trackIds
              .map((id) => getTrackById(id))
              .filter((t): t is Track => Boolean(t));

            return (
              <div
                key={pl.id}
                className="ios-glass-surface shadow-burgundy group relative flex flex-col overflow-hidden rounded-none border p-3.5 transition-all hover:border-white/30"
              >
                <WaterRippleSurface accentColor={pl.accentColor} />
                <div
                  onClick={() =>
                    onNavigate({ section: 'playlist', id: pl.id })
                  }
                  className="relative z-10 cursor-pointer"
                >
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
                      className="absolute bottom-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 opacity-90 shadow-lg transition-all duration-200 sm:h-11 sm:w-11 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </button>
                  )}
                </div>

                <div className="relative z-10 mt-3 flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ section: 'playlist', id: pl.id })
                    }
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-semibold text-white hover:underline">
                      {pl.name}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#f4b6c2]/80">
                      {pl.description || `${tracks.length} tracks`}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditPlaylist(pl)}
                      aria-label={`Rename ${pl.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-none text-[#f4b6c2]/80 hover:bg-white/[0.08] hover:text-[#f9bec7]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deletePlaylist(pl.id)}
                      aria-label={`Delete ${pl.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-none text-[#f4b6c2]/80 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

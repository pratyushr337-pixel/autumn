import { useEffect, useState } from 'react';
import { ArrowLeft, Pencil, Play, Plus, Shuffle, Trash2 } from 'lucide-react';
import {
  getTrackById,
  registerOnlineTracks,
  type Track,
} from '../data/catalog';
import { useLibrary, type UserPlaylist } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';
import { CollectionArtwork } from '../components/CollectionArtwork';
import { TrackRow } from '../components/TrackRow';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface PlaylistDetailViewProps {
  playlistId: number;
  onNavigate: (route: RouteState) => void;
  onEditPlaylist: (playlist: UserPlaylist) => void;
  onOpenAddToPlaylist: (track: Track) => void;
}

export function PlaylistDetailView({
  playlistId,
  onNavigate,
  onEditPlaylist,
  onOpenAddToPlaylist,
}: PlaylistDetailViewProps) {
  const {
    playlists,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
  } = useLibrary();
  const { playTrack } = usePlayer();
  const [onlineSuggestions, setOnlineSuggestions] = useState<Track[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/music/trending?limit=8')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tracks?: Track[] } | null) => {
        if (cancelled) return;
        const list = Array.isArray(data?.tracks) ? data.tracks : [];
        if (list.length > 0) {
          registerOnlineTracks(list);
          setOnlineSuggestions(list);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const playlist = playlists.find((p) => p.id === playlistId);

  if (!playlist) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-base font-medium text-white">
          Playlist not found.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ section: 'playlists' })}
          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950"
        >
          Back to Playlists
        </button>
      </div>
    );
  }

  const tracks = playlist.trackIds
    .map((id) => getTrackById(id))
    .filter((t): t is Track => Boolean(t));

  const totalDuration = tracks.reduce((sum, t) => sum + t.duration, 0);

  const suggestions = onlineSuggestions
    .filter((t) => !playlist.trackIds.includes(t.id))
    .slice(0, 5);

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  };

  const handleShufflePlay = () => {
    if (tracks.length === 0) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    playTrack(shuffled[0], shuffled);
  };

  const handleDelete = async () => {
    await deletePlaylist(playlist.id);
    onNavigate({ section: 'playlists' });
  };

  return (
    <div className="space-y-8 pb-8">
      <button
        type="button"
        onClick={() => onNavigate({ section: 'playlists' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#f4b6c2]/80 transition-colors hover:text-[#f9bec7]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All Playlists</span>
      </button>

      {/* Playlist Header */}
      <div className="relative flex flex-col gap-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-transparent p-6 sm:flex-row sm:items-end sm:p-8">
        <WaterRippleSurface accentColor={playlist.accentColor} ambient />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 18% 45%, ${playlist.accentColor}2e, transparent 60%)`,
          }}
        />

        <div className="relative z-10 w-40 shrink-0 sm:w-48">
          <CollectionArtwork
            title={playlist.name}
            accentColor={playlist.accentColor}
            trackIds={playlist.trackIds}
          />
        </div>

        <div className="relative z-10 min-w-0 flex-1 space-y-3">
          <div className="flex items-center gap-2 text-xs text-[#f4b6c2]/80">
            <span>Playlist</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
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

          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
            {playlist.name}
          </h1>

          {playlist.description && (
            <p className="max-w-xl text-sm text-[#f4b6c2]/80">
              {playlist.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={handlePlayAll}
              className="flex items-center gap-2 rounded-full bg-[#f4b6c2] px-5 py-2.5 text-xs font-semibold text-zinc-950 transition-transform hover:scale-[1.02] disabled:opacity-40 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Play All</span>
            </button>

            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={handleShufflePlay}
              className="flex items-center gap-2 rounded-full border border-white/[0.14] bg-transparent px-4 py-2.5 text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40 whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Shuffle</span>
            </button>

            <button
              type="button"
              onClick={() => onEditPlaylist(playlist)}
              className="flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-transparent px-4 py-2.5 text-xs font-medium text-[#f4b6c2] transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Rename</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDelete()}
              className="flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-transparent px-4 py-2.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10 hover:text-rose-200 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>

      {/* Playlist Tracks */}
      {tracks.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-dashed border-white/[0.16] bg-transparent p-8 text-center">
          <WaterRippleSurface accentColor={playlist.accentColor} />
          <p className="relative z-10 text-sm font-medium text-[#f7cad0]">
            This playlist is empty.
          </p>
          <p className="relative z-10 mt-1 text-xs text-[#f4b6c2]/80">
            Add tracks from the suggestions below or anywhere in the catalog.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextQueue={tracks}
              onOpenAddToPlaylist={onOpenAddToPlaylist}
              onRemoveFromPlaylist={(trackId) =>
                void removeTrackFromPlaylist(playlist.id, trackId)
              }
            />
          ))}
        </div>
      )}

      {/* Recommended Tracks to Add */}
      {suggestions.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Recommended Additions
          </h2>
          <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
            {suggestions.map((track) => (
              <div
                key={track.id}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-white/[0.04]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={track.coverUrl}
                    alt={track.albumTitle}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-[#f4b6c2]/80">
                      {track.artist} · {track.albumTitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void addTrackToPlaylist(playlist.id, track.id)}
                  className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.14] bg-transparent px-3 py-1.5 text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

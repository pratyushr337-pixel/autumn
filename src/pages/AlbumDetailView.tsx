import { ArrowLeft, Pause, Play, Shuffle } from 'lucide-react';
import { getAlbumById, getAlbumTracks, type Track } from '../data/catalog';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';
import { TrackRow } from '../components/TrackRow';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface AlbumDetailViewProps {
  albumId: string;
  onNavigate: (route: RouteState) => void;
  onOpenAddToPlaylist: (track: Track) => void;
}

export function AlbumDetailView({
  albumId,
  onNavigate,
  onOpenAddToPlaylist,
}: AlbumDetailViewProps) {
  const album = getAlbumById(albumId);
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = usePlayer();

  if (!album) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-base font-medium text-white">Album not found.</p>
        <button
          type="button"
          onClick={() => onNavigate({ section: 'home' })}
          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950"
        >
          Back Home
        </button>
      </div>
    );
  }

  const tracks = getAlbumTracks(album.id);
  const totalDuration = tracks.reduce((sum, t) => sum + t.duration, 0);
  const isAlbumActive = tracks.some((t) => t.id === currentTrack.id);

  const handlePlayAlbum = () => {
    if (isAlbumActive) {
      togglePlayPause();
    } else if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <button
        type="button"
        onClick={() => onNavigate({ section: 'home' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#f4b6c2]/80 transition-colors hover:text-[#f9bec7]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Home</span>
      </button>

      {/* Album Hero */}
      <div className="relative flex flex-col gap-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-transparent p-6 sm:flex-row sm:items-end sm:p-8">
        <WaterRippleSurface accentColor={album.accentColor} ambient />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 18% 45%, ${album.glowColor}, transparent 60%)`,
          }}
        />

        <div className="relative z-10 aspect-square w-44 shrink-0 overflow-hidden rounded-xl border border-white/[0.12] shadow-2xl sm:w-52">
          <img
            src={album.coverUrl}
            alt={album.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="relative z-10 min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#f4b6c2]/80">
            <span>Album</span>
            <span aria-hidden="true">·</span>
            <span>{album.genre}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{album.year}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {tracks.length} tracks · {formatTime(totalDuration)}
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
            {album.title}
          </h1>

          <p className="text-base font-medium text-[#f7cad0]">{album.artist}</p>

          <p className="max-w-xl text-sm leading-relaxed text-[#f4b6c2]/80">
            {album.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handlePlayAlbum}
              className="flex items-center gap-2 rounded-full bg-[#f4b6c2] px-6 py-2.5 text-xs font-semibold text-zinc-950 transition-transform hover:scale-[1.02] whitespace-nowrap"
            >
              {isAlbumActive && isPlaying ? (
                <>
                  <Pause className="h-4 w-4 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Album</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const shuffled = [...tracks].sort(() => Math.random() - 0.5);
                if (shuffled.length > 0) playTrack(shuffled[0], shuffled);
              }}
              className="flex items-center gap-2 rounded-full border border-white/[0.14] bg-transparent px-5 py-2.5 text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tracklist */}
      <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            contextQueue={tracks}
            showAlbum={false}
            onOpenAddToPlaylist={onOpenAddToPlaylist}
          />
        ))}
      </div>
    </div>
  );
}

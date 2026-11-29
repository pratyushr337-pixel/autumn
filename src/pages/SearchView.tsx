import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  ALBUMS,
  TRACKS,
  getAlbumTracks,
  type MusicGenre,
  type MusicMood,
  type Track,
} from '../data/catalog';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkCard } from '../components/ArtworkCard';
import { TrackRow } from '../components/TrackRow';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface SearchViewProps {
  initialQuery: string;
  onNavigate: (route: RouteState) => void;
  onOpenAddToPlaylist: (track: Track) => void;
}

const GENRES: ('All' | MusicGenre)[] = [
  'All',
  'Electronic',
  'Downtempo',
  'Lo-Fi',
  'Ambient',
  'Neo-Classical',
  'Synthwave',
];

const MOODS: ('All' | MusicMood)[] = [
  'All',
  'Late Night',
  'Focus',
  'Euphoric',
  'Reflective',
  'Kinetic',
];

export function SearchView({
  initialQuery,
  onNavigate,
  onOpenAddToPlaylist,
}: SearchViewProps) {
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = usePlayer();
  const [query, setQuery] = useState(initialQuery);
  const [selectedGenre, setSelectedGenre] = useState<'All' | MusicGenre>('All');
  const [selectedMood, setSelectedMood] = useState<'All' | MusicMood>('All');
  const [selectedArtist, setSelectedArtist] = useState<string>('All');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const artists = useMemo(
    () => ['All', ...Array.from(new Set(TRACKS.map((t) => t.artist)))],
    []
  );

  const normalized = query.trim().toLowerCase();

  const matchingTracks = useMemo(() => {
    return TRACKS.filter((t) => {
      if (selectedGenre !== 'All' && t.genre !== selectedGenre) return false;
      if (selectedMood !== 'All' && t.mood !== selectedMood) return false;
      if (selectedArtist !== 'All' && t.artist !== selectedArtist) return false;
      if (!normalized) return true;
      return (
        t.title.toLowerCase().includes(normalized) ||
        t.artist.toLowerCase().includes(normalized) ||
        t.albumTitle.toLowerCase().includes(normalized) ||
        t.genre.toLowerCase().includes(normalized) ||
        t.mood.toLowerCase().includes(normalized)
      );
    });
  }, [normalized, selectedGenre, selectedMood, selectedArtist]);

  const matchingAlbums = useMemo(() => {
    return ALBUMS.filter((a) => {
      if (selectedGenre !== 'All' && a.genre !== selectedGenre) return false;
      if (selectedArtist !== 'All' && a.artist !== selectedArtist) return false;
      if (!normalized) return true;
      return (
        a.title.toLowerCase().includes(normalized) ||
        a.artist.toLowerCase().includes(normalized) ||
        a.genre.toLowerCase().includes(normalized)
      );
    });
  }, [normalized, selectedGenre, selectedArtist]);

  const hasFilters =
    Boolean(normalized) ||
    selectedGenre !== 'All' ||
    selectedMood !== 'All' ||
    selectedArtist !== 'All';

  const resetFilters = () => {
    setQuery('');
    setSelectedGenre('All');
    setSelectedMood('All');
    setSelectedArtist('All');
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Header & Search Input */}
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Search
        </h1>

        <div className="search-neon-shell max-w-2xl">
          <div className="shadow-burgundy-sm relative z-10 overflow-hidden rounded-xl border border-white/[0.1] bg-[#2a0c17]/90 backdrop-blur-sm transition-colors duration-300 focus-within:border-[#dfff00]/55 focus-within:bg-[#320f1c]/95">
            <WaterRippleSurface subtle />
            <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#f4b6c2]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tracks, artists, albums, or moods..."
              aria-label="Search tracks, artists, albums"
              className="relative z-10 w-full bg-transparent py-3 pl-11 pr-10 text-sm text-white placeholder:text-[#f4b6c2]/85 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#f4b6c2]/80 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-zinc-500">Genre</span>
          <div className="flex flex-wrap gap-1.5">
            {GENRES.map((genre) => (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedGenre === genre
                    ? 'bg-white text-zinc-950'
                    : 'border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-zinc-500">Mood</span>
            {MOODS.map((mood) => (
              <button
                key={mood}
                type="button"
                onClick={() => setSelectedMood(mood)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedMood === mood
                    ? 'bg-white/[0.16] text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                }`}
              >
                {mood}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="artist-filter"
              className="text-xs font-medium text-zinc-500"
            >
              Artist
            </label>
            <select
              id="artist-filter"
              value={selectedArtist}
              onChange={(e) => setSelectedArtist(e.target.value)}
              className="rounded-lg border border-white/[0.1] bg-[#471628] px-2.5 py-1 text-xs text-zinc-200 focus:border-white/25 focus:outline-none"
            >
              {artists.map((artist) => (
                <option key={artist} value={artist}>
                  {artist}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[#f4b6c2] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {matchingTracks.length === 0 && matchingAlbums.length === 0 ? (
        <div className="shadow-burgundy relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] px-6 py-12 text-center">
          <WaterRippleSurface />
          <p className="relative z-10 text-sm font-medium text-zinc-200">
            No matching songs, artists, or albums found.
          </p>
          <p className="relative z-10 mt-1 text-xs text-zinc-500">
            Try clearing one of your active genre, mood, or artist filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="relative z-10 mt-4 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          {matchingAlbums.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-white">
                Albums ({matchingAlbums.length})
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {matchingAlbums.map((album) => {
                  const albumTracks = getAlbumTracks(album.id);
                  const isCurrent = albumTracks.some(
                    (t) => t.id === currentTrack.id
                  );
                  return (
                    <div key={album.id}>
                      <ArtworkCard
                        src={album.coverUrl}
                        alt={album.title}
                        title={album.title}
                        subtitle={album.artist}
                        accentColor={album.accentColor}
                        isCurrent={isCurrent}
                        isPlaying={isCurrent && isPlaying}
                        onPlayClick={() =>
                          isCurrent
                            ? togglePlayPause()
                            : playTrack(albumTracks[0], albumTracks)
                        }
                        onCardClick={() =>
                          onNavigate({ section: 'album', id: album.id })
                        }
                      />
                      <p className="mt-2 truncate text-sm font-medium text-zinc-100">
                        {album.title}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        {album.artist}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {matchingTracks.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-white">
                Tracks ({matchingTracks.length})
              </h2>
              <div className="shadow-burgundy divide-y divide-white/[0.04] rounded-2xl border border-white/[0.07] bg-white/[0.015] p-2">
                {matchingTracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    contextQueue={matchingTracks}
                    onOpenAddToPlaylist={onOpenAddToPlaylist}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

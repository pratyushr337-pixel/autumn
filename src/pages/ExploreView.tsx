import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import {
  CURATED_COLLECTIONS,
  TRACKS,
  getTrackById,
  type MusicMood,
  type Track,
} from '../data/catalog';
import { usePlayer } from '../context/PlayerContext';
import { CollectionArtwork } from '../components/CollectionArtwork';
import { TrackRow } from '../components/TrackRow';

interface ExploreViewProps {
  onOpenAddToPlaylist: (track: Track) => void;
}

const MOOD_FILTERS: ('All' | MusicMood)[] = [
  'All',
  'Late Night',
  'Focus',
  'Euphoric',
  'Reflective',
  'Kinetic',
];

export function ExploreView({ onOpenAddToPlaylist }: ExploreViewProps) {
  const { playTrack } = usePlayer();
  const [mood, setMood] = useState<'All' | MusicMood>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'bpm' | 'duration'>('featured');

  const filteredTracks = useMemo(() => {
    const base =
      mood === 'All' ? TRACKS : TRACKS.filter((t) => t.mood === mood);
    if (sortBy === 'bpm') {
      return [...base].sort((a, b) => b.bpm - a.bpm);
    }
    if (sortBy === 'duration') {
      return [...base].sort((a, b) => b.duration - a.duration);
    }
    return base;
  }, [mood, sortBy]);

  const handlePlayCollection = (trackIds: string[]) => {
    const list = trackIds
      .map((id) => getTrackById(id))
      .filter((t): t is Track => Boolean(t));
    if (list.length > 0) {
      playTrack(list[0], list);
    }
  };

  return (
    <div className="space-y-10 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Explore
        </h1>
        <p className="mt-1 text-sm text-[#f4b6c2]/80">
          Curated studio sessions by mood, tempo, and sonic texture.
        </p>
      </div>

      {/* Curated Collections */}
      <section aria-label="Curated Collections" className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          Curated Sessions
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CURATED_COLLECTIONS.map((col) => (
            <div
              key={col.id}
              onClick={() => handlePlayCollection(col.trackIds)}
              className="group cursor-pointer space-y-2.5"
            >
              <div className="relative">
                <CollectionArtwork
                  title={col.title}
                  accentColor={col.accentColor}
                  trackIds={col.trackIds}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePlayCollection(col.trackIds);
                  }}
                  aria-label={`Play ${col.title}`}
                  className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 opacity-90 shadow-lg transition-all duration-200 sm:h-11 sm:w-11 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
                >
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                </button>
              </div>
              <div className="px-0.5">
                <p className="truncate text-sm font-medium text-zinc-100">
                  {col.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-[#f4b6c2]/80">
                  {col.subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Mood Filter + Catalog Table */}
      <section aria-label="Browse by Mood" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {MOOD_FILTERS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMood(m)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mood === m
                    ? 'bg-white text-zinc-950'
                    : 'border border-white/[0.1] bg-transparent text-[#f4b6c2] hover:border-white/20 hover:text-[#f9bec7]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="explore-sort" className="text-xs text-[#f4b6c2]/65">
              Sort
            </label>
            <select
              id="explore-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'featured' | 'bpm' | 'duration')
              }
              className="rounded-lg border border-white/[0.1] bg-[#280915] px-2.5 py-1.5 text-xs text-[#f7cad0] focus:border-white/30 focus:outline-none"
            >
              <option value="featured">Curated Order</option>
              <option value="bpm">Tempo (BPM)</option>
              <option value="duration">Duration</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
          {filteredTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextQueue={filteredTracks}
              onOpenAddToPlaylist={onOpenAddToPlaylist}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

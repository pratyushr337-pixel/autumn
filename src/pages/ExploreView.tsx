import { useEffect, useState } from 'react';
import { Globe, Loader2 } from 'lucide-react';
import { registerOnlineTracks, type Track } from '../data/catalog';
import { TrackRow } from '../components/TrackRow';

interface ExploreViewProps {
  onOpenAddToPlaylist: (track: Track) => void;
}

const EXPLORE_CHANNELS: { id: string; label: string; query?: string }[] = [
  { id: 'trending', label: 'Trending Full Tracks' },
  { id: 'bollywood', label: 'Bollywood', query: 'bollywood hits' },
  { id: 'punjabi', label: 'Punjabi', query: 'diljit dosanjh' },
  { id: 'pop', label: 'Pop & R&B', query: 'the weeknd' },
  { id: 'lofi', label: 'Lo-Fi & Chill', query: 'lofi chill' },
  { id: 'electronic', label: 'Electronic', query: 'electronic' },
];

export function ExploreView({ onOpenAddToPlaylist }: ExploreViewProps) {
  const [activeChannel, setActiveChannel] = useState('trending');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const channel =
      EXPLORE_CHANNELS.find((c) => c.id === activeChannel) ??
      EXPLORE_CHANNELS[0];
    let cancelled = false;
    setLoading(true);

    const endpoint = channel.query
      ? `/api/music/search?q=${encodeURIComponent(channel.query)}`
      : '/api/music/trending?limit=20';

    fetch(endpoint)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tracks?: Track[] } | null) => {
        if (cancelled) return;
        const list = Array.isArray(data?.tracks) ? data.tracks : [];
        if (list.length > 0) {
          registerOnlineTracks(list);
        }
        setTracks(list);
      })
      .catch(() => {
        if (!cancelled) setTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeChannel]);

  return (
    <div className="space-y-8 pb-8">
      <div>
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-[#f4b6c2]" />
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Explore
          </h1>
        </div>
        <p className="mt-1 text-sm text-[#f4b6c2]/80">
          Browse trending full-length releases, Bollywood, Punjabi, and global tracks.
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {EXPLORE_CHANNELS.map((ch) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setActiveChannel(ch.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeChannel === ch.id
                ? 'bg-white text-zinc-950'
                : 'border border-white/[0.1] bg-transparent text-[#f4b6c2] hover:border-white/25 hover:text-[#f9bec7]'
            }`}
          >
            {ch.label}
          </button>
        ))}
      </div>

      {/* Track List */}
      <section aria-label="Online Tracks" className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] py-16 text-sm text-[#f4b6c2]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading online tracks...</span>
          </div>
        ) : tracks.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] px-6 py-12 text-center text-sm text-[#f4b6c2]/80">
            No tracks loaded for this category right now. Try another category.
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
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

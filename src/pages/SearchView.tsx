import { useEffect, useRef, useState } from 'react';
import { Globe, Loader2, Search, X } from 'lucide-react';
import { registerOnlineTracks, type Track } from '../data/catalog';
import { TrackRow } from '../components/TrackRow';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface SearchViewProps {
  initialQuery: string;
  onNavigate: (route: RouteState) => void;
  onOpenAddToPlaylist: (track: Track) => void;
}

const QUICK_SEARCH_PROMPTS = [
  'Arijit Singh',
  'Diljit Dosanjh',
  'The Weeknd',
  'AP Dhillon',
  'Shreya Ghoshal',
  'Lo-Fi',
];

export function SearchView({
  initialQuery,
  onOpenAddToPlaylist,
}: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [onlineAudius, setOnlineAudius] = useState<Track[]>([]);
  const [onlineItunes, setOnlineItunes] = useState<Track[]>([]);
  const [trendingFallback, setTrendingFallback] = useState<Track[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Load trending online songs when search box is empty
  useEffect(() => {
    let cancelled = false;
    fetch('/api/music/trending?limit=12')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tracks?: Track[] } | null) => {
        if (cancelled) return;
        const list = Array.isArray(data?.tracks) ? data.tracks : [];
        if (list.length > 0) {
          registerOnlineTracks(list);
          setTrendingFallback(list);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Live debounced online search across Audius (full songs) & iTunes (popular hits)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setOnlineAudius([]);
      setOnlineItunes([]);
      setOnlineLoading(false);
      return;
    }

    const controller = new AbortController();
    setOnlineLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/music/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error('Online search failed');
        }
        const data = (await res.json()) as {
          audius?: Track[];
          itunes?: Track[];
          tracks?: Track[];
        };
        const audiusList = Array.isArray(data.audius) ? data.audius : [];
        const itunesList = Array.isArray(data.itunes) ? data.itunes : [];
        const combined = [...itunesList, ...audiusList];
        if (combined.length > 0) {
          registerOnlineTracks(combined);
        }
        setOnlineAudius(audiusList);
        setOnlineItunes(itunesList);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setOnlineAudius([]);
          setOnlineItunes([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setOnlineLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const trimmed = query.trim();
  const hasSearchQuery = trimmed.length >= 2;
  const hasAnyResults = onlineItunes.length > 0 || onlineAudius.length > 0;

  return (
    <div className="space-y-8 pb-8">
      {/* Header & Search Input */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Search
          </h1>
          <span className="flex items-center gap-1.5 text-xs text-[#f4b6c2]/75">
            <Globe className="h-3.5 w-3.5" />
            <span>Search Bollywood, global hits &amp; full online tracks</span>
          </span>
        </div>

        <div className="relative max-w-2xl">
          <div className="ios-glass-surface ios-glass-search relative z-10 overflow-hidden rounded-xl border transition-colors duration-300">
            <WaterRippleSurface subtle className="!opacity-25" />
            <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#f4b6c2]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Arijit Singh, Diljit, The Weeknd, or any song..."
              aria-label="Search tracks and artists"
              className="relative z-10 w-full bg-transparent py-3 pl-11 pr-10 text-sm text-white placeholder:text-[#f4b6c2]/85 focus:outline-none"
            />
            {onlineLoading ? (
              <Loader2 className="absolute right-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 animate-spin text-[#f4b6c2]" />
            ) : (
              query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#f4b6c2]/80 hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )
            )}
          </div>
        </div>

        {/* Quick artist/genre searches */}
        {!hasSearchQuery && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-[#f4b6c2]/65">
              Try searching:
            </span>
            {QUICK_SEARCH_PROMPTS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="rounded-lg border border-white/[0.1] bg-[#371421]/70 px-2.5 py-1 text-xs font-medium text-[#f7cad0] transition-colors hover:border-[#f4b6c2]/40 hover:bg-[#4b1c2d] hover:text-white whitespace-nowrap"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {!hasSearchQuery ? (
        trendingFallback.length > 0 ? (
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                Trending Online
              </h2>
              <span className="text-xs text-[#f4b6c2]/65">Full length</span>
            </div>
            <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
              {trendingFallback.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  contextQueue={trendingFallback}
                  onOpenAddToPlaylist={onOpenAddToPlaylist}
                />
              ))}
            </div>
          </section>
        ) : null
      ) : !onlineLoading && !hasAnyResults ? (
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-transparent px-6 py-12 text-center">
          <WaterRippleSurface />
          <p className="relative z-10 text-sm font-medium text-[#f7cad0]">
            No matching songs or artists found.
          </p>
          <p className="relative z-10 mt-1 text-xs text-[#f4b6c2]/70">
            Try searching another song title or artist name.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="relative z-10 mt-4 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Clear Search
          </button>
        </div>
      ) : (
        <>
          {onlineItunes.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Popular Hits &amp; Previews ({onlineItunes.length})
                </h2>
                <span className="text-xs text-[#f4b6c2]/65">30s previews</span>
              </div>
              <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
                {onlineItunes.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    contextQueue={onlineItunes}
                    onOpenAddToPlaylist={onOpenAddToPlaylist}
                  />
                ))}
              </div>
            </section>
          )}

          {onlineAudius.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Full Online Tracks ({onlineAudius.length})
                </h2>
                <span className="text-xs text-[#f4b6c2]/65">Full length</span>
              </div>
              <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-transparent p-2">
                {onlineAudius.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    contextQueue={onlineAudius}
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

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Globe,
  Pause,
  Play,
  Search,
} from 'lucide-react';
import {
  getTrackById,
  registerOnlineTracks,
  type Track,
} from '../data/catalog';
import { getTimeGreeting } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { ArtworkCard } from '../components/ArtworkCard';
import { InteractiveText } from '../components/InteractiveText';
import { WaterRippleSurface } from '../components/WaterRippleSurface';
import type { RouteState } from '../types/navigation';

interface HomeViewProps {
  onNavigate: (route: RouteState) => void;
  onQuickSearch: (query: string) => void;
}

const FEATURED_ARTIST_PICKS = [
  { name: 'Arijit Singh', subtitle: 'Bollywood & Romantic' },
  { name: 'Diljit Dosanjh', subtitle: 'Punjabi Hits' },
  { name: 'The Weeknd', subtitle: 'Pop & R&B' },
  { name: 'AP Dhillon', subtitle: 'Desi Hip-Hop' },
  { name: 'Shreya Ghoshal', subtitle: 'Melodies' },
  { name: 'Atif Aslam', subtitle: 'Classics' },
];

export function HomeView({ onNavigate, onQuickSearch }: HomeViewProps) {
  const { user } = useAuth();
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
    setNowPlayingOpen,
  } = usePlayer();
  const { recentTrackIds, catalogVersion } = useLibrary();
  const [searchDraft, setSearchDraft] = useState('');
  const [onlineTrending, setOnlineTrending] = useState<Track[]>([]);
  const [popularHits, setPopularHits] = useState<Track[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      fetch('/api/music/trending?limit=16').then((res) =>
        res.ok ? res.json() : null
      ),
      fetch('/api/music/search?q=arijit%20singh').then((res) =>
        res.ok ? res.json() : null
      ),
    ])
      .then(([trendRes, hitsRes]) => {
        if (cancelled) return;
        const trendData =
          trendRes.status === 'fulfilled'
            ? (trendRes.value as { tracks?: Track[] } | null)
            : null;
        const hitsData =
          hitsRes.status === 'fulfilled'
            ? (hitsRes.value as { itunes?: Track[] } | null)
            : null;

        const trendingList = Array.isArray(trendData?.tracks)
          ? trendData.tracks
          : [];
        const hitsList = Array.isArray(hitsData?.itunes) ? hitsData.itunes : [];

        const all = [...trendingList, ...hitsList];
        if (all.length > 0) {
          registerOnlineTracks(all);
        }
        setOnlineTrending(trendingList);
        setPopularHits(hitsList);
      })
      .finally(() => {
        if (!cancelled) setOnlineLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const recentTracks = useMemo(
    () =>
      recentTrackIds
        .map((id) => getTrackById(id))
        .filter((t): t is Track => Boolean(t))
        .slice(0, 6),
    [recentTrackIds, catalogVersion]
  );

  const heroSuggestions = useMemo(() => {
    const picked: Track[] = [];
    const seen = new Set<string>();
    const addUnique = (t?: Track) => {
      if (!t || seen.has(t.id)) return;
      seen.add(t.id);
      picked.push(t);
    };
    addUnique(onlineTrending[0]);
    addUnique(popularHits[0]);
    addUnique(onlineTrending[1]);
    addUnique(popularHits[1]);
    for (const t of [...onlineTrending, ...popularHits]) {
      if (picked.length >= 4) break;
      addUnique(t);
    }
    return picked.slice(0, 4);
  }, [onlineTrending, popularHits]);

  const heroRailRef = useRef<HTMLDivElement | null>(null);
  const [canScrollHeroLeft, setCanScrollHeroLeft] = useState(false);
  const [canScrollHeroRight, setCanScrollHeroRight] = useState(true);

  const userName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    (user?.email ? user.email.split('@')[0].replace(/[^a-zA-Z]/g, '') : '') ||
    'Pratyush';
  const formattedUserName =
    userName.charAt(0).toUpperCase() + userName.slice(1);

  const handlePlayHeroTrack = (track: Track) => {
    if (currentTrack.id === track.id) {
      togglePlayPause();
    } else {
      playTrack(track, heroSuggestions);
    }
  };

  const updateHeroEdgeFade = useCallback(() => {
    const rail = heroRailRef.current;
    if (!rail) return;

    const maxFade = rail.clientWidth >= 640 ? 40 : 12;
    const leftOverflow = Math.max(0, rail.scrollLeft);
    const rightOverflow = Math.max(
      0,
      rail.scrollWidth - rail.clientWidth - rail.scrollLeft
    );

    const leftFade = Math.min(maxFade, Math.round(leftOverflow));
    const rightFade = Math.min(maxFade, Math.round(rightOverflow));

    setCanScrollHeroLeft(leftOverflow > 4);
    setCanScrollHeroRight(rightOverflow > 4);

    if (leftFade === 0 && rightFade === 0) {
      rail.style.maskImage = 'none';
      rail.style.webkitMaskImage = 'none';
      return;
    }

    const leftStop =
      leftFade > 0
        ? `transparent 0px, rgba(0, 0, 0, 1) ${leftFade}px`
        : 'rgba(0, 0, 0, 1) 0px';
    const rightStop =
      rightFade > 0
        ? `rgba(0, 0, 0, 1) calc(100% - ${rightFade}px), transparent 100%`
        : 'rgba(0, 0, 0, 1) 100%';

    const mask = `linear-gradient(to right, ${leftStop}, ${rightStop})`;
    rail.style.maskImage = mask;
    rail.style.webkitMaskImage = mask;
  }, []);

  useEffect(() => {
    updateHeroEdgeFade();
    const rail = heroRailRef.current;
    if (!rail || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      updateHeroEdgeFade();
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, [heroSuggestions.length, updateHeroEdgeFade]);

  const scrollHeroRail = (direction: 'left' | 'right') => {
    const rail = heroRailRef.current;
    if (!rail) return;
    const step = Math.max(320, Math.round(rail.clientWidth * 0.72));
    rail.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearch(searchDraft);
  };

  return (
    <div className="space-y-10 pb-8">
      {/* Greeting & Quick Search Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col items-start">
          <InteractiveText
            as="h1"
            text={getTimeGreeting()}
            className="font-display cursor-default text-2xl font-bold tracking-tight text-[#dfff00] sm:text-3xl text-balance"
          />
          <InteractiveText
            as="p"
            text={formattedUserName}
            glowRgb="244, 182, 194"
            hoverColor="#ffe8ed"
            radius={76}
            maxLift={6}
            maxScale={0.18}
            style={{ fontFamily: "'Caveat', cursive" }}
            className="mt-1 cursor-default text-xl font-semibold tracking-wide text-[#f4b6c2] sm:text-2xl"
          />
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="relative w-full sm:max-w-xs"
        >
          <div className="ios-glass-surface ios-glass-search relative z-10 overflow-hidden rounded-xl border transition-colors duration-300">
            <WaterRippleSurface subtle className="!opacity-25" />
            <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#f4b6c2]" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search songs, artists, Bollywood..."
              aria-label="Search music catalog"
              className="relative z-10 w-full bg-transparent py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-[#f4b6c2]/85 focus:outline-none"
            />
          </div>
        </form>
      </div>

      {/* Horizontally Scrollable Suggested Songs Hero Cards */}
      {heroSuggestions.length > 0 ? (
        <section aria-label="Suggested Songs" className="space-y-3">
          <div className="relative z-10 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Suggested For You
            </h2>
          </div>

          <div className="relative pb-2">
            {canScrollHeroLeft && (
              <button
                type="button"
                onClick={() => scrollHeroRail('left')}
                aria-label="Scroll suggested songs left"
                className="absolute left-0 top-1/2 z-20 flex h-20 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#f4b6c2] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] transition-all duration-150 hover:scale-105 hover:text-[#ffe8ed] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/60 sm:h-24 sm:w-11"
              >
                <svg
                  viewBox="0 0 24 64"
                  fill="none"
                  className="h-14 w-6 sm:h-16 sm:w-7"
                  aria-hidden="true"
                >
                  <path
                    d="M17 6L6 32L17 58"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}

            {canScrollHeroRight && (
              <button
                type="button"
                onClick={() => scrollHeroRail('right')}
                aria-label="Scroll suggested songs right"
                className="absolute right-0 top-1/2 z-20 flex h-20 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#f4b6c2] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] transition-all duration-150 hover:scale-105 hover:text-[#ffe8ed] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/60 sm:h-24 sm:w-11"
              >
                <svg
                  viewBox="0 0 24 64"
                  fill="none"
                  className="h-14 w-6 sm:h-16 sm:w-7"
                  aria-hidden="true"
                >
                  <path
                    d="M7 6L18 32L7 58"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}

            <div
              ref={heroRailRef}
              onScroll={updateHeroEdgeFade}
              className="no-scrollbar -mx-2 -my-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-2 py-10 sm:-mx-4 sm:px-4"
            >
            {heroSuggestions.map((track) => {
              const isCardCurrent = currentTrack.id === track.id;
              const isCardPlaying = isCardCurrent && isPlaying;
              return (
                <article
                  key={track.id}
                  className="ios-glass-surface relative w-[86vw] max-w-[540px] shrink-0 snap-start overflow-hidden rounded-2xl border p-4 !shadow-[inset_0_1px_0_0_rgba(255,255,255,0.13),inset_0_0_24px_rgba(244,182,194,0.035),0_14px_32px_-8px_rgba(18,1,8,0.68)] sm:w-[490px] sm:p-6 lg:w-[540px]"
                >
                  <WaterRippleSurface accentColor={track.accentColor} ambient />

                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle at 18% 45%, ${track.glowColor}, transparent 60%)`,
                    }}
                  />

                  <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
                    <button
                      type="button"
                      onClick={() => handlePlayHeroTrack(track)}
                      className="group relative aspect-square w-32 shrink-0 overflow-hidden rounded-xl border border-white/[0.12] shadow-2xl sm:w-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                    >
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </button>

                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#f4b6c2]">
                        <span className="font-medium text-[#f9bec7]">
                          Featured Pick
                        </span>
                        <span aria-hidden="true" className="text-[#f4b6c2]/50">
                          ·
                        </span>
                        <span className="truncate">{track.genre}</span>
                        {track.sourceLabel ? (
                          <>
                            <span
                              aria-hidden="true"
                              className="text-[#f4b6c2]/50"
                            >
                              ·
                            </span>
                            <span>{track.sourceLabel}</span>
                          </>
                        ) : null}
                      </div>

                      <div>
                        <h3 className="font-display line-clamp-2 text-xl font-bold tracking-tight text-white sm:text-2xl text-balance">
                          {track.title}
                        </h3>
                        <p className="mt-1 truncate text-sm font-medium text-[#f4b6c2]">
                          {track.artist}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePlayHeroTrack(track)}
                          className="flex items-center gap-2 rounded-full bg-[#f4b6c2] px-5 py-2 text-xs font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] sm:text-sm whitespace-nowrap"
                        >
                          {isCardPlaying ? (
                            <>
                              <Pause className="h-4 w-4 fill-current" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4 fill-current" />
                              <span>Play Now</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (!isCardCurrent) {
                              playTrack(track, heroSuggestions);
                            }
                            setNowPlayingOpen(true);
                          }}
                          className="flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-transparent px-4 py-2 text-xs font-medium text-[#f7cad0] transition-colors hover:bg-white/[0.06] hover:text-white sm:text-sm whitespace-nowrap"
                        >
                          <AudioWaveform className="h-4 w-4" />
                          <span>Visualizer</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          </div>
        </section>
      ) : onlineLoading ? (
        <section className="no-scrollbar -mx-2 -my-10 flex gap-4 overflow-x-auto px-2 py-10 sm:-mx-4 sm:px-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="ios-glass-surface w-[86vw] max-w-[540px] shrink-0 rounded-2xl border p-5 !shadow-[inset_0_1px_0_0_rgba(255,255,255,0.13),inset_0_0_24px_rgba(244,182,194,0.035),0_14px_32px_-8px_rgba(18,1,8,0.68)] sm:w-[490px]"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="aspect-square w-32 shrink-0 animate-pulse rounded-xl bg-white/[0.08] sm:w-40" />
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-28 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-7 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-4 w-36 animate-pulse rounded bg-white/[0.06]" />
                </div>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {/* Recently Played Quick Strip */}
      {recentTracks.length > 0 && (
        <section aria-label="Recently Played" className="relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Recently Played
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({ section: 'library' })}
              className="text-xs font-medium text-[#f4b6c2]/80 transition-colors hover:text-[#f9bec7]"
            >
              See all
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {recentTracks.map((track) => {
              const active = currentTrack.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() =>
                    active ? togglePlayPause() : playTrack(track)
                  }
                  className={`group flex items-center gap-3 rounded-xl border bg-transparent p-2 text-left transition-colors duration-200 ${
                    active
                      ? 'border-white/[0.22] bg-white/[0.04]'
                      : 'border-white/[0.08] hover:border-white/[0.16] hover:bg-white/[0.03]'
                  }`}
                >
                  <img
                    src={track.coverUrl}
                    alt={track.albumTitle}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                  <div className="relative z-10 min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-medium"
                      style={{
                        color: active ? track.accentColor : '#f4f4f5',
                      }}
                    >
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-[#f4b6c2]/80">
                      {track.artist}
                    </p>
                  </div>
                  <span
                    className={`relative z-10 mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 transition-opacity ${
                      active
                        ? 'opacity-100'
                        : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100'
                    }`}
                  >
                    {active && isPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Live Online Trending Shelf (Full-Length Tracks) */}
      {(onlineLoading || onlineTrending.length > 0) && (
        <section aria-label="Online Trending" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#f4b6c2]" />
              <h2 className="font-display text-lg font-semibold text-white">
                Trending Online
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ section: 'explore' })}
              className="text-xs font-medium text-[#f4b6c2]/80 transition-colors hover:text-[#f9bec7]"
            >
              Explore more
            </button>
          </div>

          {onlineLoading && onlineTrending.length === 0 ? (
            <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2 sm:gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="w-36 shrink-0 sm:w-44">
                  <div className="aspect-square w-full animate-pulse rounded-xl bg-white/[0.06]" />
                  <div className="mt-2.5 h-3.5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
                  <div className="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-white/[0.04]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:gap-4">
              {onlineTrending.map((track) => {
                const isCurrent = currentTrack.id === track.id;
                return (
                  <div key={track.id} className="w-36 shrink-0 snap-start sm:w-44">
                    <ArtworkCard
                      src={track.coverUrl}
                      alt={track.title}
                      title={track.title}
                      subtitle={track.artist}
                      accentColor={track.accentColor}
                      isCurrent={isCurrent}
                      isPlaying={isCurrent && isPlaying}
                      onPlayClick={() =>
                        isCurrent
                          ? togglePlayPause()
                          : playTrack(track, onlineTrending)
                      }
                      onCardClick={() =>
                        isCurrent
                          ? togglePlayPause()
                          : playTrack(track, onlineTrending)
                      }
                    />
                    <div className="mt-2.5 px-0.5">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {track.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#f4b6c2]/80">
                        {track.artist} · {track.sourceLabel ?? track.genre}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Popular Bollywood & Global Hits Shelf */}
      {popularHits.length > 0 && (
        <section aria-label="Popular Hits" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Popular Hits
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({ section: 'search' })}
              className="text-xs font-medium text-[#f4b6c2]/80 transition-colors hover:text-[#f9bec7]"
            >
              Search any artist
            </button>
          </div>

          <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:gap-4">
            {popularHits.map((track) => {
              const isCurrent = currentTrack.id === track.id;
              return (
                <div key={track.id} className="w-36 shrink-0 snap-start sm:w-44">
                  <ArtworkCard
                    src={track.coverUrl}
                    alt={track.title}
                    title={track.title}
                    subtitle={track.artist}
                    accentColor={track.accentColor}
                    isCurrent={isCurrent}
                    isPlaying={isCurrent && isPlaying}
                    onPlayClick={() =>
                      isCurrent
                        ? togglePlayPause()
                        : playTrack(track, popularHits)
                    }
                    onCardClick={() =>
                      isCurrent
                        ? togglePlayPause()
                        : playTrack(track, popularHits)
                    }
                  />
                  <div className="mt-2.5 px-0.5">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {track.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#f4b6c2]/80">
                      {track.artist} · {track.sourceLabel ?? track.genre}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick Discover Artists */}
      <section aria-label="Discover Artists" className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          Discover Artists
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {FEATURED_ARTIST_PICKS.map((artist) => (
            <button
              key={artist.name}
              type="button"
              onClick={() => onQuickSearch(artist.name)}
              className="group rounded-xl border border-white/[0.1] bg-transparent p-4 text-left transition-colors duration-200 hover:border-[#f4b6c2]/40 hover:bg-white/[0.04]"
            >
              <p className="truncate text-sm font-semibold text-white group-hover:text-[#f9bec7]">
                {artist.name}
              </p>
              <p className="mt-1 truncate text-xs text-[#f4b6c2]/75">
                {artist.subtitle}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

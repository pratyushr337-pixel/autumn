import React, { useMemo, useState } from 'react';
import { AudioWaveform, ChevronRight, Pause, Play, Search } from 'lucide-react';
import {
  ALBUMS,
  TRACKS,
  getAlbumTracks,
  getTrackById,
  type Album,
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

export function HomeView({ onNavigate, onQuickSearch }: HomeViewProps) {
  const { user } = useAuth();
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
    setNowPlayingOpen,
  } = usePlayer();
  const { recentTrackIds } = useLibrary();
  const [searchDraft, setSearchDraft] = useState('');

  const featuredAlbum = useMemo(
    () => ALBUMS.find((a) => a.featured) ?? ALBUMS[0],
    []
  );
  const featuredTracks = useMemo(
    () => getAlbumTracks(featuredAlbum.id),
    [featuredAlbum.id]
  );
  const isFeaturedPlaying =
    isPlaying && featuredTracks.some((t) => t.id === currentTrack.id);

  const recentTracks = useMemo(
    () =>
      recentTrackIds
        .map((id) => getTrackById(id))
        .filter((t): t is Track => Boolean(t))
        .slice(0, 6),
    [recentTrackIds]
  );

  const trendingTracks = useMemo(() => TRACKS.filter((t) => t.trending), []);
  const newReleaseAlbums = useMemo(() => ALBUMS.filter((a) => a.newRelease), []);
  const recommendedAlbums = ALBUMS;

  const userName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    (user?.email ? user.email.split('@')[0].replace(/[^a-zA-Z]/g, '') : '') ||
    'Pratyush';
  const formattedUserName =
    userName.charAt(0).toUpperCase() + userName.slice(1);

  const handleFeaturedPlay = () => {
    if (featuredTracks.some((t) => t.id === currentTrack.id)) {
      togglePlayPause();
    } else if (featuredTracks.length > 0) {
      playTrack(featuredTracks[0], featuredTracks);
    }
  };

  const handleAlbumPlay = (album: Album) => {
    const tracks = getAlbumTracks(album.id);
    if (tracks.length === 0) return;
    if (tracks.some((t) => t.id === currentTrack.id)) {
      togglePlayPause();
    } else {
      playTrack(tracks[0], tracks);
    }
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
          <div className="shadow-burgundy-sm relative z-10 overflow-hidden rounded-xl border border-white/[0.1] bg-[#2a0c17]/90 backdrop-blur-sm transition-colors duration-300 focus-within:border-[#7b2848] focus-within:bg-[#3a1120]/95">
            <WaterRippleSurface subtle />
            <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#f4b6c2]" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search songs, artists, albums..."
              aria-label="Search music catalog"
              className="relative z-10 w-full bg-transparent py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-[#f4b6c2]/85 focus:outline-none"
            />
          </div>
        </form>
      </div>

      {/* Featured Album Hero */}
      <section
        aria-label="Featured Release"
        className="shadow-burgundy relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#4c182b]/75 p-4 backdrop-blur-md sm:p-8"
      >
        {/* Interactive cursor-reactive water ripple simulation */}
        <WaterRippleSurface accentColor={featuredAlbum.accentColor} ambient />

        {/* Soft artwork-matched ambient glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 18% 45%, ${featuredAlbum.glowColor}, transparent 58%)`,
          }}
        />

        <div className="relative z-10 flex flex-col gap-5 sm:gap-6 md:flex-row md:items-center md:gap-8">
          <button
            type="button"
            onClick={() => onNavigate({ section: 'album', id: featuredAlbum.id })}
            className="group relative aspect-square w-36 shrink-0 overflow-hidden rounded-xl border border-white/[0.12] shadow-2xl sm:w-52 md:w-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <img
              src={featuredAlbum.coverUrl}
              alt={featuredAlbum.title}
              referrerPolicy="no-referrer"
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
              <span className="font-medium text-[#f4b6c2]">Featured Album</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span>{featuredAlbum.genre}</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="font-mono-tabular">{featuredAlbum.year}</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="font-mono-tabular">
                {featuredTracks.length} tracks
              </span>
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
                {featuredAlbum.title}
              </h2>
              <p className="mt-1 text-base font-medium text-zinc-300">
                {featuredAlbum.artist}
              </p>
            </div>

            <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
              {featuredAlbum.description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleFeaturedPlay}
                className="flex items-center gap-2 rounded-full bg-[#f4b6c2] px-6 py-2.5 text-sm font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
              >
                {isFeaturedPlaying ? (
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
                onClick={() => setNowPlayingOpen(true)}
                className="flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.09] whitespace-nowrap"
              >
                <AudioWaveform className="h-4 w-4" />
                <span>Visualizer</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onNavigate({ section: 'album', id: featuredAlbum.id })
                }
                className="flex items-center gap-1 px-2 py-2 text-sm font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap"
              >
                <span>View Tracklist</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Played Quick Strip */}
      {recentTracks.length > 0 && (
        <section aria-label="Recently Played" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Recently Played
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({ section: 'library' })}
              className="text-xs font-medium text-zinc-400 transition-colors hover:text-white"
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
                  className={`shadow-burgundy-sm group flex items-center gap-3 rounded-xl border p-2 text-left transition-colors duration-200 ${
                    active
                      ? 'border-white/[0.14] bg-white/[0.08]'
                      : 'border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.06]'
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
                    <p className="truncate text-xs text-zinc-400">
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

      {/* Trending Songs Horizontal Shelf */}
      <section aria-label="Trending Songs" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            Trending Now
          </h2>
          <button
            type="button"
            onClick={() => onNavigate({ section: 'explore' })}
            className="text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            Explore catalog
          </button>
        </div>

        <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:gap-4">
          {trendingTracks.map((track) => {
            const isCurrent = currentTrack.id === track.id;
            return (
              <div key={track.id} className="w-36 shrink-0 snap-start sm:w-44">
                <ArtworkCard
                  src={track.coverUrl}
                  alt={track.albumTitle}
                  title={track.title}
                  subtitle={track.artist}
                  accentColor={track.accentColor}
                  isCurrent={isCurrent}
                  isPlaying={isCurrent && isPlaying}
                  onPlayClick={() =>
                    isCurrent
                      ? togglePlayPause()
                      : playTrack(track, trendingTracks)
                  }
                  onCardClick={() =>
                    isCurrent
                      ? togglePlayPause()
                      : playTrack(track, trendingTracks)
                  }
                />
                <div className="mt-2.5 px-0.5">
                  <p className="truncate text-sm font-medium text-zinc-100">
                    {track.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {track.artist} · {track.genre}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* New Releases Horizontal Shelf */}
      <section aria-label="New Releases" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            New Releases
          </h2>
        </div>

        <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:gap-4">
          {newReleaseAlbums.map((album) => {
            const albumTracks = getAlbumTracks(album.id);
            const isCurrent = albumTracks.some(
              (t) => t.id === currentTrack.id
            );
            return (
              <div key={album.id} className="w-40 shrink-0 snap-start sm:w-48">
                <ArtworkCard
                  src={album.coverUrl}
                  alt={album.title}
                  title={album.title}
                  subtitle={album.artist}
                  accentColor={album.accentColor}
                  isCurrent={isCurrent}
                  isPlaying={isCurrent && isPlaying}
                  onPlayClick={() => handleAlbumPlay(album)}
                  onCardClick={() =>
                    onNavigate({ section: 'album', id: album.id })
                  }
                />
                <div className="mt-2.5 px-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ section: 'album', id: album.id })
                    }
                    className="block w-full truncate text-left text-sm font-medium text-zinc-100 hover:underline"
                  >
                    {album.title}
                  </button>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {album.artist} · {album.year}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recommended Albums */}
      <section aria-label="Recommended Albums" className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          Recommended Albums
        </h2>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {recommendedAlbums.map((album) => {
            const albumTracks = getAlbumTracks(album.id);
            const isCurrent = albumTracks.some(
              (t) => t.id === currentTrack.id
            );
            return (
              <div key={album.id} className="min-w-0">
                <ArtworkCard
                  src={album.coverUrl}
                  alt={album.title}
                  title={album.title}
                  subtitle={album.artist}
                  accentColor={album.accentColor}
                  isCurrent={isCurrent}
                  isPlaying={isCurrent && isPlaying}
                  onPlayClick={() => handleAlbumPlay(album)}
                  onCardClick={() =>
                    onNavigate({ section: 'album', id: album.id })
                  }
                />
                <div className="mt-2 px-0.5">
                  <p className="truncate text-sm font-medium text-zinc-100">
                    {album.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {album.artist}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

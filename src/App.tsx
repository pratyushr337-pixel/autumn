import { Suspense, lazy, useEffect, useState } from 'react';
import { LogOut, User as UserIcon, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LibraryProvider, useLibrary, type UserPlaylist } from './context/LibraryContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import type { Track } from './data/catalog';
import type { RouteState } from './types/navigation';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { PlayerBar } from './components/PlayerBar';
import { InteractiveBackground } from './components/InteractiveBackground';
import { InteractiveText } from './components/InteractiveText';
import { HomeView } from './pages/HomeView';

const NowPlayingOverlay = lazy(() =>
  import('./components/NowPlayingOverlay').then((m) => ({ default: m.NowPlayingOverlay }))
);
const QueueDrawer = lazy(() =>
  import('./components/QueueDrawer').then((m) => ({ default: m.QueueDrawer }))
);
const AddToPlaylistModal = lazy(() =>
  import('./components/Modals').then((m) => ({ default: m.AddToPlaylistModal }))
);
const PlaylistFormModal = lazy(() =>
  import('./components/Modals').then((m) => ({ default: m.PlaylistFormModal }))
);
const ShortcutsModal = lazy(() =>
  import('./components/Modals').then((m) => ({ default: m.ShortcutsModal }))
);
const SearchView = lazy(() =>
  import('./pages/SearchView').then((m) => ({ default: m.SearchView }))
);
const ExploreView = lazy(() =>
  import('./pages/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const LibraryView = lazy(() =>
  import('./pages/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const PlaylistsView = lazy(() =>
  import('./pages/PlaylistsView').then((m) => ({ default: m.PlaylistsView }))
);
const PlaylistDetailView = lazy(() =>
  import('./pages/PlaylistDetailView').then((m) => ({ default: m.PlaylistDetailView }))
);
const FavoritesView = lazy(() =>
  import('./pages/FavoritesView').then((m) => ({ default: m.FavoritesView }))
);
const AlbumDetailView = lazy(() =>
  import('./pages/AlbumDetailView').then((m) => ({ default: m.AlbumDetailView }))
);

function PageSkeleton() {
  return (
    <div className="space-y-6 pb-8 animate-pulse" aria-busy="true" aria-label="Loading view">
      <div className="h-8 w-48 rounded-none bg-[#4c182b]/60" />
      <div className="h-56 w-full rounded-none border border-white/[0.06] bg-[#4c182b]/45" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="aspect-square rounded-xl bg-[#4c182b]/40" />
        ))}
      </div>
    </div>
  );
}

function AutumnShell() {
  const { user, authLoading, authError, signInWithGoogle, signOut, clearAuthError } =
    useAuth();
  const { libraryError, dismissError, toggleFavorite } = useLibrary();
  const {
    currentTrack,
    isNowPlayingOpen,
    togglePlayPause,
    nextTrack,
    previousTrack,
    seekBy,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    setNowPlayingOpen,
  } = usePlayer();

  const [route, setRoute] = useState<RouteState>({ section: 'home' });
  const [searchQuery, setSearchQuery] = useState('');
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<UserPlaylist | null>(null);
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<Track | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlayPause();
      } else if (e.key === 'n' || e.key === 'N') {
        nextTrack();
      } else if (e.key === 'p' || e.key === 'P') {
        previousTrack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 's' || e.key === 'S') {
        toggleShuffle();
      } else if (e.key === 'r' || e.key === 'R') {
        cycleRepeatMode();
      } else if (e.key === 'l' || e.key === 'L') {
        void toggleFavorite(currentTrack.id);
      } else if (e.key === 'v' || e.key === 'V') {
        setNowPlayingOpen(!isNowPlayingOpen);
      } else if (e.key === '/') {
        e.preventDefault();
        setNowPlayingOpen(false);
        setRoute({ section: 'search' });
      } else if (e.key === '?') {
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setNowPlayingOpen(false);
        setShortcutsOpen(false);
        setAddToPlaylistTrack(null);
        setPlaylistModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    togglePlayPause,
    nextTrack,
    previousTrack,
    seekBy,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    toggleFavorite,
    currentTrack.id,
    setNowPlayingOpen,
    isNowPlayingOpen,
  ]);

  const handleQuickSearch = (q: string) => {
    setSearchQuery(q);
    setRoute({ section: 'search' });
  };

  const handleCreatePlaylist = () => {
    setEditingPlaylist(null);
    setPlaylistModalOpen(true);
  };

  const handleEditPlaylist = (playlist: UserPlaylist) => {
    setEditingPlaylist(playlist);
    setPlaylistModalOpen(true);
  };

  const bannerError = authError || libraryError;

  return (
    <div className="relative flex min-h-screen bg-[#3a1120] text-zinc-100">
      {/* Interactive cursor-reactive translucent blush-pink background textures */}
      <InteractiveBackground trackGlowColor={currentTrack.glowColor} />

      {/* Desktop Sidebar */}
      <Sidebar
        route={route}
        onNavigate={setRoute}
        onCreatePlaylist={handleCreatePlaylist}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col pb-36 md:pb-28">
        {/* Top Utility Row (no outer box; translucent Home indicator + Sign in) */}
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-4 md:px-8 md:pt-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex shrink-0 items-center md:hidden">
              <button
                type="button"
                onClick={() => setRoute({ section: 'home' })}
                aria-label="Autumn Home"
                className="font-display text-2xl leading-none font-bold tracking-tight text-[#dfff00] transition-colors hover:text-[#e9ff4d] whitespace-nowrap"
              >
                <InteractiveText
                  as="span"
                  text="Autumn"
                  radius={72}
                  maxLift={5}
                  maxScale={0.16}
                  className="cursor-pointer"
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRoute({ section: 'home' })}
              className="ios-glass inline-flex items-center rounded-none border px-3.5 py-1.5 text-xs font-medium text-[#f4b6c2] transition-all hover:text-[#f9bec7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/45 whitespace-nowrap"
            >
              {route.section === 'home' && 'Home'}
              {route.section === 'search' && 'Search'}
              {route.section === 'explore' && 'Explore'}
              {route.section === 'library' && 'Your Library'}
              {route.section === 'playlists' && 'Playlists'}
              {route.section === 'favorites' && 'Favorites'}
              {route.section === 'album' && 'Album'}
              {route.section === 'playlist' && 'Playlist'}
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-2.5">
            {user ? (
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'Profile'}
                      referrerPolicy="no-referrer"
                      className="h-7 w-7 shrink-0 rounded-full border border-[#f4b6c2]/35 object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f4b6c2]/15 text-[#f4b6c2]">
                      <UserIcon className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <span className="hidden max-w-[140px] truncate text-xs font-medium text-[#f7cad0] sm:inline md:max-w-[220px]">
                    {user.displayName || user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="ios-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-none border text-[#f4b6c2] transition-all hover:text-[#f9bec7]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle()}
                className="ios-glass shrink-0 rounded-none border px-3.5 py-1.5 text-xs font-medium text-[#f7cad0] transition-all hover:text-[#f9bec7] whitespace-nowrap disabled:opacity-50"
              >
                {authLoading ? 'Signing in...' : 'Sign in'}
              </button>
            )}
          </div>
        </div>

        {/* Error Alert Banner */}
        {bannerError && (
          <div className="mx-auto mt-4 flex w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
            <div className="flex w-full items-center justify-between gap-3 rounded-none border border-rose-500/25 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200">
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  dismissError();
                }}
                aria-label="Dismiss error"
                className="rounded-none p-1 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Page Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 md:px-8 md:pt-5">
          <Suspense fallback={<PageSkeleton />}>
            <AnimatePresence mode="wait">
              <motion.div
                key={`${route.section}-${route.id ?? ''}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {route.section === 'home' && (
                  <HomeView
                    onNavigate={setRoute}
                    onQuickSearch={handleQuickSearch}
                  />
                )}
                {route.section === 'search' && (
                  <SearchView
                    initialQuery={searchQuery}
                    onNavigate={setRoute}
                    onOpenAddToPlaylist={setAddToPlaylistTrack}
                  />
                )}
                {route.section === 'explore' && (
                  <ExploreView onOpenAddToPlaylist={setAddToPlaylistTrack} />
                )}
                {route.section === 'library' && (
                  <LibraryView
                    onNavigate={setRoute}
                    onCreatePlaylist={handleCreatePlaylist}
                    onOpenAddToPlaylist={setAddToPlaylistTrack}
                  />
                )}
                {route.section === 'playlists' && (
                  <PlaylistsView
                    onNavigate={setRoute}
                    onCreatePlaylist={handleCreatePlaylist}
                    onEditPlaylist={handleEditPlaylist}
                  />
                )}
                {route.section === 'playlist' &&
                  typeof route.id === 'number' && (
                    <PlaylistDetailView
                      playlistId={route.id}
                      onNavigate={setRoute}
                      onEditPlaylist={handleEditPlaylist}
                      onOpenAddToPlaylist={setAddToPlaylistTrack}
                    />
                  )}
                {route.section === 'favorites' && (
                  <FavoritesView
                    onNavigate={setRoute}
                    onOpenAddToPlaylist={setAddToPlaylistTrack}
                  />
                )}
                {route.section === 'album' && typeof route.id === 'string' && (
                  <AlbumDetailView
                    albumId={route.id}
                    onNavigate={setRoute}
                    onOpenAddToPlaylist={setAddToPlaylistTrack}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>

      {/* Persistent Global Player Bar & Mobile Nav Dock */}
      <div className="fixed bottom-0 left-0 right-0 z-30 flex flex-col md:contents">
        <PlayerBar />
        <MobileNav route={route} onNavigate={setRoute} />
      </div>

      <Suspense fallback={null}>
        {/* Full-Screen Now Playing + Web Audio Visualizer */}
        <NowPlayingOverlay onOpenAddToPlaylist={setAddToPlaylistTrack} />

        {/* Queue & Recently Played Drawer */}
        <QueueDrawer />

        {/* Modals */}
        <PlaylistFormModal
          open={playlistModalOpen}
          initialPlaylist={editingPlaylist}
          onClose={() => setPlaylistModalOpen(false)}
          onCreated={(pl) => setRoute({ section: 'playlist', id: pl.id })}
        />

        <AddToPlaylistModal
          track={addToPlaylistTrack}
          onClose={() => setAddToPlaylistTrack(null)}
        />

        <ShortcutsModal
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LibraryProvider>
        <PlayerProvider>
          <AutumnShell />
        </PlayerProvider>
      </LibraryProvider>
    </AuthProvider>
  );
}

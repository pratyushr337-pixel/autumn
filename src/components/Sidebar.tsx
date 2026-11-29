import {
  Compass,
  Heart,
  Home,
  Keyboard,
  Library,
  ListMusic,
  Plus,
  Search,
} from 'lucide-react';
import type { NavSection, RouteState } from '../types/navigation';
import { useLibrary } from '../context/LibraryContext';

interface SidebarProps {
  route: RouteState;
  onNavigate: (route: RouteState) => void;
  onCreatePlaylist: () => void;
  onOpenShortcuts: () => void;
}

const NAV_ITEMS: { section: NavSection; label: string; icon: typeof Home }[] = [
  { section: 'home', label: 'Home', icon: Home },
  { section: 'search', label: 'Search', icon: Search },
  { section: 'explore', label: 'Explore', icon: Compass },
  { section: 'library', label: 'Your Library', icon: Library },
  { section: 'playlists', label: 'Playlists', icon: ListMusic },
  { section: 'favorites', label: 'Favorites', icon: Heart },
];

export function Sidebar({
  route,
  onNavigate,
  onCreatePlaylist,
  onOpenShortcuts,
}: SidebarProps) {
  const { playlists, favoriteIds } = useLibrary();

  return (
    <aside className="relative z-10 hidden md:flex md:w-[248px] md:shrink-0 md:flex-col border-r border-white/[0.08] bg-[#2e0d19]/80 backdrop-blur-xl pb-24">
      {/* Brand Wordmark */}
      <div className="flex h-16 items-center px-6">
        <button
          type="button"
          onClick={() => onNavigate({ section: 'home' })}
          className="font-display text-xl font-bold tracking-tight text-[#dfff00] transition-colors hover:text-[#e9ff4d] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dfff00]/50 rounded"
        >
          Autumn
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary navigation" className="space-y-1 px-3">
        {NAV_ITEMS.map(({ section, label, icon: Icon }) => {
          const isActive =
            route.section === section ||
            (section === 'playlists' && route.section === 'playlist');
          return (
            <button
              key={section}
              type="button"
              onClick={() => onNavigate({ section })}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
                isActive
                  ? 'bg-[#f4b6c2]/18 text-[#f9bec7] shadow-[inset_0_0_0_1px_rgba(244,182,194,0.22)]'
                  : 'text-[#f4b6c2]/80 hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive ? 'text-[#f9bec7]' : 'text-[#f4b6c2]/85'
                  }`}
                />
                <span>{label}</span>
              </span>
              {section === 'favorites' && favoriteIds.length > 0 && (
                <span className="font-mono-tabular text-xs text-[#f4b6c2]/75">
                  {favoriteIds.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Hairline divider */}
      <div className="mx-5 my-4 h-px bg-[#f4b6c2]/15" />

      {/* User Playlists */}
      <div className="flex min-h-0 flex-1 flex-col px-3">
        <div className="mb-2 flex items-center justify-between px-3">
          <span className="text-xs font-medium text-[#f4b6c2]/75">
            Your Playlists
          </span>
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Create new playlist"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#f4b6c2]/80 transition-colors hover:bg-[#f4b6c2]/12 hover:text-[#f7cad0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto pr-1">
          {playlists.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#f4b6c2]/55">
              No playlists yet. Create one to organize tracks.
            </p>
          ) : (
            playlists.map((pl) => {
              const active =
                route.section === 'playlist' && route.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onNavigate({ section: 'playlist', id: pl.id })}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
                    active
                      ? 'bg-[#f4b6c2]/18 font-medium text-[#f9bec7]'
                      : 'text-[#f4b6c2]/75 hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0]'
                  }`}
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="font-mono-tabular ml-2 shrink-0 text-[11px] text-[#f4b6c2]/65">
                    {pl.trackIds.length}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Keyboard shortcuts button */}
      <div className="border-t border-[#f4b6c2]/12 px-3 pt-3">
        <button
          type="button"
          onClick={onOpenShortcuts}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#f4b6c2]/80 transition-colors hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50"
        >
          <Keyboard className="h-3.5 w-3.5 shrink-0 text-[#f4b6c2]" />
          <span>Keyboard Shortcuts</span>
        </button>
      </div>
    </aside>
  );
}

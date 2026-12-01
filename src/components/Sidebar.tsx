import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Heart,
  Home,
  Keyboard,
  Library,
  ListMusic,
  Menu,
  Plus,
  Search,
} from 'lucide-react';
import type { NavSection, RouteState } from '../types/navigation';
import { useLibrary } from '../context/LibraryContext';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  route: RouteState;
  onNavigate: (route: RouteState) => void;
  onCreatePlaylist: () => void;
  onOpenShortcuts: () => void;
}

const DEFAULT_WIDTH = 248;
const MIN_WIDTH = 176;
const MAX_WIDTH = 420;
const COLLAPSED_WIDTH = 76;
const STORAGE_KEY = 'autumn_sidebar_width';
const COLLAPSED_STORAGE_KEY = 'autumn_sidebar_collapsed';

const NAV_ITEMS: { section: NavSection; label: string; icon: typeof Home }[] = [
  { section: 'home', label: 'Home', icon: Home },
  { section: 'search', label: 'Search', icon: Search },
  { section: 'explore', label: 'Explore', icon: Compass },
  { section: 'library', label: 'Your Library', icon: Library },
  { section: 'playlists', label: 'Playlists', icon: ListMusic },
  { section: 'favorites', label: 'Favorites', icon: Heart },
];

function readSavedWidth(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WIDTH;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, parsed));
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_WIDTH;
}

function readSavedCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function Sidebar({
  route,
  onNavigate,
  onCreatePlaylist,
  onOpenShortcuts,
}: SidebarProps) {
  const { playlists, favoriteIds } = useLibrary();
  const [width, setWidth] = useState<number>(readSavedWidth);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(readSavedCollapsed);
  const [isResizing, setIsResizing] = useState(false);
  const dragStateRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  const persistWidth = useCallback((nextWidth: number) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(Math.round(nextWidth)));
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const clamped = Math.min(
        MAX_WIDTH,
        Math.max(MIN_WIDTH, drag.startWidth + (e.clientX - drag.startX))
      );
      setWidth(clamped);
    };

    const handlePointerUp = () => {
      setIsResizing(false);
      dragStateRef.current = null;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isResizing]);

  useEffect(() => {
    if (!isResizing) {
      persistWidth(width);
    }
  }, [isResizing, width, persistWidth]);

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragStateRef.current = { startX: e.clientX, startWidth: width };
    setIsResizing(true);
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setWidth((prev) => {
        const next = Math.max(MIN_WIDTH, prev - 16);
        persistWidth(next);
        return next;
      });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setWidth((prev) => {
        const next = Math.min(MAX_WIDTH, prev + 16);
        persistWidth(next);
        return next;
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      setWidth(DEFAULT_WIDTH);
      persistWidth(DEFAULT_WIDTH);
    }
  };

  return (
    <aside
      style={{ width: isCollapsed ? COLLAPSED_WIDTH : width }}
      className={`relative z-10 hidden md:flex md:shrink-0 md:flex-col border-r border-white/[0.06] bg-[#200610]/88 backdrop-blur-md pb-20 ${
        isResizing ? '' : 'transition-[width] duration-200 ease-out'
      }`}
    >
      {/* Brand Logo & Collapse Toggle */}
      <div
        className={`flex h-16 items-center justify-between ${
          isCollapsed ? 'px-2' : 'pl-5 pr-3'
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate({ section: 'home' })}
          aria-label="Autumn Home"
          className={`group flex items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
            isCollapsed ? 'p-0.5' : 'p-1'
          }`}
        >
          <BrandLogo className={isCollapsed ? 'h-6 w-6' : 'h-11 w-11'} />
        </button>

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!isCollapsed}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex shrink-0 items-center justify-center rounded-lg text-[#f4b6c2]/85 transition-colors hover:bg-[#f4b6c2]/12 hover:text-[#f9bec7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
            isCollapsed ? 'h-7 w-7' : 'h-8 w-8'
          }`}
        >
          <Menu className={isCollapsed ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Primary navigation"
        className={`space-y-1 ${isCollapsed ? 'px-2' : 'px-3'}`}
      >
        {NAV_ITEMS.map(({ section, label, icon: Icon }) => {
          const isActive =
            route.section === section ||
            (section === 'playlists' && route.section === 'playlist');
          return (
            <button
              key={section}
              type="button"
              title={isCollapsed ? label : undefined}
              onClick={() => onNavigate({ section })}
              className={`flex w-full items-center rounded-lg py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
                isCollapsed ? 'justify-center px-0' : 'justify-between gap-2 px-3'
              } ${
                isActive
                  ? 'bg-[#f4b6c2]/18 text-[#f9bec7]'
                  : 'text-[#f4b6c2]/85 hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0]'
              }`}
            >
              <span
                className={`flex min-w-0 items-center ${
                  isCollapsed ? 'justify-center' : 'gap-3'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive ? 'text-[#f9bec7]' : 'text-[#f4b6c2]/85'
                  }`}
                />
                {!isCollapsed && <span className="truncate">{label}</span>}
              </span>
              {!isCollapsed &&
                section === 'favorites' &&
                favoriteIds.length > 0 && (
                  <span className="font-mono-tabular shrink-0 text-xs text-[#f4b6c2]/75">
                    {favoriteIds.length}
                  </span>
                )}
            </button>
          );
        })}
      </nav>

      {/* Hairline divider */}
      <div
        className={`my-4 h-px bg-[#f4b6c2]/15 ${isCollapsed ? 'mx-3' : 'mx-5'}`}
      />

      {/* User Playlists */}
      <div
        className={`flex min-h-0 flex-1 flex-col ${
          isCollapsed ? 'px-2' : 'px-3'
        }`}
      >
        <div
          className={`mb-2 flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between gap-2 px-3'
          }`}
        >
          {!isCollapsed && (
            <span className="truncate text-xs font-medium text-[#f4b6c2]/75">
              Your Playlists
            </span>
          )}
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Create new playlist"
            title={isCollapsed ? 'Create new playlist' : undefined}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#f4b6c2]/80 transition-colors hover:bg-[#f4b6c2]/12 hover:text-[#f7cad0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
          {playlists.length === 0 ? (
            !isCollapsed && (
              <p className="px-3 py-2 text-xs text-[#f4b6c2]/60">
                No playlists yet. Create one to organize tracks.
              </p>
            )
          ) : (
            playlists.map((pl) => {
              const active =
                route.section === 'playlist' && route.id === pl.id;
              return isCollapsed ? (
                <button
                  key={pl.id}
                  type="button"
                  title={pl.name}
                  aria-label={pl.name}
                  onClick={() => onNavigate({ section: 'playlist', id: pl.id })}
                  className={`mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
                    active
                      ? 'bg-[#f4b6c2]/18 text-[#f9bec7]'
                      : 'text-[#f4b6c2]/80 hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0]'
                  }`}
                >
                  {pl.name.trim().charAt(0).toUpperCase() || 'P'}
                </button>
              ) : (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onNavigate({ section: 'playlist', id: pl.id })}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
                    active
                      ? 'bg-[#f4b6c2]/18 font-medium text-[#f9bec7]'
                      : 'text-[#f4b6c2]/80 hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0]'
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
      <div
        className={`border-t border-[#f4b6c2]/12 pt-3 ${
          isCollapsed ? 'px-2' : 'px-3'
        }`}
      >
        <button
          type="button"
          onClick={onOpenShortcuts}
          title={isCollapsed ? 'Keyboard Shortcuts' : undefined}
          aria-label="Keyboard Shortcuts"
          className={`flex w-full items-center rounded-lg py-2 text-xs font-medium text-[#f4b6c2]/85 transition-colors hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
            isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
          }`}
        >
          <Keyboard className="h-3.5 w-3.5 shrink-0 text-[#f4b6c2]" />
          {!isCollapsed && (
            <span className="truncate">Keyboard Shortcuts</span>
          )}
        </button>
      </div>

      {/* Draggable Resize Handle */}
      {!isCollapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={Math.round(width)}
          tabIndex={0}
          title="Drag to resize sidebar (double-click to reset)"
          onPointerDown={handleResizeStart}
          onDoubleClick={() => {
            setWidth(DEFAULT_WIDTH);
            persistWidth(DEFAULT_WIDTH);
          }}
          onKeyDown={handleResizeKeyDown}
          className="group absolute bottom-0 right-[-5px] top-0 z-20 flex w-[10px] cursor-col-resize items-center justify-center focus-visible:outline-none"
        >
          <div
            className={`h-full w-[2px] transition-colors duration-150 ${
              isResizing
                ? 'bg-[#dfff00] shadow-[0_0_10px_rgba(223,255,0,0.65)]'
                : 'bg-transparent group-hover:bg-[#f4b6c2]/55 group-focus-visible:bg-[#dfff00]/80'
            }`}
          />
        </div>
      )}
    </aside>
  );
}

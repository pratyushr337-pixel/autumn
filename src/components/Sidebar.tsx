import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { InteractiveText } from './InteractiveText';

interface SidebarProps {
  route: RouteState;
  onNavigate: (route: RouteState) => void;
  onCreatePlaylist: () => void;
  onOpenShortcuts: () => void;
}

const DEFAULT_WIDTH = 248;
const MIN_WIDTH = 176;
const MAX_WIDTH = 420;
const STORAGE_KEY = 'autumn_sidebar_width';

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

export function Sidebar({
  route,
  onNavigate,
  onCreatePlaylist,
  onOpenShortcuts,
}: SidebarProps) {
  const { playlists, favoriteIds } = useLibrary();
  const [width, setWidth] = useState<number>(readSavedWidth);
  const [isResizing, setIsResizing] = useState(false);
  const dragStateRef = useRef<{ startX: number; startWidth: number } | null>(null);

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
      style={{ width }}
      className="relative z-10 hidden md:flex md:shrink-0 md:flex-col border-r border-white/[0.08] bg-[#2e0d19]/80 backdrop-blur-xl pb-24"
    >
      {/* Brand Wordmark */}
      <div className="flex h-16 items-center px-5">
        <button
          type="button"
          onClick={() => onNavigate({ section: 'home' })}
          aria-label="Autumn Home"
          className="font-display text-3xl leading-none font-bold tracking-tight text-[#dfff00] transition-colors hover:text-[#e9ff4d] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dfff00]/50 rounded"
        >
          <InteractiveText
            as="span"
            text="Autumn"
            radius={82}
            maxLift={6}
            maxScale={0.18}
            className="cursor-pointer"
          />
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
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50 ${
                isActive
                  ? 'bg-[#f4b6c2]/18 text-[#f9bec7] shadow-[inset_0_0_0_1px_rgba(244,182,194,0.22)]'
                  : 'text-[#f4b6c2]/80 hover:bg-[#f4b6c2]/10 hover:text-[#f7cad0]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive ? 'text-[#f9bec7]' : 'text-[#f4b6c2]/85'
                  }`}
                />
                <span className="truncate">{label}</span>
              </span>
              {section === 'favorites' && favoriteIds.length > 0 && (
                <span className="font-mono-tabular shrink-0 text-xs text-[#f4b6c2]/75">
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
        <div className="mb-2 flex items-center justify-between gap-2 px-3">
          <span className="truncate text-xs font-medium text-[#f4b6c2]/75">
            Your Playlists
          </span>
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Create new playlist"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#f4b6c2]/80 transition-colors hover:bg-[#f4b6c2]/12 hover:text-[#f7cad0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4b6c2]/50"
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
          <span className="truncate">Keyboard Shortcuts</span>
        </button>
      </div>

      {/* Draggable Resize Handle */}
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
    </aside>
  );
}

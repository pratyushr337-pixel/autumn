import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { TRACKS } from '../data/catalog';

export type VisualizerStyle = 'bars' | 'radial' | 'wave' | 'particles';

export interface UserPlaylist {
  id: number;
  name: string;
  description: string;
  accentColor: string;
  trackIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface LibraryContextValue {
  favoriteIds: string[];
  playlists: UserPlaylist[];
  recentTrackIds: string[];
  visualizerStyle: VisualizerStyle;
  libraryLoading: boolean;
  libraryError: string | null;
  isFavorite: (trackId: string) => boolean;
  toggleFavorite: (trackId: string) => Promise<void>;
  createPlaylist: (
    name: string,
    description?: string,
    accentColor?: string,
    initialTrackIds?: string[]
  ) => Promise<UserPlaylist | null>;
  renamePlaylist: (
    playlistId: number,
    name: string,
    description?: string
  ) => Promise<void>;
  deletePlaylist: (playlistId: number) => Promise<void>;
  addTrackToPlaylist: (playlistId: number, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: number, trackId: string) => Promise<void>;
  recordPlay: (trackId: string) => Promise<void>;
  setVisualizerStyle: (style: VisualizerStyle) => Promise<void>;
  dismissError: () => void;
}

const STORAGE_KEYS = {
  favorites: 'sona_guest_favorites_v1',
  playlists: 'sona_guest_playlists_v1',
  recent: 'sona_guest_recent_v1',
  visualizer: 'sona_visualizer_style_v1',
};

const DEFAULT_GUEST_PLAYLISTS: UserPlaylist[] = [
  {
    id: 1001,
    name: 'Midnight Studio',
    description: 'Warm analog synth pads and smoked-glass textures.',
    accentColor: '#f4b6c2',
    trackIds: ['amber-rain', 'tungsten-grooves', 'midnight-harbor'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady, getIdToken } = useAuth();

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readLocalJson<string[]>(STORAGE_KEYS.favorites, ['amber-rain', 'lunar-surface'])
  );
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(() =>
    readLocalJson<UserPlaylist[]>(STORAGE_KEYS.playlists, DEFAULT_GUEST_PLAYLISTS)
  );
  const [recentTrackIds, setRecentTrackIds] = useState<string[]>(() =>
    readLocalJson<string[]>(STORAGE_KEYS.recent, [
      'amber-rain',
      'copper-horizon',
      'lunar-surface',
      'felt-courtyard',
    ])
  );
  const [visualizerStyle, setVisualizerStyleState] = useState<VisualizerStyle>(() => {
    const saved = readLocalJson<string>(STORAGE_KEYS.visualizer, 'bars');
    return ['bars', 'radial', 'wave', 'particles'].includes(saved)
      ? (saved as VisualizerStyle)
      : 'bars';
  });

  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  // Sync guest state to localStorage when unauthenticated
  useEffect(() => {
    if (!user) {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteIds));
    }
  }, [favoriteIds, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
    }
  }, [playlists, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(recentTrackIds));
    }
  }, [recentTrackIds, user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.visualizer, JSON.stringify(visualizerStyle));
  }, [visualizerStyle]);

  // Load & sync library from Cloud SQL when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setFavoriteIds(
        readLocalJson<string[]>(STORAGE_KEYS.favorites, ['amber-rain', 'lunar-surface'])
      );
      setPlaylists(
        readLocalJson<UserPlaylist[]>(STORAGE_KEYS.playlists, DEFAULT_GUEST_PLAYLISTS)
      );
      setRecentTrackIds(
        readLocalJson<string[]>(STORAGE_KEYS.recent, [
          'amber-rain',
          'copper-horizon',
          'lunar-surface',
          'felt-courtyard',
        ])
      );
      return;
    }

    let cancelled = false;
    (async () => {
      setLibraryLoading(true);
      setLibraryError(null);
      try {
        const token = await getIdToken();
        if (!token) return;

        const guestFavs = readLocalJson<string[]>(STORAGE_KEYS.favorites, []);
        const guestRecent = readLocalJson<string[]>(STORAGE_KEYS.recent, []);

        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            favoriteIds: guestFavs,
            recentTrackIds: guestRecent,
          }),
        });

        if (!res.ok) {
          throw new Error('Could not load your synced library.');
        }

        const data = await res.json();
        if (cancelled) return;

        setFavoriteIds(data.favoriteIds ?? []);
        setPlaylists(data.playlists ?? []);
        setRecentTrackIds(data.recentTrackIds ?? []);
        if (
          data.user?.visualizerStyle &&
          ['bars', 'radial', 'wave', 'particles'].includes(data.user.visualizerStyle)
        ) {
          setVisualizerStyleState(data.user.visualizerStyle as VisualizerStyle);
        }
      } catch (err) {
        if (!cancelled) {
          setLibraryError(
            err instanceof Error ? err.message : 'Unable to sync library.'
          );
        }
      } finally {
        if (!cancelled) setLibraryLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, authReady, getIdToken]);

  const isFavorite = useCallback(
    (trackId: string) => favoriteIds.includes(trackId),
    [favoriteIds]
  );

  const toggleFavorite = useCallback(
    async (trackId: string) => {
      const wasLiked = favoriteIds.includes(trackId);
      setFavoriteIds((prev) =>
        wasLiked ? prev.filter((id) => id !== trackId) : [trackId, ...prev]
      );

      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch('/api/favorites/toggle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ trackId }),
        });
        if (!res.ok) throw new Error('Failed to save favorite.');
      } catch (err) {
        // Revert optimistic update on failure
        setFavoriteIds((prev) =>
          wasLiked ? [trackId, ...prev] : prev.filter((id) => id !== trackId)
        );
        setLibraryError(
          err instanceof Error ? err.message : 'Could not update favorite.'
        );
      }
    },
    [favoriteIds, user, getIdToken]
  );

  const createPlaylist = useCallback(
    async (
      name: string,
      description = '',
      accentColor = '#f4b6c2',
      initialTrackIds: string[] = []
    ): Promise<UserPlaylist | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;

      if (!user) {
        const created: UserPlaylist = {
          id: Date.now(),
          name: trimmed,
          description: description.trim(),
          accentColor,
          trackIds: Array.from(new Set(initialTrackIds)),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setPlaylists((prev) => [created, ...prev]);
        return created;
      }

      try {
        const token = await getIdToken();
        if (!token) return null;
        const res = await fetch('/api/playlists', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: trimmed,
            description,
            accentColor,
            initialTrackIds,
          }),
        });
        if (!res.ok) throw new Error('Failed to create playlist.');
        const data = await res.json();
        setPlaylists((prev) => [data.playlist, ...prev]);
        return data.playlist;
      } catch (err) {
        setLibraryError(
          err instanceof Error ? err.message : 'Could not create playlist.'
        );
        return null;
      }
    },
    [user, getIdToken]
  );

  const renamePlaylist = useCallback(
    async (playlistId: number, name: string, description?: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;

      const snapshot = playlists;
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                name: trimmed,
                description: description !== undefined ? description : pl.description,
                updatedAt: new Date().toISOString(),
              }
            : pl
        )
      );

      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch(`/api/playlists/${playlistId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ name: trimmed, description }),
        });
        if (!res.ok) throw new Error('Failed to update playlist.');
      } catch (err) {
        setPlaylists(snapshot);
        setLibraryError(
          err instanceof Error ? err.message : 'Could not rename playlist.'
        );
      }
    },
    [playlists, user, getIdToken]
  );

  const deletePlaylist = useCallback(
    async (playlistId: number) => {
      const snapshot = playlists;
      setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));

      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch(`/api/playlists/${playlistId}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error('Failed to delete playlist.');
      } catch (err) {
        setPlaylists(snapshot);
        setLibraryError(
          err instanceof Error ? err.message : 'Could not delete playlist.'
        );
      }
    },
    [playlists, user, getIdToken]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: number, trackId: string) => {
      if (!TRACKS.some((t) => t.id === trackId)) return;

      const snapshot = playlists;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(trackId)) return pl;
          return {
            ...pl,
            trackIds: [...pl.trackIds, trackId],
            updatedAt: new Date().toISOString(),
          };
        })
      );

      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch(`/api/playlists/${playlistId}/tracks`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ trackId }),
        });
        if (!res.ok) throw new Error('Failed to add track to playlist.');
      } catch (err) {
        setPlaylists(snapshot);
        setLibraryError(
          err instanceof Error ? err.message : 'Could not add track to playlist.'
        );
      }
    },
    [playlists, user, getIdToken]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: number, trackId: string) => {
      const snapshot = playlists;
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                trackIds: pl.trackIds.filter((id) => id !== trackId),
                updatedAt: new Date().toISOString(),
              }
            : pl
        )
      );

      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch(
          `/api/playlists/${playlistId}/tracks/${encodeURIComponent(trackId)}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (!res.ok) throw new Error('Failed to remove track.');
      } catch (err) {
        setPlaylists(snapshot);
        setLibraryError(
          err instanceof Error
            ? err.message
            : 'Could not remove track from playlist.'
        );
      }
    },
    [playlists, user, getIdToken]
  );

  const recordPlay = useCallback(
    async (trackId: string) => {
      setRecentTrackIds((prev) => [
        trackId,
        ...prev.filter((id) => id !== trackId),
      ].slice(0, 14));

      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        await fetch('/api/history', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ trackId }),
        });
      } catch (err) {
        console.error('History sync error:', err);
      }
    },
    [user, getIdToken]
  );

  const setVisualizerStyle = useCallback(
    async (style: VisualizerStyle) => {
      setVisualizerStyleState(style);
      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        await fetch('/api/preferences', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ visualizerStyle: style }),
        });
      } catch (err) {
        console.error('Preference save error:', err);
      }
    },
    [user, getIdToken]
  );

  const dismissError = useCallback(() => setLibraryError(null), []);

  return (
    <LibraryContext.Provider
      value={{
        favoriteIds,
        playlists,
        recentTrackIds,
        visualizerStyle,
        libraryLoading,
        libraryError,
        isFavorite,
        toggleFavorite,
        createPlaylist,
        renamePlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        recordPlay,
        setVisualizerStyle,
        dismissError,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used inside LibraryProvider');
  }
  return ctx;
}

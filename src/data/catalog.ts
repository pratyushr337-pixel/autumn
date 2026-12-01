export type MusicGenre =
  | 'Ambient'
  | 'Electronic'
  | 'Lo-Fi'
  | 'Neo-Classical'
  | 'Downtempo'
  | 'Synthwave';

export type MusicMood =
  | 'Late Night'
  | 'Focus'
  | 'Euphoric'
  | 'Reflective'
  | 'Kinetic';

export interface SynthProfile {
  rootHz: number;
  scaleIntervals: number[];
  progression: number[][];
  bpm: number;
  padWave: 'warm' | 'glass' | 'organ' | 'drift';
  leadStyle: 'bell' | 'pluck' | 'piano' | 'chime';
  drumMode: 'none' | 'lofi' | 'house' | 'break';
  brightness: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  albumId: string;
  albumTitle: string;
  coverUrl: string;
  duration: number;
  bpm: number;
  musicalKey: string;
  genre: MusicGenre | string;
  mood: MusicMood;
  year: number;
  accentColor: string;
  glowColor: string;
  trending?: boolean;
  newRelease?: boolean;
  audioUrl?: string;
  source?: 'studio' | 'audius' | 'itunes';
  sourceLabel?: string;
  synthProfile?: SynthProfile;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: MusicGenre;
  coverUrl: string;
  accentColor: string;
  glowColor: string;
  description: string;
  featured?: boolean;
  newRelease?: boolean;
}

export interface CuratedCollection {
  id: string;
  title: string;
  subtitle: string;
  mood: MusicMood;
  accentColor: string;
  secondaryColor: string;
  trackIds: string[];
}

export const EMPTY_PLACEHOLDER_TRACK: Track = {
  id: '__loading__',
  title: 'Autumn Online',
  artist: 'Search or pick any song to play',
  albumId: 'online-catalog',
  albumTitle: 'Online Catalog',
  coverUrl: '/assets/aistudio/New_Project__D45C732__d2f235ed.png',
  duration: 0,
  bpm: 0,
  musicalKey: 'Online',
  genre: 'Music',
  mood: 'Late Night',
  year: 2026,
  accentColor: '#f4b6c2',
  glowColor: 'rgba(244, 182, 194, 0.28)',
};

export const ALBUMS: Album[] = [];
export const TRACKS: Track[] = [];
export const CURATED_COLLECTIONS: CuratedCollection[] = [];

const ONLINE_TRACK_ID_RE = /^(audius|itunes):[a-zA-Z0-9_-]{1,64}$/;
const ONLINE_CACHE_STORAGE_KEY = 'autumn_online_tracks_v1';
const onlineTrackCache = new Map<string, Track>();
let onlineCacheLoaded = false;

function ensureOnlineCacheLoaded() {
  if (onlineCacheLoaded) return;
  onlineCacheLoaded = true;
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(ONLINE_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Track[];
    if (Array.isArray(parsed)) {
      for (const t of parsed) {
        if (t && typeof t.id === 'string' && ONLINE_TRACK_ID_RE.test(t.id)) {
          onlineTrackCache.set(t.id, t);
        }
      }
    }
  } catch {
    // Ignore malformed localStorage
  }
}

export function registerOnlineTracks(tracks: Track[]): void {
  ensureOnlineCacheLoaded();
  let changed = false;
  for (const track of tracks) {
    if (!track || typeof track.id !== 'string') continue;
    if (!ONLINE_TRACK_ID_RE.test(track.id)) continue;
    onlineTrackCache.set(track.id, track);
    changed = true;
  }

  while (onlineTrackCache.size > 250) {
    const oldestKey = onlineTrackCache.keys().next().value;
    if (!oldestKey) break;
    onlineTrackCache.delete(oldestKey);
  }

  if (changed && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        ONLINE_CACHE_STORAGE_KEY,
        JSON.stringify(Array.from(onlineTrackCache.values()))
      );
    } catch {
      // Ignore quota errors
    }
  }
}

export function isValidTrackId(id: string): boolean {
  if (typeof id !== 'string' || id.length === 0 || id.length > 80) {
    return false;
  }
  return ONLINE_TRACK_ID_RE.test(id);
}

export function getTrackById(id: string): Track | undefined {
  if (!isValidTrackId(id)) return undefined;
  ensureOnlineCacheLoaded();
  return onlineTrackCache.get(id);
}

export function getAlbumById(_id: string): Album | undefined {
  return undefined;
}

export function getAlbumTracks(_albumId: string): Track[] {
  return [];
}

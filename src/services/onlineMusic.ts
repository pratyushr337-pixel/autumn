import {
  registerOnlineTracks,
  type MusicMood,
  type Track,
} from '../data/catalog';

const AUDIUS_API_BASE = 'https://api.audius.co/v1';
const AUDIUS_HOST_LIST_URL = 'https://api.audius.co';
const ITUNES_API_BASE = 'https://itunes.apple.com';
const AUDIUS_APP_NAME = 'Autumn';
const FALLBACK_COVER = '/assets/aistudio/New_Project__D45C732__d2f235ed.png';

const ACCENT_PALETTE = [
  { accent: '#f4b6c2', glow: 'rgba(244, 182, 194, 0.28)' },
  { accent: '#f7cad0', glow: 'rgba(247, 202, 208, 0.26)' },
  { accent: '#f9bec7', glow: 'rgba(249, 190, 199, 0.28)' },
  { accent: '#e89eb0', glow: 'rgba(232, 158, 176, 0.26)' },
  { accent: '#dfff00', glow: 'rgba(223, 255, 0, 0.22)' },
];

const AUDIUS_RAW_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const ITUNES_RAW_ID_RE = /^\d{1,20}$/;

let cachedAudiusBase: string | null = null;
let audiusBaseExpiresAt = 0;

function pickPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ACCENT_PALETTE[hash % ACCENT_PALETTE.length];
}

function mapMoodFromGenre(genre: string): MusicMood {
  const lower = genre.toLowerCase();
  if (
    lower.includes('electronic') ||
    lower.includes('dance') ||
    lower.includes('pop') ||
    lower.includes('punjabi')
  ) {
    return 'Kinetic';
  }
  if (lower.includes('hip-hop') || lower.includes('lo-fi') || lower.includes('chill')) {
    return 'Focus';
  }
  if (lower.includes('ambient') || lower.includes('acoustic') || lower.includes('classical')) {
    return 'Reflective';
  }
  if (lower.includes('house') || lower.includes('disco') || lower.includes('bollywood')) {
    return 'Euphoric';
  }
  return 'Late Night';
}

function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return FALLBACK_COVER;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL
  }
  return FALLBACK_COVER;
}

function sanitizeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL
  }
  return null;
}

const resolvedStreamCache = new Map<string, string>();

async function fetchJsonSafe<T>(
  url: string,
  signal?: AbortSignal,
  timeoutMs = 7000
): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onParentAbort = () => controller.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json, text/javascript, */*;q=0.8' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // Guards against SPA index.html fallbacks returning 200 text/html on static deploys,
    // while allowing iTunes API's "text/javascript; charset=utf-8" responses.
    if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
      return null;
    }
    const text = await res.text();
    const trimmed = text.trimStart();
    if (!trimmed || trimmed.startsWith('<')) {
      return null;
    }
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function getAudiusApiBases(signal?: AbortSignal): Promise<string[]> {
  const bases = [AUDIUS_API_BASE];
  if (cachedAudiusBase && audiusBaseExpiresAt > Date.now()) {
    bases.push(cachedAudiusBase);
    return bases;
  }

  const discovery = await fetchJsonSafe<{ data?: unknown }>(
    AUDIUS_HOST_LIST_URL,
    signal,
    4000
  );
  if (Array.isArray(discovery?.data)) {
    for (const entry of discovery.data.slice(0, 3)) {
      const safe = sanitizeHttpsUrl(entry);
      if (safe) {
        const cleanBase = `${safe.replace(/\/+$/, '')}/v1`;
        if (!bases.includes(cleanBase)) {
          bases.push(cleanBase);
        }
        if (!cachedAudiusBase) {
          cachedAudiusBase = cleanBase;
          audiusBaseExpiresAt = Date.now() + 10 * 60 * 1000;
        }
      }
    }
  }
  return bases;
}

interface RawAudiusTrack {
  id?: unknown;
  title?: unknown;
  duration?: unknown;
  genre?: unknown;
  release_date?: unknown;
  artwork?: Record<string, unknown> | null;
  user?: { name?: unknown } | null;
}

function mapDirectAudiusTrack(
  item: RawAudiusTrack,
  apiBase: string,
  trending = false
): Track | null {
  if (!item || typeof item.id !== 'string' || !AUDIUS_RAW_ID_RE.test(item.id)) {
    return null;
  }
  const id = `audius:${item.id}`;
  const title =
    typeof item.title === 'string' && item.title.trim()
      ? item.title.trim()
      : 'Untitled Track';
  const artist =
    item.user && typeof item.user.name === 'string' && item.user.name.trim()
      ? item.user.name.trim()
      : 'Audius Artist';
  const genre =
    typeof item.genre === 'string' && item.genre.trim()
      ? item.genre.trim()
      : 'Electronic';
  const duration =
    typeof item.duration === 'number' &&
    Number.isFinite(item.duration) &&
    item.duration > 0
      ? Math.round(item.duration)
      : 180;
  const artworkRaw =
    item.artwork?.['480x480'] ??
    item.artwork?.['1000x1000'] ??
    item.artwork?.['150x150'];
  const coverUrl = sanitizeImageUrl(artworkRaw);
  const year =
    typeof item.release_date === 'string' && /^\d{4}/.test(item.release_date)
      ? Number(item.release_date.slice(0, 4))
      : new Date().getFullYear();
  const palette = pickPalette(id);

  return {
    id,
    title,
    artist,
    albumId: `audius-single-${item.id}`,
    albumTitle: 'Online Release',
    coverUrl,
    duration,
    bpm: 120,
    musicalKey: 'Online',
    genre,
    mood: mapMoodFromGenre(genre),
    year,
    accentColor: palette.accent,
    glowColor: palette.glow,
    trending,
    audioUrl: `${apiBase}/tracks/${encodeURIComponent(item.id)}/stream?app_name=${AUDIUS_APP_NAME}`,
    source: 'audius',
    sourceLabel: 'Full Track',
  };
}

interface RawItunesTrack {
  trackId?: unknown;
  trackName?: unknown;
  artistName?: unknown;
  collectionName?: unknown;
  artworkUrl100?: unknown;
  previewUrl?: unknown;
  primaryGenreName?: unknown;
  releaseDate?: unknown;
}

function mapDirectItunesTrack(item: RawItunesTrack): Track | null {
  if (
    !item ||
    typeof item.trackId !== 'number' ||
    !Number.isInteger(item.trackId) ||
    !ITUNES_RAW_ID_RE.test(String(item.trackId))
  ) {
    return null;
  }
  const previewUrl = sanitizeHttpsUrl(item.previewUrl);
  if (!previewUrl) return null;

  const rawId = String(item.trackId);
  const id = `itunes:${rawId}`;
  const title =
    typeof item.trackName === 'string' && item.trackName.trim()
      ? item.trackName.trim()
      : 'Untitled Track';
  const artist =
    typeof item.artistName === 'string' && item.artistName.trim()
      ? item.artistName.trim()
      : 'Artist';
  const albumTitle =
    typeof item.collectionName === 'string' && item.collectionName.trim()
      ? item.collectionName.trim()
      : 'Single';
  const genre =
    typeof item.primaryGenreName === 'string' && item.primaryGenreName.trim()
      ? item.primaryGenreName.trim()
      : 'Pop';
  const hiResArt =
    typeof item.artworkUrl100 === 'string'
      ? item.artworkUrl100.replace(/100x100bb/i, '600x600bb')
      : '';
  const coverUrl = sanitizeImageUrl(hiResArt);
  const year =
    typeof item.releaseDate === 'string' && /^\d{4}/.test(item.releaseDate)
      ? Number(item.releaseDate.slice(0, 4))
      : new Date().getFullYear();
  const palette = pickPalette(id);

  return {
    id,
    title,
    artist,
    albumId: `itunes-album-${rawId}`,
    albumTitle,
    coverUrl,
    duration: 30,
    bpm: 118,
    musicalKey: 'Preview',
    genre,
    mood: mapMoodFromGenre(genre),
    year,
    accentColor: palette.accent,
    glowColor: palette.glow,
    audioUrl: previewUrl,
    source: 'itunes',
    sourceLabel: '30s Preview',
  };
}

async function fetchDirectAudiusTrending(
  limit: number,
  signal?: AbortSignal
): Promise<Track[]> {
  const bases = await getAudiusApiBases(signal);
  for (const base of bases) {
    if (signal?.aborted) return [];
    const data = await fetchJsonSafe<{ data?: RawAudiusTrack[] }>(
      `${base}/tracks/trending?limit=${limit}&app_name=${AUDIUS_APP_NAME}`,
      signal
    );
    if (Array.isArray(data?.data) && data.data.length > 0) {
      const mapped = data.data
        .map((item) => mapDirectAudiusTrack(item, base, true))
        .filter((t): t is Track => Boolean(t));
      if (mapped.length > 0) {
        cachedAudiusBase = base;
        audiusBaseExpiresAt = Date.now() + 10 * 60 * 1000;
        return mapped;
      }
    }
  }
  return [];
}

async function fetchDirectAudiusSearch(
  query: string,
  signal?: AbortSignal
): Promise<Track[]> {
  const bases = await getAudiusApiBases(signal);
  const encoded = encodeURIComponent(query);
  for (const base of bases) {
    if (signal?.aborted) return [];
    const data = await fetchJsonSafe<{ data?: RawAudiusTrack[] }>(
      `${base}/tracks/search?query=${encoded}&limit=12&app_name=${AUDIUS_APP_NAME}`,
      signal
    );
    if (Array.isArray(data?.data)) {
      const mapped = data.data
        .map((item) => mapDirectAudiusTrack(item, base, false))
        .filter((t): t is Track => Boolean(t));
      if (mapped.length > 0) return mapped;
    }
  }
  return [];
}

async function fetchDirectItunesSearch(
  query: string,
  limit = 12,
  signal?: AbortSignal
): Promise<Track[]> {
  const encoded = encodeURIComponent(query);
  const data = await fetchJsonSafe<{ results?: RawItunesTrack[] }>(
    `${ITUNES_API_BASE}/search?term=${encoded}&media=music&entity=song&limit=${limit}`,
    signal
  );
  if (!Array.isArray(data?.results)) return [];
  return data.results
    .map((item) => mapDirectItunesTrack(item))
    .filter((t): t is Track => Boolean(t));
}

export async function fetchTrendingTracks(
  limit = 16,
  signal?: AbortSignal
): Promise<Track[]> {
  const clamped = Math.max(1, Math.min(24, Math.floor(limit)));

  const serverData = await fetchJsonSafe<{ tracks?: Track[] }>(
    `/api/music/trending?limit=${clamped}`,
    signal
  );
  const serverTracks = Array.isArray(serverData?.tracks)
    ? serverData.tracks
    : [];
  if (serverTracks.length > 0) {
    registerOnlineTracks(serverTracks);
    return serverTracks;
  }

  if (signal?.aborted) return [];

  // Fallback for static deployments or unreachable server upstream
  const directAudius = await fetchDirectAudiusTrending(clamped, signal);
  if (directAudius.length > 0) {
    registerOnlineTracks(directAudius);
    return directAudius;
  }

  const directItunes = await fetchDirectItunesSearch(
    'top hits',
    clamped,
    signal
  );
  if (directItunes.length > 0) {
    registerOnlineTracks(directItunes);
  }
  return directItunes;
}

export async function searchTracksOnline(
  rawQuery: string,
  signal?: AbortSignal
): Promise<{ audius: Track[]; itunes: Track[]; tracks: Track[] }> {
  const cleanQuery = rawQuery.trim().slice(0, 100);
  if (cleanQuery.length < 2) {
    return { audius: [], itunes: [], tracks: [] };
  }

  const serverData = await fetchJsonSafe<{
    audius?: Track[];
    itunes?: Track[];
    tracks?: Track[];
  }>(`/api/music/search?q=${encodeURIComponent(cleanQuery)}`, signal);

  let audius = Array.isArray(serverData?.audius) ? serverData.audius : [];
  let itunes = Array.isArray(serverData?.itunes) ? serverData.itunes : [];

  if (signal?.aborted) {
    return { audius: [], itunes: [], tracks: [] };
  }

  // If either provider came back empty (e.g., static deploy HTML fallback or cloud IP throttling on iTunes),
  // fetch the missing provider directly from the browser via CORS.
  const [fallbackAudius, fallbackItunes] = await Promise.all([
    audius.length === 0
      ? fetchDirectAudiusSearch(cleanQuery, signal)
      : Promise.resolve(audius),
    itunes.length === 0
      ? fetchDirectItunesSearch(cleanQuery, 12, signal)
      : Promise.resolve(itunes),
  ]);

  audius = fallbackAudius;
  itunes = fallbackItunes;
  const combined = [...itunes, ...audius];
  if (combined.length > 0) {
    registerOnlineTracks(combined);
  }
  return { audius, itunes, tracks: combined };
}

export async function lookupTracksOnline(
  ids: string[],
  signal?: AbortSignal
): Promise<Track[]> {
  const uniqueIds = Array.from(new Set(ids)).slice(0, 25);
  if (uniqueIds.length === 0) return [];

  const serverData = await fetchJsonSafe<{ tracks?: Track[] }>(
    `/api/music/lookup?ids=${encodeURIComponent(uniqueIds.join(','))}`,
    signal
  );
  const resolved: Track[] = Array.isArray(serverData?.tracks)
    ? [...serverData.tracks]
    : [];

  if (signal?.aborted) return resolved;

  const resolvedIds = new Set(resolved.map((t) => t.id));
  const remaining = uniqueIds.filter((id) => !resolvedIds.has(id));
  if (remaining.length === 0) {
    if (resolved.length > 0) registerOnlineTracks(resolved);
    return resolved;
  }

  const itunesIds = remaining
    .filter((id) => id.startsWith('itunes:'))
    .map((id) => id.slice('itunes:'.length))
    .filter((id) => ITUNES_RAW_ID_RE.test(id));
  const audiusIds = remaining
    .filter((id) => id.startsWith('audius:'))
    .map((id) => id.slice('audius:'.length))
    .filter((id) => AUDIUS_RAW_ID_RE.test(id))
    .slice(0, 10);

  const tasks: Promise<void>[] = [];

  if (itunesIds.length > 0) {
    tasks.push(
      fetchJsonSafe<{ results?: RawItunesTrack[] }>(
        `${ITUNES_API_BASE}/lookup?id=${encodeURIComponent(itunesIds.join(','))}`,
        signal
      ).then((data) => {
        if (!Array.isArray(data?.results)) return;
        for (const item of data.results) {
          const mapped = mapDirectItunesTrack(item);
          if (mapped) resolved.push(mapped);
        }
      })
    );
  }

  if (audiusIds.length > 0) {
    const base = cachedAudiusBase || AUDIUS_API_BASE;
    for (const rawId of audiusIds) {
      tasks.push(
        fetchJsonSafe<{ data?: RawAudiusTrack }>(
          `${base}/tracks/${encodeURIComponent(rawId)}?app_name=${AUDIUS_APP_NAME}`,
          signal
        ).then((data) => {
          if (data?.data) {
            const mapped = mapDirectAudiusTrack(data.data, base, false);
            if (mapped) resolved.push(mapped);
          }
        })
      );
    }
  }

  await Promise.allSettled(tasks);
  if (resolved.length > 0) {
    registerOnlineTracks(resolved);
  }
  return resolved;
}

export function getCachedFallbackStreamUrl(trackId: string): string | null {
  return resolvedStreamCache.get(trackId) ?? null;
}

export async function resolveFallbackStreamUrl(
  track: Track
): Promise<string | null> {
  const existing = resolvedStreamCache.get(track.id);
  if (existing) return existing;

  if (track.id.startsWith('audius:')) {
    const rawId = track.id.slice('audius:'.length);
    if (!AUDIUS_RAW_ID_RE.test(rawId)) return null;
    const bases = await getAudiusApiBases();
    const base = bases[0] || AUDIUS_API_BASE;
    const url = `${base}/tracks/${encodeURIComponent(rawId)}/stream?app_name=${AUDIUS_APP_NAME}`;
    resolvedStreamCache.set(track.id, url);
    return url;
  }

  if (track.id.startsWith('itunes:')) {
    const rawId = track.id.slice('itunes:'.length);
    if (!ITUNES_RAW_ID_RE.test(rawId)) return null;
    const data = await fetchJsonSafe<{ results?: RawItunesTrack[] }>(
      `${ITUNES_API_BASE}/lookup?id=${encodeURIComponent(rawId)}`
    );
    const preview = sanitizeHttpsUrl(data?.results?.[0]?.previewUrl);
    if (preview) {
      resolvedStreamCache.set(track.id, preview);
    }
    return preview;
  }

  return null;
}

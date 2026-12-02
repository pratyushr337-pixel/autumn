import type { MusicMood, Track } from '../data/catalog.ts';

const AUDIUS_API_BASE = 'https://api.audius.co/v1';
const AUDIUS_HOST_LIST_URL = 'https://api.audius.co';
const ITUNES_API_BASE = 'https://itunes.apple.com';
const AUDIUS_APP_NAME = 'Autumn';
const UPSTREAM_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'AutumnMusic/1.0 (+https://autumn.music)',
};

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

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const trendingCache = new Map<string, CacheEntry<Track[]>>();
const searchCache = new Map<
  string,
  CacheEntry<{ audius: Track[]; itunes: Track[]; tracks: Track[] }>
>();
const trackLookupCache = new Map<string, CacheEntry<Track>>();

function pickPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ACCENT_PALETTE[hash % ACCENT_PALETTE.length];
}

function mapMoodFromGenre(genre: string): MusicMood {
  const lower = genre.toLowerCase();
  if (lower.includes('electronic') || lower.includes('dance') || lower.includes('pop') || lower.includes('punjabi')) {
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

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // Block private IPv4 ranges & link-local metadata IP
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }

  // Block IPv6 ULA / link-local
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
    return true;
  }

  return false;
}

export function assertSafeHttpsUrl(
  rawUrl: string,
  allowedHostSuffixes?: string[]
): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Blocked non-HTTPS upstream URL.');
  }
  if (!parsed.hostname || isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new Error('Blocked private or loopback upstream host.');
  }
  if (allowedHostSuffixes && allowedHostSuffixes.length > 0) {
    const host = parsed.hostname.toLowerCase();
    const matches = allowedHostSuffixes.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
    if (!matches) {
      throw new Error('Upstream host not in allowlist.');
    }
  }
  return parsed;
}

interface AudiusApiTrack {
  id?: unknown;
  title?: unknown;
  duration?: unknown;
  genre?: unknown;
  release_date?: unknown;
  artwork?: Record<string, unknown> | null;
  user?: {
    name?: unknown;
  } | null;
}

function mapAudiusTrack(item: AudiusApiTrack, trending = false): Track | null {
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
    typeof item.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0
      ? Math.round(item.duration)
      : 180;
  const artworkRaw =
    item.artwork?.['480x480'] ?? item.artwork?.['1000x1000'] ?? item.artwork?.['150x150'];
  const coverUrl = sanitizeImageUrl(artworkRaw);
  const year =
    typeof item.release_date === 'string' && /^\d{4}/.test(item.release_date)
      ? Number(item.release_date.slice(0, 4))
      : new Date().getFullYear();
  const palette = pickPalette(id);

  const track: Track = {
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
    audioUrl: `/api/music/stream/audius/${encodeURIComponent(item.id)}`,
    source: 'audius',
    sourceLabel: 'Full Track',
  };

  trackLookupCache.set(id, { value: track, expiresAt: Date.now() + 30 * 60 * 1000 });
  return track;
}

interface ItunesApiTrack {
  wrapperType?: unknown;
  kind?: unknown;
  trackId?: unknown;
  trackName?: unknown;
  artistName?: unknown;
  collectionName?: unknown;
  artworkUrl100?: unknown;
  previewUrl?: unknown;
  primaryGenreName?: unknown;
  releaseDate?: unknown;
}

function mapItunesTrack(item: ItunesApiTrack): Track | null {
  if (
    !item ||
    typeof item.trackId !== 'number' ||
    !Number.isInteger(item.trackId) ||
    !ITUNES_RAW_ID_RE.test(String(item.trackId)) ||
    typeof item.previewUrl !== 'string'
  ) {
    return null;
  }

  try {
    assertSafeHttpsUrl(item.previewUrl, ['itunes.apple.com', 'mzstatic.com']);
  } catch {
    return null;
  }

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

  const track: Track = {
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
    audioUrl: `/api/music/stream/itunes/${encodeURIComponent(rawId)}`,
    source: 'itunes',
    sourceLabel: '30s Preview',
  };

  trackLookupCache.set(id, { value: track, expiresAt: Date.now() + 30 * 60 * 1000 });
  return track;
}

function pruneCache<T>(cache: Map<string, CacheEntry<T>>, maxSize = 60) {
  while (cache.size > maxSize) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    cache.delete(oldestKey);
  }
}

let cachedAudiusBase: string | null = null;
let cachedAudiusBaseExpires = 0;

async function getAudiusApiBases(): Promise<string[]> {
  const bases = [AUDIUS_API_BASE];
  if (cachedAudiusBase && cachedAudiusBaseExpires > Date.now()) {
    bases.push(cachedAudiusBase);
    return bases;
  }

  try {
    const res = await fetch(AUDIUS_HOST_LIST_URL, {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: unknown };
      if (Array.isArray(json.data)) {
        for (const host of json.data.slice(0, 3)) {
          if (typeof host !== 'string') continue;
          try {
            const safe = assertSafeHttpsUrl(host).toString().replace(/\/+$/, '');
            const base = `${safe}/v1`;
            if (!bases.includes(base)) bases.push(base);
            if (!cachedAudiusBase) {
              cachedAudiusBase = base;
              cachedAudiusBaseExpires = Date.now() + 10 * 60 * 1000;
            }
          } catch {
            // Skip invalid host
          }
        }
      }
    }
  } catch {
    // Keep primary base
  }
  return bases;
}

export async function fetchTrendingOnlineTracks(limit = 14): Promise<Track[]> {
  const clampedLimit = Math.max(1, Math.min(24, Math.floor(limit)));
  const cacheKey = `trending:${clampedLimit}`;
  const cached = trendingCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let tracks: Track[] = [];
  const bases = await getAudiusApiBases();
  for (const base of bases) {
    try {
      const url = `${base}/tracks/trending?limit=${clampedLimit}&app_name=${AUDIUS_APP_NAME}`;
      const res = await fetch(url, {
        headers: UPSTREAM_HEADERS,
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { data?: AudiusApiTrack[] };
      const mapped = Array.isArray(json.data)
        ? json.data
            .map((item) => mapAudiusTrack(item, true))
            .filter((t): t is Track => Boolean(t))
        : [];
      if (mapped.length > 0) {
        tracks = mapped;
        cachedAudiusBase = base;
        cachedAudiusBaseExpires = Date.now() + 10 * 60 * 1000;
        break;
      }
    } catch {
      // Try next Audius host
    }
  }

  // Fallback to iTunes popular hits if Audius nodes are unreachable from cloud region
  if (tracks.length === 0) {
    try {
      const res = await fetch(
        `${ITUNES_API_BASE}/search?term=top%20hits&media=music&entity=song&limit=${clampedLimit}`,
        {
          headers: UPSTREAM_HEADERS,
          signal: AbortSignal.timeout(8000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: ItunesApiTrack[] };
        tracks = Array.isArray(data.results)
          ? data.results
              .map((item) => mapItunesTrack(item))
              .filter((t): t is Track => Boolean(t))
          : [];
      }
    } catch {
      // Ignore
    }
  }

  if (tracks.length === 0) {
    throw new Error('Online music providers are temporarily unreachable.');
  }

  trendingCache.set(cacheKey, {
    value: tracks,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  pruneCache(trendingCache, 10);
  return tracks;
}

export async function searchOnlineTracks(rawQuery: string): Promise<{
  audius: Track[];
  itunes: Track[];
  tracks: Track[];
}> {
  const cleanQuery = rawQuery.trim().slice(0, 100);
  if (cleanQuery.length < 2) {
    return { audius: [], itunes: [], tracks: [] };
  }

  const cacheKey = cleanQuery.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const encoded = encodeURIComponent(cleanQuery);
  const audiusSearchTask = (async () => {
    const bases = await getAudiusApiBases();
    for (const base of bases) {
      try {
        const r = await fetch(
          `${base}/tracks/search?query=${encoded}&limit=12&app_name=${AUDIUS_APP_NAME}`,
          {
            headers: UPSTREAM_HEADERS,
            signal: AbortSignal.timeout(8000),
          }
        );
        if (!r.ok) continue;
        const data = (await r.json()) as { data?: AudiusApiTrack[] };
        const mapped = Array.isArray(data.data)
          ? data.data
              .map((item) => mapAudiusTrack(item, false))
              .filter((t): t is Track => Boolean(t))
          : [];
        if (mapped.length > 0) return mapped;
      } catch {
        // Try next node
      }
    }
    return [] as Track[];
  })();

  const itunesSearchTask = fetch(
    `${ITUNES_API_BASE}/search?term=${encoded}&media=music&entity=song&limit=12`,
    {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(8000),
    }
  ).then(async (r) => {
    if (!r.ok) return [] as Track[];
    const data = (await r.json()) as { results?: ItunesApiTrack[] };
    return Array.isArray(data.results)
      ? data.results
          .map((item) => mapItunesTrack(item))
          .filter((t): t is Track => Boolean(t))
      : [];
  });

  const [audiusResult, itunesResult] = await Promise.allSettled([
    audiusSearchTask,
    itunesSearchTask,
  ]);

  const audius = audiusResult.status === 'fulfilled' ? audiusResult.value : [];
  const itunes = itunesResult.status === 'fulfilled' ? itunesResult.value : [];
  const tracks = [...itunes, ...audius];

  const payload = { audius, itunes, tracks };
  if (tracks.length > 0) {
    const ttlMs = itunes.length > 0 ? 3 * 60 * 1000 : 30 * 1000;
    searchCache.set(cacheKey, {
      value: payload,
      expiresAt: Date.now() + ttlMs,
    });
    pruneCache(searchCache, 50);
  }
  return payload;
}

export async function lookupOnlineTracksByIds(ids: string[]): Promise<Track[]> {
  const uniqueIds = Array.from(new Set(ids)).slice(0, 25);
  const resolved: Track[] = [];
  const missingAudius: string[] = [];
  const missingItunes: string[] = [];

  for (const id of uniqueIds) {
    const cached = trackLookupCache.get(id);
    if (cached && cached.expiresAt > Date.now()) {
      resolved.push(cached.value);
      continue;
    }
    if (id.startsWith('audius:')) {
      const rawId = id.slice('audius:'.length);
      if (AUDIUS_RAW_ID_RE.test(rawId)) missingAudius.push(rawId);
    } else if (id.startsWith('itunes:')) {
      const rawId = id.slice('itunes:'.length);
      if (ITUNES_RAW_ID_RE.test(rawId)) missingItunes.push(rawId);
    }
  }

  const tasks: Promise<void>[] = [];

  if (missingItunes.length > 0) {
    tasks.push(
      fetch(
        `${ITUNES_API_BASE}/lookup?id=${encodeURIComponent(missingItunes.join(','))}`,
        {
          headers: UPSTREAM_HEADERS,
          signal: AbortSignal.timeout(8000),
        }
      )
        .then(async (r) => {
          if (!r.ok) return;
          const data = (await r.json()) as { results?: ItunesApiTrack[] };
          if (!Array.isArray(data.results)) return;
          for (const item of data.results) {
            const mapped = mapItunesTrack(item);
            if (mapped) resolved.push(mapped);
          }
        })
        .catch(() => undefined)
    );
  }

  const audiusBase = cachedAudiusBase || AUDIUS_API_BASE;
  for (const rawId of missingAudius.slice(0, 10)) {
    tasks.push(
      fetch(
        `${audiusBase}/tracks/${encodeURIComponent(rawId)}?app_name=${AUDIUS_APP_NAME}`,
        {
          headers: UPSTREAM_HEADERS,
          signal: AbortSignal.timeout(8000),
        }
      )
        .then(async (r) => {
          if (!r.ok) return;
          const data = (await r.json()) as { data?: AudiusApiTrack };
          if (data.data) {
            const mapped = mapAudiusTrack(data.data, false);
            if (mapped) resolved.push(mapped);
          }
        })
        .catch(() => undefined)
    );
  }

  await Promise.allSettled(tasks);
  pruneCache(trackLookupCache, 300);
  return resolved;
}

export async function resolveItunesPreviewUrl(rawTrackId: string): Promise<string | null> {
  if (!ITUNES_RAW_ID_RE.test(rawTrackId)) return null;
  const res = await fetch(
    `${ITUNES_API_BASE}/lookup?id=${encodeURIComponent(rawTrackId)}`,
    {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: ItunesApiTrack[] };
  const preview = data.results?.[0]?.previewUrl;
  if (typeof preview !== 'string') return null;

  assertSafeHttpsUrl(preview, ['itunes.apple.com', 'mzstatic.com']);
  return preview;
}

export async function fetchSafeUpstreamAudio(
  initialUrl: string,
  rangeHeader: string | undefined,
  allowedHostSuffixes?: string[],
  signal?: AbortSignal
): Promise<Response> {
  let currentUrl = assertSafeHttpsUrl(initialUrl, allowedHostSuffixes).toString();

  for (let hop = 0; hop < 4; hop += 1) {
    const headers: Record<string, string> = {};
    if (rangeHeader) {
      headers.Range = rangeHeader;
    }

    const response = await fetch(currentUrl, {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal,
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Upstream redirect missing location header.');
      }
      const nextUrl = new URL(location, currentUrl);
      assertSafeHttpsUrl(nextUrl.toString(), allowedHostSuffixes);
      currentUrl = nextUrl.toString();
      continue;
    }

    return response;
  }

  throw new Error('Too many upstream audio redirects.');
}

export function isValidAudiusRawId(id: string): boolean {
  return AUDIUS_RAW_ID_RE.test(id);
}

export function isValidItunesRawId(id: string): boolean {
  return ITUNES_RAW_ID_RE.test(id);
}

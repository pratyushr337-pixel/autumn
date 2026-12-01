import 'dotenv/config';
import express from 'express';
import path from 'path';
import { Readable } from 'stream';
import type { ReadableStream as NodeWebReadableStream } from 'stream/web';
import { fileURLToPath } from 'url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  updateUserVisualizerPreference,
} from './src/db/users.ts';
import {
  addTrackToUserPlaylist,
  createUserPlaylist,
  deleteUserPlaylist,
  getUserLibraryData,
  recordUserPlayHistory,
  removeTrackFromUserPlaylist,
  toggleFavoriteTrack,
  updateUserPlaylist,
} from './src/db/library.ts';
import { isValidTrackId } from './src/data/catalog.ts';
import {
  fetchSafeUpstreamAudio,
  fetchTrendingOnlineTracks,
  isValidAudiusRawId,
  isValidItunesRawId,
  lookupOnlineTracksByIds,
  resolveItunesPreviewUrl,
  searchOnlineTracks,
} from './src/server/musicCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Online catalog: Trending full-length tracks (Audius)
app.get('/api/music/trending', async (req, res) => {
  try {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 14;
    const tracks = await fetchTrendingOnlineTracks(limit);
    res.json({ tracks });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load trending tracks.';
    res.status(502).json({ error: message, tracks: [] });
  }
});

// Online catalog: Live search across Audius (full tracks) & iTunes (popular hits previews)
app.get('/api/music/search', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const result = await searchOnlineTracks(q);
    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Online music search failed.';
    res.status(502).json({ error: message, audius: [], itunes: [], tracks: [] });
  }
});

// Online catalog: Hydrate saved online track IDs across reloads/sessions
app.get('/api/music/lookup', async (req, res) => {
  try {
    const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = rawIds
      .split(',')
      .map((s) => s.trim())
      .filter((s) => isValidTrackId(s) && (s.startsWith('audius:') || s.startsWith('itunes:')));
    if (ids.length === 0) {
      res.json({ tracks: [] });
      return;
    }
    const tracks = await lookupOnlineTracksByIds(ids);
    res.json({ tracks });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to lookup online tracks.';
    res.status(502).json({ error: message, tracks: [] });
  }
});

async function streamUpstreamAudioResponse(
  req: express.Request,
  res: express.Response,
  upstreamUrl: string,
  allowedHostSuffixes?: string[]
) {
  const controller = new AbortController();
  req.on('close', () => controller.abort());

  const rangeHeader =
    typeof req.headers.range === 'string' ? req.headers.range : undefined;
  const upstream = await fetchSafeUpstreamAudio(
    upstreamUrl,
    rangeHeader,
    allowedHostSuffixes,
    controller.signal
  );

  if (!upstream.ok && upstream.status !== 206) {
    res.status(upstream.status === 404 ? 404 : 502).json({
      error: 'Upstream audio stream unavailable.',
    });
    return;
  }

  const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
  const contentLength = upstream.headers.get('content-length');
  const contentRange = upstream.headers.get('content-range');
  const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';

  res.status(upstream.status === 206 ? 206 : 200);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', acceptRanges);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  if (contentLength) res.setHeader('Content-Length', contentLength);
  if (contentRange) res.setHeader('Content-Range', contentRange);

  if (!upstream.body) {
    res.end();
    return;
  }

  const nodeStream = Readable.fromWeb(
    upstream.body as unknown as NodeWebReadableStream
  );
  nodeStream.on('error', () => {
    if (!res.headersSent) {
      res.status(502).end();
    } else {
      res.end();
    }
  });
  nodeStream.pipe(res);
}

// Same-origin audio proxy for Audius full tracks (enables Web Audio AnalyserNode safely)
app.get('/api/music/stream/audius/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidAudiusRawId(id)) {
    res.status(400).json({ error: 'Invalid Audius track ID.' });
    return;
  }
  try {
    const streamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=Autumn`;
    await streamUpstreamAudioResponse(req, res, streamUrl);
  } catch {
    if (!res.headersSent) {
      res.status(502).json({ error: 'Failed to stream Audius track.' });
    }
  }
});

// Same-origin audio proxy for iTunes previews (enables Web Audio AnalyserNode safely)
app.get('/api/music/stream/itunes/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidItunesRawId(id)) {
    res.status(400).json({ error: 'Invalid iTunes track ID.' });
    return;
  }
  try {
    const previewUrl = await resolveItunesPreviewUrl(id);
    if (!previewUrl) {
      res.status(404).json({ error: 'Preview unavailable for this track.' });
      return;
    }
    await streamUpstreamAudioResponse(req, res, previewUrl, [
      'itunes.apple.com',
      'mzstatic.com',
    ]);
  } catch {
    if (!res.headersSent) {
      res.status(502).json({ error: 'Failed to stream track preview.' });
    }
  }
});

// Protected: Get or create authenticated user profile + full library state
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(
      tokenUser.uid,
      tokenUser.email || '',
      tokenUser.name || null,
      tokenUser.picture || null
    );
    const library = await getUserLibraryData(dbUser.id);
    res.json({
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        photoUrl: dbUser.photoUrl,
        visualizerStyle: dbUser.visualizerStyle,
      },
      ...library,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load profile.';
    res.status(500).json({ error: message });
  }
});

// Protected: Update user visualizer preference
app.patch('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { visualizerStyle } = req.body as { visualizerStyle?: string };
    const allowed = ['bars', 'radial', 'wave', 'particles'];
    if (!visualizerStyle || !allowed.includes(visualizerStyle)) {
      res.status(400).json({ error: 'Invalid visualizer style.' });
      return;
    }

    const tokenUser = req.user!;
    await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
    const updated = await updateUserVisualizerPreference(
      tokenUser.uid,
      visualizerStyle
    );
    res.json({ visualizerStyle: updated?.visualizerStyle ?? visualizerStyle });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to save preference.';
    res.status(500).json({ error: message });
  }
});

// Protected: Toggle favorite track
app.post('/api/favorites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { trackId } = req.body as { trackId?: string };
    if (!trackId || !isValidTrackId(trackId)) {
      res.status(400).json({ error: 'Valid trackId is required.' });
      return;
    }

    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
    const result = await toggleFavoriteTrack(dbUser.id, trackId);
    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to toggle favorite.';
    res.status(500).json({ error: message });
  }
});

// Protected: Create playlist
app.post('/api/playlists', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, description, accentColor, initialTrackIds } = req.body as {
      name?: string;
      description?: string;
      accentColor?: string;
      initialTrackIds?: string[];
    };

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Playlist name is required.' });
      return;
    }

    const validTrackIds = Array.isArray(initialTrackIds)
      ? initialTrackIds.filter((id) => isValidTrackId(id))
      : [];

    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
    const playlist = await createUserPlaylist(
      dbUser.id,
      name,
      description || '',
      accentColor || '#f4b6c2',
      validTrackIds
    );
    res.status(201).json({ playlist });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to create playlist.';
    res.status(500).json({ error: message });
  }
});

// Protected: Rename / update playlist
app.patch('/api/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const playlistId = Number(req.params.id);
    const { name, description } = req.body as {
      name?: string;
      description?: string;
    };

    if (!Number.isInteger(playlistId) || !name || !name.trim()) {
      res.status(400).json({ error: 'Valid playlist ID and name are required.' });
      return;
    }

    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
    const updated = await updateUserPlaylist(
      dbUser.id,
      playlistId,
      name,
      description
    );
    if (!updated) {
      res.status(404).json({ error: 'Playlist not found.' });
      return;
    }
    res.json({ playlist: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update playlist.';
    res.status(500).json({ error: message });
  }
});

// Protected: Delete playlist
app.delete('/api/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const playlistId = Number(req.params.id);
    if (!Number.isInteger(playlistId)) {
      res.status(400).json({ error: 'Valid playlist ID is required.' });
      return;
    }

    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
    const removed = await deleteUserPlaylist(dbUser.id, playlistId);
    if (!removed) {
      res.status(404).json({ error: 'Playlist not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete playlist.';
    res.status(500).json({ error: message });
  }
});

// Protected: Add track to playlist
app.post(
  '/api/playlists/:id/tracks',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const playlistId = Number(req.params.id);
      const { trackId } = req.body as { trackId?: string };

      if (!Number.isInteger(playlistId) || !trackId || !isValidTrackId(trackId)) {
        res.status(400).json({ error: 'Valid playlist ID and trackId required.' });
        return;
      }

      const tokenUser = req.user!;
      const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
      const result = await addTrackToUserPlaylist(dbUser.id, playlistId, trackId);
      if (!result.found) {
        res.status(404).json({ error: 'Playlist not found.' });
        return;
      }
      res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to add track.';
      res.status(500).json({ error: message });
    }
  }
);

// Protected: Remove track from playlist
app.delete(
  '/api/playlists/:id/tracks/:trackId',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const playlistId = Number(req.params.id);
      const { trackId } = req.params;

      if (!Number.isInteger(playlistId) || !trackId) {
        res.status(400).json({ error: 'Valid playlist ID and trackId required.' });
        return;
      }

      const tokenUser = req.user!;
      const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
      const result = await removeTrackFromUserPlaylist(
        dbUser.id,
        playlistId,
        trackId
      );
      if (!result.found) {
        res.status(404).json({ error: 'Playlist not found.' });
        return;
      }
      res.json({ removed: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to remove track.';
      res.status(500).json({ error: message });
    }
  }
);

// Protected: Record play history
app.post('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { trackId } = req.body as { trackId?: string };
    if (!trackId || !isValidTrackId(trackId)) {
      res.status(400).json({ error: 'Valid trackId is required.' });
      return;
    }

    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(tokenUser.uid, tokenUser.email || '');
    await recordUserPlayHistory(dbUser.id, trackId);
    res.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to record play history.';
    res.status(500).json({ error: message });
  }
});

// Protected: Merge guest local favorites/history on initial sign-in if cloud library is empty
app.post('/api/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { favoriteIds = [], recentTrackIds = [] } = req.body as {
      favoriteIds?: string[];
      recentTrackIds?: string[];
    };

    const tokenUser = req.user!;
    const dbUser = await getOrCreateUser(
      tokenUser.uid,
      tokenUser.email || '',
      tokenUser.name || null,
      tokenUser.picture || null
    );

    const current = await getUserLibraryData(dbUser.id);
    if (current.favoriteIds.length === 0 && Array.isArray(favoriteIds)) {
      for (const tid of favoriteIds) {
        if (isValidTrackId(tid)) {
          await toggleFavoriteTrack(dbUser.id, tid);
        }
      }
    }
    if (current.recentTrackIds.length === 0 && Array.isArray(recentTrackIds)) {
      for (const tid of [...recentTrackIds].reverse().slice(0, 10)) {
        if (isValidTrackId(tid)) {
          await recordUserPlayHistory(dbUser.id, tid);
        }
      }
    }

    const merged = await getUserLibraryData(dbUser.id);
    res.json({
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        photoUrl: dbUser.photoUrl,
        visualizerStyle: dbUser.visualizerStyle,
      },
      ...merged,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to sync library.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sona server running on http://localhost:${PORT}`);
  });
}

startServer();

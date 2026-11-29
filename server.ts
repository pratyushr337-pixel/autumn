import 'dotenv/config';
import express from 'express';
import path from 'path';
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
import { synthesizeTrackWav } from './src/audio/synthEngine.ts';
import { getTrackById } from './src/data/catalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json());

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Real same-origin WAV streaming endpoint with HTTP Byte Range (206 Partial Content) support
app.get('/api/audio/:trackId', (req, res) => {
  const { trackId } = req.params;
  const track = getTrackById(trackId);
  if (!track) {
    res.status(404).json({ error: 'Track not found' });
    return;
  }

  const wavBuffer = synthesizeTrackWav(trackId);
  if (!wavBuffer) {
    res.status(404).json({ error: 'Audio stream unavailable' });
    return;
  }

  const total = wavBuffer.length;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;

    if (Number.isNaN(start) || start >= total || end >= total || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      return;
    }

    const chunkSize = end - start + 1;
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', chunkSize);
    res.end(wavBuffer.subarray(start, end + 1));
    return;
  }

  res.setHeader('Content-Length', total);
  res.end(wavBuffer);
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
    if (!trackId || !getTrackById(trackId)) {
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
      ? initialTrackIds.filter((id) => Boolean(getTrackById(id)))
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

      if (!Number.isInteger(playlistId) || !trackId || !getTrackById(trackId)) {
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
    if (!trackId || !getTrackById(trackId)) {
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
        if (getTrackById(tid)) {
          await toggleFavoriteTrack(dbUser.id, tid);
        }
      }
    }
    if (current.recentTrackIds.length === 0 && Array.isArray(recentTrackIds)) {
      for (const tid of [...recentTrackIds].reverse().slice(0, 10)) {
        if (getTrackById(tid)) {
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

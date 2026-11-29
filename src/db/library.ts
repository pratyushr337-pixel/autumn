import { db } from './index.ts';
import {
  favorites,
  playHistory,
  playlistTracks,
  playlists,
} from './schema.ts';
import { and, asc, desc, eq } from 'drizzle-orm';

export interface HydratedPlaylist {
  id: number;
  name: string;
  description: string;
  accentColor: string;
  trackIds: string[];
  createdAt: string;
  updatedAt: string;
}

export async function getUserLibraryData(userId: number) {
  try {
    const [favRows, playlistRows, historyRows] = await Promise.all([
      db
        .select()
        .from(favorites)
        .where(eq(favorites.userId, userId))
        .orderBy(desc(favorites.createdAt)),
      db
        .select()
        .from(playlists)
        .where(eq(playlists.userId, userId))
        .orderBy(desc(playlists.updatedAt)),
      db
        .select()
        .from(playHistory)
        .where(eq(playHistory.userId, userId))
        .orderBy(desc(playHistory.playedAt))
        .limit(30),
    ]);

    const hydratedPlaylists: HydratedPlaylist[] = await Promise.all(
      playlistRows.map(async (pl) => {
        const tracks = await db
          .select()
          .from(playlistTracks)
          .where(eq(playlistTracks.playlistId, pl.id))
          .orderBy(asc(playlistTracks.position), asc(playlistTracks.addedAt));
        return {
          id: pl.id,
          name: pl.name,
          description: pl.description,
          accentColor: pl.accentColor,
          trackIds: tracks.map((t) => t.trackId),
          createdAt: pl.createdAt.toISOString(),
          updatedAt: pl.updatedAt.toISOString(),
        };
      })
    );

    // Deduplicate recent history while keeping most recent order
    const seenHistory = new Set<string>();
    const recentTrackIds: string[] = [];
    for (const row of historyRows) {
      if (!seenHistory.has(row.trackId)) {
        seenHistory.add(row.trackId);
        recentTrackIds.push(row.trackId);
      }
    }

    return {
      favoriteIds: favRows.map((f) => f.trackId),
      playlists: hydratedPlaylists,
      recentTrackIds: recentTrackIds.slice(0, 14),
    };
  } catch (error) {
    console.error('Database query failed in getUserLibraryData:', error);
    throw new Error('Failed to load your library data.', { cause: error });
  }
}

export async function toggleFavoriteTrack(userId: number, trackId: string) {
  try {
    const existing = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.trackId, trackId)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .delete(favorites)
        .where(eq(favorites.id, existing[0].id));
      return { liked: false };
    } else {
      await db.insert(favorites).values({ userId, trackId });
      return { liked: true };
    }
  } catch (error) {
    console.error('Database query failed in toggleFavoriteTrack:', error);
    throw new Error('Failed to update favorite status.', { cause: error });
  }
}

export async function createUserPlaylist(
  userId: number,
  name: string,
  description: string,
  accentColor: string,
  initialTrackIds: string[] = []
): Promise<HydratedPlaylist> {
  try {
    const [created] = await db
      .insert(playlists)
      .values({
        userId,
        name: name.trim().slice(0, 80),
        description: description.trim().slice(0, 240),
        accentColor,
      })
      .returning();

    if (initialTrackIds.length > 0) {
      const uniqueTrackIds = Array.from(new Set(initialTrackIds));
      await db.insert(playlistTracks).values(
        uniqueTrackIds.map((trackId, idx) => ({
          playlistId: created.id,
          trackId,
          position: idx,
        }))
      );
    }

    return {
      id: created.id,
      name: created.name,
      description: created.description,
      accentColor: created.accentColor,
      trackIds: Array.from(new Set(initialTrackIds)),
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Database query failed in createUserPlaylist:', error);
    throw new Error('Failed to create playlist.', { cause: error });
  }
}

export async function updateUserPlaylist(
  userId: number,
  playlistId: number,
  name: string,
  description?: string
) {
  try {
    const [updated] = await db
      .update(playlists)
      .set({
        name: name.trim().slice(0, 80),
        ...(description !== undefined
          ? { description: description.trim().slice(0, 240) }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
      .returning();

    return updated ?? null;
  } catch (error) {
    console.error('Database query failed in updateUserPlaylist:', error);
    throw new Error('Failed to update playlist.', { cause: error });
  }
}

export async function deleteUserPlaylist(userId: number, playlistId: number) {
  try {
    const deleted = await db
      .delete(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
      .returning();

    return deleted.length > 0;
  } catch (error) {
    console.error('Database query failed in deleteUserPlaylist:', error);
    throw new Error('Failed to delete playlist.', { cause: error });
  }
}

export async function addTrackToUserPlaylist(
  userId: number,
  playlistId: number,
  trackId: string
) {
  try {
    const owned = await db
      .select()
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
      .limit(1);

    if (owned.length === 0) {
      return { found: false };
    }

    const existingTracks = await db
      .select()
      .from(playlistTracks)
      .where(eq(playlistTracks.playlistId, playlistId));

    const alreadyIn = existingTracks.some((t) => t.trackId === trackId);
    if (!alreadyIn) {
      await db.insert(playlistTracks).values({
        playlistId,
        trackId,
        position: existingTracks.length,
      });
      await db
        .update(playlists)
        .set({ updatedAt: new Date() })
        .where(eq(playlists.id, playlistId));
    }

    return { found: true, added: !alreadyIn };
  } catch (error) {
    console.error('Database query failed in addTrackToUserPlaylist:', error);
    throw new Error('Failed to add track to playlist.', { cause: error });
  }
}

export async function removeTrackFromUserPlaylist(
  userId: number,
  playlistId: number,
  trackId: string
) {
  try {
    const owned = await db
      .select()
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
      .limit(1);

    if (owned.length === 0) {
      return { found: false };
    }

    await db
      .delete(playlistTracks)
      .where(
        and(
          eq(playlistTracks.playlistId, playlistId),
          eq(playlistTracks.trackId, trackId)
        )
      );

    await db
      .update(playlists)
      .set({ updatedAt: new Date() })
      .where(eq(playlists.id, playlistId));

    return { found: true };
  } catch (error) {
    console.error(
      'Database query failed in removeTrackFromUserPlaylist:',
      error
    );
    throw new Error('Failed to remove track from playlist.', { cause: error });
  }
}

export async function recordUserPlayHistory(userId: number, trackId: string) {
  try {
    await db.insert(playHistory).values({ userId, trackId });
  } catch (error) {
    console.error('Database query failed in recordUserPlayHistory:', error);
    throw new Error('Failed to record playback history.', { cause: error });
  }
}

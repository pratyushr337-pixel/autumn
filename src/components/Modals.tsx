import React, { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { Track } from '../data/catalog';
import { useLibrary, type UserPlaylist } from '../context/LibraryContext';

const ACCENT_OPTIONS = [
  '#f4b6c2',
  '#f7cad0',
  '#e89eb0',
  '#f9bec7',
  '#56b4c4',
  '#94a3b8',
];

interface PlaylistFormModalProps {
  open: boolean;
  initialPlaylist?: UserPlaylist | null;
  onClose: () => void;
  onCreated?: (playlist: UserPlaylist) => void;
}

export function PlaylistFormModal({
  open,
  initialPlaylist,
  onClose,
  onCreated,
}: PlaylistFormModalProps) {
  const { createPlaylist, renamePlaylist } = useLibrary();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState(ACCENT_OPTIONS[0]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialPlaylist?.name ?? '');
      setDescription(initialPlaylist?.description ?? '');
      setAccentColor(initialPlaylist?.accentColor ?? ACCENT_OPTIONS[0]);
    }
  }, [open, initialPlaylist]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      if (initialPlaylist) {
        await renamePlaylist(initialPlaylist.id, name, description);
      } else {
        const created = await createPlaylist(name, description, accentColor);
        if (created && onCreated) {
          onCreated(created);
        }
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-modal-title"
        className="shadow-burgundy max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#380e1e] p-6"
      >
        <div className="flex items-center justify-between">
          <h3
            id="playlist-modal-title"
            className="font-display text-lg font-semibold text-white"
          >
            {initialPlaylist ? 'Edit Playlist' : 'New Playlist'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#f4b6c2]/80 hover:bg-white/[0.06] hover:text-[#f9bec7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="playlist-name-input"
              className="mb-1.5 block text-xs font-medium text-[#f4b6c2]"
            >
              Name
            </label>
            <input
              id="playlist-name-input"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Late Night Synthesis"
              autoFocus
              className="w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-[#f4b6c2]/60 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="playlist-desc-input"
              className="mb-1.5 block text-xs font-medium text-[#f4b6c2]"
            >
              Description
            </label>
            <textarea
              id="playlist-desc-input"
              rows={2}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes about the mood or sound"
              className="w-full resize-none rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-[#f4b6c2]/60 focus:border-white/30 focus:outline-none"
            />
          </div>

          {!initialPlaylist && (
            <div>
              <span className="mb-2 block text-xs font-medium text-[#f4b6c2]">
                Cover Accent
              </span>
              <div className="flex items-center gap-2.5">
                {ACCENT_OPTIONS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAccentColor(color)}
                    aria-label={`Select accent color ${color}`}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform ${
                      accentColor === color
                        ? 'scale-110 border-white'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: color }}
                  >
                    {accentColor === color && (
                      <Check className="h-3.5 w-3.5 text-zinc-950" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#f4b6c2] hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-opacity hover:bg-zinc-200 disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : initialPlaylist
                ? 'Save Changes'
                : 'Create Playlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddToPlaylistModalProps {
  track: Track | null;
  onClose: () => void;
}

export function AddToPlaylistModal({ track, onClose }: AddToPlaylistModalProps) {
  const { playlists, addTrackToPlaylist, removeTrackFromPlaylist, createPlaylist } =
    useLibrary();
  const [quickName, setQuickName] = useState('');

  if (!track) return null;

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    await createPlaylist(quickName, '', track.accentColor, [track.id]);
    setQuickName('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-to-playlist-title"
        className="shadow-burgundy max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#380e1e] p-6"
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h3
              id="add-to-playlist-title"
              className="font-display text-lg font-semibold text-white"
            >
              Add to Playlist
            </h3>
            <p className="truncate text-xs text-[#f4b6c2]/80">
              {track.title} · {track.artist}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#f4b6c2]/80 hover:bg-white/[0.06] hover:text-[#f9bec7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-60 space-y-1.5 overflow-y-auto pr-1">
          {playlists.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#f4b6c2]/65">
              No playlists yet. Create one below.
            </p>
          ) : (
            playlists.map((pl) => {
              const hasTrack = pl.trackIds.includes(track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() =>
                    void (hasTrack
                      ? removeTrackFromPlaylist(pl.id, track.id)
                      : addTrackToPlaylist(pl.id, track.id))
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-transparent px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {pl.name}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#f4b6c2]/80">
                      {pl.trackIds.length} tracks
                    </p>
                  </div>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      hasTrack
                        ? 'bg-white text-zinc-950'
                        : 'border border-white/15 text-[#f4b6c2]/80'
                    }`}
                  >
                    {hasTrack ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <form
          onSubmit={(e) => void handleQuickCreate(e)}
          className="mt-4 flex gap-2 border-t border-white/[0.07] pt-4"
        >
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder="New playlist name..."
            maxLength={80}
            className="flex-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-[#f4b6c2]/60 focus:border-white/30 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickName.trim()}
            className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-40"
          >
            Create
          </button>
        </form>
      </div>
    </div>
  );
}

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  const items = [
    { key: 'Space', action: 'Play or pause current track' },
    { key: 'N / P', action: 'Next or previous track' },
    { key: '← / →', action: 'Seek backward or forward 10 seconds' },
    { key: 'M', action: 'Mute or unmute audio' },
    { key: 'S', action: 'Toggle shuffle mode' },
    { key: 'R', action: 'Cycle repeat mode' },
    { key: 'L', action: 'Like or unlike current track' },
    { key: 'V', action: 'Open or close Now Playing Visualizer' },
    { key: '/', action: 'Jump to Search' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="shadow-burgundy max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#380e1e] p-6"
      >
        <div className="flex items-center justify-between">
          <h3
            id="shortcuts-title"
            className="font-display text-lg font-semibold text-white"
          >
            Keyboard Shortcuts
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#f4b6c2]/80 hover:bg-white/[0.06] hover:text-[#f9bec7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-white/[0.06]">
          {items.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <span className="text-[#f4b6c2]">{item.action}</span>
              <kbd className="font-mono-tabular rounded-md border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 text-xs text-[#f7cad0]">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

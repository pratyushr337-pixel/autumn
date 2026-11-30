import { useState } from 'react';
import { Clock, ListMusic, Play, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { getTrackById, type Track } from '../data/catalog';
import { formatTime } from '../utils/format';

export function QueueDrawer() {
  const {
    currentTrack,
    queue,
    isQueueOpen,
    setQueueOpen,
    playTrack,
    removeFromQueue,
    clearQueue,
  } = usePlayer();
  const { recentTrackIds } = useLibrary();
  const [tab, setTab] = useState<'queue' | 'history'>('queue');

  const recentTracks = recentTrackIds
    .map((id) => getTrackById(id))
    .filter((t): t is Track => Boolean(t));

  return (
    <AnimatePresence>
      {isQueueOpen && (
        <>
          <motion.div
            key="queue-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setQueueOpen(false)}
            className="fixed inset-0 z-[45] bg-black/55 backdrop-blur-xs"
          />

          <motion.aside
            key="queue-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-sm flex-col border-l border-white/[0.08] bg-[#200610]/95 pb-[env(safe-area-inset-bottom)] shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setTab('queue')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'queue'
                      ? 'bg-white text-zinc-950'
                      : 'text-[#f4b6c2]/80 hover:text-[#f9bec7]'
                  }`}
                >
                  <ListMusic className="h-3.5 w-3.5" />
                  <span>Up Next</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'history'
                      ? 'bg-white text-zinc-950'
                      : 'text-[#f4b6c2]/80 hover:text-[#f9bec7]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Recent</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Close queue drawer"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#f4b6c2]/80 hover:bg-white/[0.06] hover:text-[#f9bec7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {tab === 'queue' ? (
                <div className="space-y-5">
                  <div>
                    <p className="mb-2 px-1 text-xs font-medium text-[#f4b6c2]/80">
                      Now Playing
                    </p>
                    <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-transparent p-2.5">
                      <img
                        src={currentTrack.coverUrl}
                        alt={currentTrack.albumTitle}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-sm font-medium"
                          style={{ color: currentTrack.accentColor }}
                        >
                          {currentTrack.title}
                        </p>
                        <p className="truncate text-xs text-[#f4b6c2]/80">
                          {currentTrack.artist}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#f4b6c2]/80">
                        {formatTime(currentTrack.duration)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between px-1">
                      <p className="text-xs font-medium text-[#f4b6c2]/80">
                        Queue ({queue.length})
                      </p>
                      {queue.length > 1 && (
                        <button
                          type="button"
                          onClick={clearQueue}
                          className="text-xs text-[#f4b6c2]/80 hover:text-[#f9bec7]"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      {queue.map((item, idx) => {
                        const isActive = item.id === currentTrack.id;
                        return (
                          <div
                            key={`${item.id}-${idx}`}
                            className={`group flex items-center gap-3 rounded-lg p-2 transition-colors ${
                              isActive
                                ? 'bg-white/[0.07]'
                                : 'hover:bg-white/[0.04]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => playTrack(item, queue)}
                              className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md"
                            >
                              <img
                                src={item.coverUrl}
                                alt={item.albumTitle}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                                <Play className="h-3.5 w-3.5 fill-current text-white" />
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => playTrack(item, queue)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <p
                                className="truncate text-sm font-medium"
                                style={{
                                  color: isActive
                                    ? item.accentColor
                                    : '#f4f4f5',
                                }}
                              >
                                {item.title}
                              </p>
                              <p className="truncate text-xs text-[#f4b6c2]/80">
                                {item.artist}
                              </p>
                            </button>

                            {!isActive && (
                              <button
                                type="button"
                                onClick={() => removeFromQueue(idx)}
                                aria-label={`Remove ${item.title} from queue`}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-[#f4b6c2]/65 opacity-0 transition-opacity hover:bg-white/[0.06] hover:text-rose-400 group-hover:opacity-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  {recentTracks.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#f4b6c2]/65">
                      Tracks you play will appear here.
                    </p>
                  ) : (
                    recentTracks.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => playTrack(item)}
                        className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-white/[0.04]"
                      >
                        <img
                          src={item.coverUrl}
                          alt={item.albumTitle}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-md object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-zinc-100">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-[#f4b6c2]/80">
                            {item.artist}
                          </p>
                        </div>
                        <span className="font-mono-tabular text-xs text-[#f4b6c2]/65">
                          {formatTime(item.duration)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

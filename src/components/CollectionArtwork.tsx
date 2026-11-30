import { getTrackById } from '../data/catalog';
import { WaterRippleSurface } from './WaterRippleSurface';

interface CollectionArtworkProps {
  title: string;
  accentColor: string;
  trackIds: string[];
  className?: string;
}

export function CollectionArtwork({
  title,
  accentColor,
  trackIds,
  className = 'aspect-square w-full',
}: CollectionArtworkProps) {
  const tracks = trackIds
    .map((id) => getTrackById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  // If playlist has 4+ tracks with distinct covers, render clean 2x2 mosaic; otherwise bespoke geometric artwork
  const uniqueCovers = Array.from(new Set(tracks.map((t) => t.coverUrl)));

  if (uniqueCovers.length >= 4) {
    return (
      <div
        className={`shadow-burgundy relative grid grid-cols-2 grid-rows-2 overflow-hidden rounded-xl border border-white/[0.08] bg-[#4c182b] ${className}`}
      >
        <WaterRippleSurface accentColor={accentColor} />
        {uniqueCovers.slice(0, 4).map((url, idx) => (
          <img
            key={idx}
            src={url}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`shadow-burgundy relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/[0.08] p-4 ${className}`}
      style={{
        background: `radial-gradient(circle at 80% 18%, ${accentColor}38, #471628 72%)`,
      }}
    >
      <WaterRippleSurface accentColor={accentColor} />
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 opacity-25"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke={accentColor}
          strokeWidth="1.2"
        />
        <circle
          cx="60"
          cy="60"
          r="32"
          fill="none"
          stroke="#ffffff"
          strokeWidth="0.8"
          strokeDasharray="4 4"
        />
        <circle cx="60" cy="60" r="14" fill={accentColor} fillOpacity="0.35" />
      </svg>

      <div className="relative z-10 font-mono-tabular text-[11px] text-[#f4b6c2]/80">
        {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
      </div>

      <div className="relative z-10">
        <div
          className="mb-2 h-[2px] w-8 rounded-full"
          style={{ backgroundColor: accentColor }}
        />
        <p className="font-display line-clamp-2 text-base font-semibold leading-snug text-zinc-100">
          {title}
        </p>
      </div>
    </div>
  );
}

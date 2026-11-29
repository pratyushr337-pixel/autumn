import React, { useState } from 'react';
import { Disc3, Pause, Play } from 'lucide-react';

interface ArtworkCardProps {
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  accentColor: string;
  isCurrent?: boolean;
  isPlaying?: boolean;
  onPlayClick?: (e: React.MouseEvent) => void;
  onCardClick?: () => void;
  sizeClass?: string;
}

export function ArtworkCard({
  src,
  alt,
  title,
  subtitle,
  accentColor,
  isCurrent = false,
  isPlaying = false,
  onPlayClick,
  onCardClick,
  sizeClass = 'aspect-square w-full',
}: ArtworkCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -y * 7,
      ry: x * 7,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <div
      onClick={onCardClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(700px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`shadow-burgundy group relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#4c182b] ${sizeClass} ${
        onCardClick ? 'cursor-pointer' : ''
      }`}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center p-4 text-center"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${accentColor}40, #4c182b 75%)`,
          }}
        >
          <Disc3 className="mb-2 h-10 w-10 text-zinc-300/70" />
          <span className="line-clamp-2 text-xs font-medium text-zinc-200">
            {title}
          </span>
          {subtitle && (
            <span className="mt-1 line-clamp-1 text-[11px] text-zinc-400">
              {subtitle}
            </span>
          )}
        </div>
      )}

      {/* Subtle bottom vignette for play button legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />

      {onPlayClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlayClick(e);
          }}
          aria-label={isCurrent && isPlaying ? `Pause ${title}` : `Play ${title}`}
          className={`absolute bottom-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 shadow-lg transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            isCurrent
              ? 'translate-y-0 opacity-100'
              : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          )}
        </button>
      )}
    </div>
  );
}

import React, { memo, useRef, useState } from 'react';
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

export const ArtworkCard = memo(function ArtworkCard({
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
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(700px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
  };

  const handleMouseLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = 'perspective(700px) rotateX(0deg) rotateY(0deg)';
    }
  };

  return (
    <div
      ref={cardRef}
      onClick={onCardClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: 'perspective(700px) rotateX(0deg) rotateY(0deg)',
        transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`shadow-burgundy group relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#380e1e] ${sizeClass} ${
        onCardClick ? 'cursor-pointer' : ''
      }`}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center p-4 text-center"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${accentColor}40, #380e1e 75%)`,
          }}
        >
          <Disc3 className="mb-2 h-10 w-10 text-[#f4b6c2]/70" />
          <span className="line-clamp-2 text-xs font-medium text-[#f7cad0]">
            {title}
          </span>
          {subtitle && (
            <span className="mt-1 line-clamp-1 text-[11px] text-[#f4b6c2]/80">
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
          className={`absolute bottom-2.5 right-2.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4b6c2] text-zinc-950 shadow-lg transition-all duration-200 sm:bottom-3 sm:right-3 sm:h-11 sm:w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            isCurrent
              ? 'translate-y-0 opacity-100'
              : 'translate-y-0 opacity-90 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100'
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
});

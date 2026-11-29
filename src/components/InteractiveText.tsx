import React, { useRef } from 'react';

interface InteractiveTextProps {
  text: string;
  as?: 'h1' | 'p' | 'span';
  className?: string;
  style?: React.CSSProperties;
  glowRgb?: string;
  hoverColor?: string;
  radius?: number;
  maxLift?: number;
  maxScale?: number;
}

export function InteractiveText({
  text,
  as = 'span',
  className = '',
  style,
  glowRgb = '223, 255, 0',
  hoverColor = '#f3ff99',
  radius = 88,
  maxLift = 7,
  maxScale = 0.16,
}: InteractiveTextProps) {
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const chars = Array.from(text);
  charRefs.current.length = chars.length;

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(pointer: coarse)').matches
    ) {
      return;
    }

    const spans = charRefs.current;
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      if (!span) continue;
      const rect = span.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      const proximity = Math.max(0, 1 - dist / radius);
      const eased = proximity * proximity * (3 - 2 * proximity);

      const liftY = -eased * maxLift;
      const scale = 1 + eased * maxScale;
      const tilt = ((e.clientX - cx) / radius) * eased * -6;

      span.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${scale.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`;
      span.style.textShadow =
        eased > 0.05
          ? `0 0 ${(14 * eased).toFixed(1)}px rgba(${glowRgb}, ${(0.75 * eased).toFixed(2)})`
          : 'none';
      span.style.color = eased > 0.4 ? hoverColor : '';
    }
  };

  const handleMouseLeave = () => {
    const spans = charRefs.current;
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      if (!span) continue;
      span.style.transform = 'translate3d(0, 0, 0) scale(1) rotate(0deg)';
      span.style.textShadow = 'none';
      span.style.color = '';
    }
  };

  const Tag = as;

  return (
    <Tag
      aria-label={text}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={`inline-flex flex-wrap select-none ${className}`}
    >
      {chars.map((char, idx) => (
        <span
          key={`${idx}-${char}`}
          ref={(el) => {
            charRefs.current[idx] = el;
          }}
          aria-hidden="true"
          className="inline-block will-change-transform transition-[transform,text-shadow,color] duration-150 ease-out"
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      ))}
    </Tag>
  );
}

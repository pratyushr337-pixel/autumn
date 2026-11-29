import { useEffect, useRef } from 'react';

const WAVE_TEXTURE = '/assets/aistudio/46c35124fcc36a531bb7e5be82071ab2_6e95cda5.jpg';
const MATRIX_TEXTURE = '/assets/aistudio/52554ba82c9a997006a97f74b4fc0f1b_98a5a87c.jpg';

export function InteractiveBackground({
  trackGlowColor,
}: {
  trackGlowColor: string;
}) {
  const waveLayerRef = useRef<HTMLDivElement | null>(null);
  const matrixLayerRef = useRef<HTMLDivElement | null>(null);
  const highlightLayerRef = useRef<HTMLDivElement | null>(null);
  const glowLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let targetX = 0.5;
    let targetY = 0.4;
    let currentX = 0.5;
    let currentY = 0.4;
    let isHovering = false;
    let rafId = 0;
    let tick = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      targetX = e.clientX / window.innerWidth;
      targetY = e.clientY / window.innerHeight;
      isHovering = true;
    };

    const handlePointerLeave = () => {
      isHovering = false;
      targetX = 0.5;
      targetY = 0.45;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    const animate = () => {
      tick += 0.008;

      if (!isHovering && !prefersReducedMotion) {
        targetX = 0.5 + Math.sin(tick * 0.8) * 0.12;
        targetY = 0.42 + Math.cos(tick * 0.6) * 0.08;
      }

      const ease = prefersReducedMotion ? 0.04 : 0.085;
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;

      const offsetX = currentX - 0.5;
      const offsetY = currentY - 0.5;

      if (waveLayerRef.current) {
        const tx = prefersReducedMotion ? 0 : offsetX * -28;
        const ty = prefersReducedMotion ? 0 : offsetY * -22;
        const rot = prefersReducedMotion ? 0 : offsetX * 1.6;
        waveLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.08) rotate(${rot}deg)`;
      }

      if (matrixLayerRef.current) {
        const tx = prefersReducedMotion ? 0 : offsetX * 34;
        const ty = prefersReducedMotion ? 0 : offsetY * 26;
        const rot = prefersReducedMotion ? 0 : offsetY * -1.4;
        matrixLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.1) rotate(${rot}deg)`;
      }

      const pctX = (currentX * 100).toFixed(2);
      const pctY = (currentY * 100).toFixed(2);

      if (highlightLayerRef.current) {
        const tx = prefersReducedMotion ? 0 : offsetX * -18;
        const ty = prefersReducedMotion ? 0 : offsetY * -14;
        highlightLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.06)`;
        const mask = `radial-gradient(460px circle at ${pctX}% ${pctY}%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0) 75%)`;
        highlightLayerRef.current.style.maskImage = mask;
        highlightLayerRef.current.style.webkitMaskImage = mask;
      }

      if (glowLayerRef.current) {
        const gx = currentX * window.innerWidth - 540;
        const gy = currentY * window.innerHeight - 540;
        glowLayerRef.current.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#3a1120]"
    >
      {/* Layer 1: Dotted Wave Texture with translucent blush-pink tint */}
      <div
        ref={waveLayerRef}
        className="absolute inset-0 will-change-transform"
        style={{
          opacity: 0.2,
          mixBlendMode: 'screen',
          transform: 'scale(1.08)',
        }}
      >
        <img
          src={WAVE_TEXTURE}
          alt=""
          className="h-full w-full object-cover opacity-85 contrast-125"
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: '#f4b6c2',
            mixBlendMode: 'multiply',
          }}
        />
      </div>

      {/* Layer 2: Halftone Dot Matrix Texture with soft blush-pink counter-parallax */}
      <div
        ref={matrixLayerRef}
        className="absolute inset-0 will-change-transform"
        style={{
          opacity: 0.16,
          mixBlendMode: 'screen',
          transform: 'scale(1.1)',
        }}
      >
        <img
          src={MATRIX_TEXTURE}
          alt=""
          className="h-full w-full object-cover opacity-80 contrast-125"
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: '#f7cad0',
            mixBlendMode: 'multiply',
          }}
        />
      </div>

      {/* Layer 3: Cursor-revealed intensified blush pink texture wave */}
      <div
        ref={highlightLayerRef}
        className="absolute inset-0 will-change-transform"
        style={{
          opacity: 0.42,
          mixBlendMode: 'screen',
          transform: 'scale(1.06)',
        }}
      >
        <img
          src={WAVE_TEXTURE}
          alt=""
          className="h-full w-full object-cover contrast-125"
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: '#f4b6c2',
            mixBlendMode: 'multiply',
          }}
        />
      </div>

      {/* Layer 4: Cursor-following translucent blush pink ambient glow */}
      <div
        ref={glowLayerRef}
        className="pointer-events-none absolute left-0 top-0 h-[1080px] w-[1080px] will-change-transform"
        style={{
          background:
            'radial-gradient(circle, rgba(244, 182, 194, 0.22), rgba(247, 202, 208, 0.08) 42%, transparent 72%)',
        }}
      />

      {/* Layer 5: Subtle track-linked ambient wash + legibility vignette */}
      <div
        className="absolute inset-0 transition-all duration-1000"
        style={{
          background: `radial-gradient(circle at 82% 8%, ${trackGlowColor.replace(
            '0.28',
            '0.14'
          )}, transparent 52%), radial-gradient(circle at 50% 50%, transparent 48%, rgba(44, 10, 22, 0.35) 100%)`,
        }}
      />
    </div>
  );
}

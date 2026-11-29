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
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    let targetX = 0.5;
    let targetY = 0.4;
    let currentX = 0.5;
    let currentY = 0.4;
    let lastAppliedX = -1;
    let lastAppliedY = -1;
    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let isHovering = false;
    let lastTouchTime = 0;
    let rafId = 0;
    let tick = 0;
    let isDisposed = false;

    const updateTargetFromPoint = (clientX: number, clientY: number) => {
      if (viewportW === 0 || viewportH === 0) return;
      targetX = Math.max(0, Math.min(1, clientX / viewportW));
      targetY = Math.max(0, Math.min(1, clientY / viewportH));
      lastTouchTime = performance.now();
    };

    const handleResize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        isHovering = true;
        updateTargetFromPoint(e.clientX, e.clientY);
      }
    };

    const handlePointerLeave = () => {
      isHovering = false;
      targetX = 0.5;
      targetY = 0.45;
    };

    const applyLayers = (x: number, y: number, animateMask: boolean) => {
      const offsetX = x - 0.5;
      const offsetY = y - 0.5;

      if (waveLayerRef.current) {
        const tx = prefersReducedMotion || isCoarsePointer ? 0 : offsetX * -28;
        const ty = prefersReducedMotion || isCoarsePointer ? 0 : offsetY * -22;
        const rot = prefersReducedMotion || isCoarsePointer ? 0 : offsetX * 1.6;
        waveLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.08) rotate(${rot}deg)`;
      }

      if (matrixLayerRef.current) {
        const tx = prefersReducedMotion || isCoarsePointer ? 0 : offsetX * 34;
        const ty = prefersReducedMotion || isCoarsePointer ? 0 : offsetY * 26;
        const rot = prefersReducedMotion || isCoarsePointer ? 0 : offsetY * -1.4;
        matrixLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.1) rotate(${rot}deg)`;
      }

      if (highlightLayerRef.current) {
        if (!animateMask) {
          highlightLayerRef.current.style.display = 'none';
        } else {
          const pctX = (x * 100).toFixed(2);
          const pctY = (y * 100).toFixed(2);
          const tx = offsetX * -16;
          const ty = offsetY * -12;
          highlightLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.06)`;
          const mask = `radial-gradient(460px circle at ${pctX}% ${pctY}%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.5) 45%, rgba(0,0,0,0) 76%)`;
          highlightLayerRef.current.style.maskImage = mask;
          highlightLayerRef.current.style.webkitMaskImage = mask;
        }
      }

      if (glowLayerRef.current) {
        const gx = x * viewportW - 540;
        const gy = y * viewportH - 540;
        glowLayerRef.current.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
      }
    };

    if (isCoarsePointer || prefersReducedMotion) {
      applyLayers(0.5, 0.38, false);
      window.addEventListener('resize', handleResize, { passive: true });
      return () => {
        window.removeEventListener('resize', handleResize);
      };
    }

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    const animate = () => {
      if (isDisposed) return;
      if (document.hidden) {
        rafId = 0;
        return;
      }

      tick += 0.009;

      if (!isHovering && performance.now() - lastTouchTime > 2400) {
        targetX = 0.5 + Math.sin(tick * 0.85) * 0.16;
        targetY = 0.42 + Math.cos(tick * 0.65) * 0.11;
      }

      currentX += (targetX - currentX) * 0.095;
      currentY += (targetY - currentY) * 0.095;

      if (
        Math.abs(currentX - lastAppliedX) >= 0.0005 ||
        Math.abs(currentY - lastAppliedY) >= 0.0005
      ) {
        lastAppliedX = currentX;
        lastAppliedY = currentY;
        applyLayers(currentX, currentY, true);
      }

      rafId = requestAnimationFrame(animate);
    };

    const handleVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId && !isDisposed) {
        rafId = requestAnimationFrame(animate);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      isDisposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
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
          opacity: 0.22,
          mixBlendMode: 'screen',
          transform: 'scale(1.08)',
        }}
      >
        <img
          src={WAVE_TEXTURE}
          alt=""
          decoding="async"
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
          opacity: 0.17,
          mixBlendMode: 'screen',
          transform: 'scale(1.1)',
        }}
      >
        <img
          src={MATRIX_TEXTURE}
          alt=""
          decoding="async"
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

      {/* Layer 3: Cursor/Touch-revealed intensified blush pink texture wave */}
      <div
        ref={highlightLayerRef}
        className="absolute inset-0 will-change-transform"
        style={{
          opacity: 0.48,
          mixBlendMode: 'screen',
          transform: 'scale(1.06)',
        }}
      >
        <img
          src={WAVE_TEXTURE}
          alt=""
          decoding="async"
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

      {/* Layer 4: Cursor/Touch-following translucent blush pink ambient glow */}
      <div
        ref={glowLayerRef}
        className="pointer-events-none absolute left-0 top-0 h-[1080px] w-[1080px] will-change-transform"
        style={{
          background:
            'radial-gradient(circle, rgba(244, 182, 194, 0.25), rgba(247, 202, 208, 0.09) 42%, transparent 72%)',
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

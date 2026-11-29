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
  const pulsePoolRef = useRef<(HTMLDivElement | null)[]>([]);
  const pulseIdxRef = useRef(0);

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
    let lastPulseTime = 0;
    let lastDrawTime = 0;
    let rafId = 0;
    let tick = 0;
    let isDisposed = false;

    const triggerTouchBloom = (clientX: number, clientY: number) => {
      if (prefersReducedMotion) return;
      const now = performance.now();
      if (now - lastPulseTime < 90) return;
      lastPulseTime = now;

      const pool = pulsePoolRef.current;
      const el = pool[pulseIdxRef.current % pool.length];
      pulseIdxRef.current += 1;
      if (!el) return;

      const size = isCoarsePointer ? 240 : 280;
      const half = size / 2;
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.left = `${clientX - half}px`;
      el.style.top = `${clientY - half}px`;

      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          {
            transform: 'translate3d(0, 0, 0) scale(0.18)',
            opacity: 0.9,
          },
          {
            transform: 'translate3d(0, 0, 0) scale(0.85)',
            opacity: 0.45,
            offset: 0.45,
          },
          {
            transform: 'translate3d(0, 0, 0) scale(1.45)',
            opacity: 0,
          },
        ],
        {
          duration: 720,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'forwards',
        }
      );
    };

    const updateTargetFromPoint = (
      clientX: number,
      clientY: number,
      spawnBloom: boolean
    ) => {
      if (viewportW === 0 || viewportH === 0) return;
      targetX = Math.max(0, Math.min(1, clientX / viewportW));
      targetY = Math.max(0, Math.min(1, clientY / viewportH));
      lastTouchTime = performance.now();
      if (spawnBloom) {
        triggerTouchBloom(clientX, clientY);
      }
    };

    const handleResize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        isHovering = true;
      }
      updateTargetFromPoint(e.clientX, e.clientY, false);
    };

    const handlePointerDown = (e: PointerEvent) => {
      updateTargetFromPoint(e.clientX, e.clientY, true);
    };

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      updateTargetFromPoint(touch.clientX, touch.clientY, true);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      updateTargetFromPoint(touch.clientX, touch.clientY, true);
    };

    const handlePointerLeave = () => {
      isHovering = false;
      targetX = 0.5;
      targetY = 0.45;
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    const animate = (now: number) => {
      if (isDisposed) return;
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const recentlyTouched = now - lastTouchTime < 2400;

      // On mobile when idle, run at ~30fps to preserve battery while keeping ambient motion alive
      if (isCoarsePointer && !recentlyTouched && now - lastDrawTime < 33) {
        rafId = requestAnimationFrame(animate);
        return;
      }
      lastDrawTime = now;

      tick += prefersReducedMotion ? 0.004 : 0.009;

      if (!isHovering && !recentlyTouched && !prefersReducedMotion) {
        targetX = 0.5 + Math.sin(tick * 0.85) * 0.16;
        targetY = 0.42 + Math.cos(tick * 0.65) * 0.11;
      }

      const ease = prefersReducedMotion
        ? 0.05
        : recentlyTouched && isCoarsePointer
        ? 0.18
        : 0.095;
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;

      if (
        Math.abs(currentX - lastAppliedX) >= 0.0005 ||
        Math.abs(currentY - lastAppliedY) >= 0.0005
      ) {
        lastAppliedX = currentX;
        lastAppliedY = currentY;

        const offsetX = currentX - 0.5;
        const offsetY = currentY - 0.5;

        if (waveLayerRef.current) {
          const tx = prefersReducedMotion ? 0 : offsetX * (isCoarsePointer ? -22 : -28);
          const ty = prefersReducedMotion ? 0 : offsetY * (isCoarsePointer ? -18 : -22);
          const rot = prefersReducedMotion ? 0 : offsetX * 1.6;
          waveLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.08) rotate(${rot}deg)`;
        }

        if (matrixLayerRef.current) {
          const tx = prefersReducedMotion ? 0 : offsetX * (isCoarsePointer ? 26 : 34);
          const ty = prefersReducedMotion ? 0 : offsetY * (isCoarsePointer ? 20 : 26);
          const rot = prefersReducedMotion ? 0 : offsetY * -1.4;
          matrixLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.1) rotate(${rot}deg)`;
        }

        const pctX = (currentX * 100).toFixed(2);
        const pctY = (currentY * 100).toFixed(2);
        const spotSize = isCoarsePointer ? 320 : 460;

        if (highlightLayerRef.current) {
          const tx = prefersReducedMotion ? 0 : offsetX * -16;
          const ty = prefersReducedMotion ? 0 : offsetY * -12;
          highlightLayerRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.06)`;
          const mask = `radial-gradient(${spotSize}px circle at ${pctX}% ${pctY}%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.5) 45%, rgba(0,0,0,0) 76%)`;
          highlightLayerRef.current.style.maskImage = mask;
          highlightLayerRef.current.style.webkitMaskImage = mask;
        }

        if (glowLayerRef.current) {
          const gx = currentX * viewportW - 540;
          const gy = currentY * viewportH - 540;
          glowLayerRef.current.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    const handleVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId && !isDisposed) {
        lastDrawTime = 0;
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
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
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

      {/* Layer 5: GPU-composited touch/tap blush-pink bloom rings */}
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          ref={(el) => {
            pulsePoolRef.current[idx] = el;
          }}
          className="pointer-events-none absolute rounded-full opacity-0 will-change-transform"
          style={{
            background:
              'radial-gradient(circle, rgba(244, 182, 194, 0.34) 0%, rgba(247, 202, 208, 0.18) 38%, rgba(223, 255, 0, 0.08) 62%, transparent 72%)',
            boxShadow: 'inset 0 0 28px rgba(244, 182, 194, 0.45)',
          }}
        />
      ))}

      {/* Layer 6: Subtle track-linked ambient wash + legibility vignette */}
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

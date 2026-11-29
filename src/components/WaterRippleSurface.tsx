import { useEffect, useRef } from 'react';

interface WaterRippleSurfaceProps {
  accentColor?: string;
  ambient?: boolean;
  subtle?: boolean;
  className?: string;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [244, 182, 194];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function WaterRippleSurface({
  accentColor = '#f4b6c2',
  ambient = false,
  subtle = false,
  className = '',
}: WaterRippleSurfaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    if (prefersReducedMotion) return;

    let simW = isCoarsePointer ? 56 : 110;
    let simH = isCoarsePointer ? 40 : 80;
    let xAspectCorrection = 1;
    let buf1 = new Float32Array(simW * simH);
    let buf2 = new Float32Array(simW * simH);
    let imgData = ctx.createImageData(simW, simH);

    const damping = isCoarsePointer ? 0.946 : 0.968;
    const stopThreshold = isCoarsePointer ? 0.42 : 0.22;
    const frameIntervalMs = isCoarsePointer ? 32 : 0;
    const [rBase, gBase, bBase] = parseHexRgb(accentColor);

    let rafId = 0;
    let lastNormX = -1;
    let lastNormY = -1;
    let lastMoveTime = 0;
    let lastDropTime = 0;
    let lastFrameTime = 0;
    let hasEnergy = false;
    let isIntersecting = true;
    let cachedRect: DOMRect = parent.getBoundingClientRect();

    const refreshRect = () => {
      cachedRect = parent.getBoundingClientRect();
      return cachedRect;
    };

    const configureBuffers = (rect: DOMRect) => {
      cachedRect = rect;
      const aspect = rect.height > 0 ? rect.width / rect.height : 1;
      const targetMax = isCoarsePointer
        ? rect.width > 420
          ? 72
          : 48
        : rect.width > 420
        ? 180
        : 112;

      if (aspect >= 1) {
        if (rect.height < 80) {
          simH = Math.max(20, Math.round(rect.height * (isCoarsePointer ? 0.4 : 0.72)));
          const idealW = Math.round(simH * aspect);
          const maxW = isCoarsePointer ? 110 : 280;
          simW = Math.max(44, Math.min(maxW, idealW));
          xAspectCorrection = idealW > maxW ? idealW / maxW : 1;
        } else {
          simW = Math.max(
            44,
            Math.min(targetMax, Math.round(rect.width * (isCoarsePointer ? 0.16 : 0.3)))
          );
          simH = Math.max(30, Math.round(simW / aspect));
          xAspectCorrection = 1;
        }
      } else {
        simH = Math.max(
          44,
          Math.min(targetMax, Math.round(rect.height * (isCoarsePointer ? 0.16 : 0.3)))
        );
        simW = Math.max(30, Math.round(simH * aspect));
        xAspectCorrection = 1;
      }

      // Size canvas directly to simulation grid so GPU handles upscaling smoothly at zero CPU cost
      canvas.width = simW;
      canvas.height = simH;
      buf1 = new Float32Array(simW * simH);
      buf2 = new Float32Array(simW * simH);
      imgData = ctx.createImageData(simW, simH);
      hasEnergy = false;
    };

    configureBuffers(cachedRect);

    const observer = new ResizeObserver(() => {
      const rect = refreshRect();
      if (rect.width > 0 && rect.height > 0) {
        configureBuffers(rect);
      }
    });
    observer.observe(parent);

    const dropRipple = (
      normX: number,
      normY: number,
      radius: number,
      strength: number
    ) => {
      if (!isIntersecting || document.hidden) return;
      const cx = Math.floor(normX * simW);
      const cy = Math.floor(normY * simH);
      const rx = Math.max(2, Math.ceil(radius / xAspectCorrection));
      const rSq = radius * radius;

      for (
        let y = Math.max(1, cy - radius);
        y < Math.min(simH - 1, cy + radius);
        y++
      ) {
        for (
          let x = Math.max(1, cx - rx);
          x < Math.min(simW - 1, cx + rx);
          x++
        ) {
          const dx = (x - cx) * xAspectCorrection;
          const dy = y - cy;
          const distSq = dx * dx + dy * dy;
          if (distSq <= rSq) {
            const falloff = 1 - Math.sqrt(distSq) / radius;
            buf1[y * simW + x] += strength * falloff * falloff;
          }
        }
      }
      hasEnergy = true;
      startLoop();
    };

    const step = (now: number) => {
      if (!isIntersecting || document.hidden) {
        rafId = 0;
        return;
      }

      if (frameIntervalMs > 0 && now - lastFrameTime < frameIntervalMs) {
        rafId = requestAnimationFrame(step);
        return;
      }
      lastFrameTime = now;

      const pixels = imgData.data;
      let maxAbs = 0;
      const gain = subtle ? 1.25 : 1.55;
      const maxAlpha = subtle ? 145 : 185;

      for (let y = 1; y < simH - 1; y++) {
        const row = y * simW;
        for (let x = 1; x < simW - 1; x++) {
          const i = row + x;
          const val =
            ((buf1[i - 1] +
              buf1[i + 1] +
              buf1[i - simW] +
              buf1[i + simW]) *
              0.5 -
              buf2[i]) *
            damping;
          buf2[i] = val;

          const absVal = val < 0 ? -val : val;
          if (absVal > maxAbs) maxAbs = absVal;

          const slopeX = buf1[i - 1] - buf1[i + 1];
          const slopeY = buf1[i - simW] - buf1[i + simW];
          const highlight = Math.max(0, slopeX * 0.7 + slopeY * 0.85);
          const crest = Math.min(255, (highlight * gain) | 0);

          const pIdx = i * 4;
          if (crest > 2) {
            pixels[pIdx] = Math.min(255, rBase + ((crest * 0.25) | 0));
            pixels[pIdx + 1] = Math.min(255, gBase + ((crest * 0.32) | 0));
            pixels[pIdx + 2] = Math.min(255, bBase + ((crest * 0.28) | 0));
            pixels[pIdx + 3] = Math.min(maxAlpha, crest);
          } else {
            pixels[pIdx] = 0;
            pixels[pIdx + 1] = 0;
            pixels[pIdx + 2] = 0;
            pixels[pIdx + 3] = 0;
          }
        }
      }

      const tmp = buf1;
      buf1 = buf2;
      buf2 = tmp;

      ctx.putImageData(imgData, 0, 0);

      if (maxAbs > stopThreshold) {
        rafId = requestAnimationFrame(step);
      } else {
        hasEnergy = false;
        rafId = 0;
        ctx.clearRect(0, 0, simW, simH);
      }
    };

    const startLoop = () => {
      if (!rafId && hasEnergy && isIntersecting && !document.hidden) {
        rafId = requestAnimationFrame(step);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isIntersecting = entries[0]?.isIntersecting ?? true;
        if (isIntersecting) {
          refreshRect();
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0 }
    );
    intersectionObserver.observe(parent);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handlePointerEnter = (e: PointerEvent) => {
      if (isCoarsePointer || e.pointerType !== 'mouse') return;
      const rect = refreshRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
      dropRipple(nx, ny, 5, subtle ? 175 : 220);
      lastNormX = nx;
      lastNormY = ny;
      lastMoveTime = performance.now();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (isCoarsePointer && now - lastDropTime < 70) return;

      const rect = isCoarsePointer ? refreshRect() : cachedRect;
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;

      const dist =
        lastNormX < 0 ? 0.05 : Math.hypot(nx - lastNormX, ny - lastNormY);

      if (dist > (isCoarsePointer ? 0.035 : 0.015)) {
        const base = subtle ? 105 : 130;
        const cap = subtle ? 210 : 255;
        dropRipple(
          nx,
          ny,
          isCoarsePointer ? 3 : 4,
          Math.min(cap, base + dist * 700)
        );
        lastNormX = nx;
        lastNormY = ny;
        lastMoveTime = now;
        lastDropTime = now;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    parent.addEventListener('pointerenter', handlePointerEnter, { passive: true });
    parent.addEventListener('pointermove', handlePointerMove, { passive: true });

    let ambientTimer: number | undefined;
    if (ambient && !isCoarsePointer) {
      dropRipple(0.24, 0.5, 6, 220);
      ambientTimer = window.setInterval(() => {
        if (!isIntersecting || document.hidden) return;
        if (performance.now() - lastMoveTime > 2000) {
          dropRipple(
            0.14 + Math.random() * 0.72,
            0.18 + Math.random() * 0.64,
            4,
            165
          );
        }
      }, 2600);
    }

    return () => {
      stopLoop();
      if (ambientTimer) clearInterval(ambientTimer);
      observer.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      parent.removeEventListener('pointerenter', handlePointerEnter);
      parent.removeEventListener('pointermove', handlePointerMove);
    };
  }, [accentColor, ambient, subtle]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[5] h-full w-full opacity-90 md:opacity-95 md:mix-blend-screen ${className}`}
    />
  );
}

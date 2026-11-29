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

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    if (prefersReducedMotion) return;

    const offscreen = document.createElement('canvas');
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;

    let simW = 120;
    let simH = 90;
    let xAspectCorrection = 1;
    let buf1 = new Float32Array(simW * simH);
    let buf2 = new Float32Array(simW * simH);
    let imgData = offCtx.createImageData(simW, simH);

    const damping = 0.968;
    const [rBase, gBase, bBase] = parseHexRgb(accentColor);

    let rafId = 0;
    let lastNormX = -1;
    let lastNormY = -1;
    let lastMoveTime = 0;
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
      const targetMax = isCoarsePointer ? 96 : rect.width > 420 ? 220 : 130;

      if (aspect >= 1) {
        if (rect.height < 80) {
          simH = Math.max(30, Math.round(rect.height * (isCoarsePointer ? 0.55 : 0.85)));
          const idealW = Math.round(simH * aspect);
          const maxW = isCoarsePointer ? 180 : 340;
          simW = Math.max(64, Math.min(maxW, idealW));
          xAspectCorrection = idealW > maxW ? idealW / maxW : 1;
        } else {
          simW = Math.max(64, Math.min(targetMax, Math.round(rect.width * (isCoarsePointer ? 0.24 : 0.34))));
          simH = Math.max(44, Math.round(simW / aspect));
          xAspectCorrection = 1;
        }
      } else {
        simH = Math.max(64, Math.min(targetMax, Math.round(rect.height * (isCoarsePointer ? 0.24 : 0.34))));
        simW = Math.max(44, Math.round(simH * aspect));
        xAspectCorrection = 1;
      }

      offscreen.width = simW;
      offscreen.height = simH;
      buf1 = new Float32Array(simW * simH);
      buf2 = new Float32Array(simW * simH);
      imgData = offCtx.createImageData(simW, simH);

      const dpr = isCoarsePointer ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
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

    const step = () => {
      if (!isIntersecting || document.hidden) {
        rafId = 0;
        return;
      }

      const pixels = imgData.data;
      let maxAbs = 0;
      const gain = subtle ? 1.25 : 1.6;
      const maxAlpha = subtle ? 155 : 195;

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
          const crest = Math.min(255, Math.floor(highlight * gain));

          const pIdx = i * 4;
          if (crest > 1) {
            pixels[pIdx] = Math.min(255, rBase + Math.floor(crest * 0.25));
            pixels[pIdx + 1] = Math.min(255, gBase + Math.floor(crest * 0.32));
            pixels[pIdx + 2] = Math.min(255, bBase + Math.floor(crest * 0.28));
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

      offCtx.putImageData(imgData, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);

      if (maxAbs > 0.22) {
        rafId = requestAnimationFrame(step);
      } else {
        hasEnergy = false;
        rafId = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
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

    const handleScroll = () => {
      if (isIntersecting) refreshRect();
    };

    const handlePointerEnter = (e: PointerEvent) => {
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
      const rect = cachedRect;
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;

      const dist =
        lastNormX < 0 ? 0.05 : Math.hypot(nx - lastNormX, ny - lastNormY);

      if (dist > 0.015) {
        const base = subtle ? 105 : 130;
        const cap = subtle ? 210 : 260;
        dropRipple(nx, ny, 4, Math.min(cap, base + dist * 750));
        lastNormX = nx;
        lastNormY = ny;
        lastMoveTime = performance.now();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = refreshRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      dropRipple(nx, ny, 6, subtle ? 240 : 320);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    parent.addEventListener('pointerenter', handlePointerEnter, { passive: true });
    parent.addEventListener('pointermove', handlePointerMove, { passive: true });
    parent.addEventListener('pointerdown', handlePointerDown, { passive: true });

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
      window.removeEventListener('scroll', handleScroll, { capture: true });
      parent.removeEventListener('pointerenter', handlePointerEnter);
      parent.removeEventListener('pointermove', handlePointerMove);
      parent.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [accentColor, ambient, subtle]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[5] h-full w-full opacity-95 mix-blend-screen ${className}`}
    />
  );
}

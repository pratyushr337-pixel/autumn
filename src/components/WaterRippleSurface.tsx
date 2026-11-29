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

    const configureBuffers = (rect: DOMRect) => {
      const aspect = rect.height > 0 ? rect.width / rect.height : 1;
      const targetMax = rect.width > 420 ? 220 : 130;

      if (aspect >= 1) {
        if (rect.height < 80) {
          simH = Math.max(36, Math.round(rect.height * 0.85));
          const idealW = Math.round(simH * aspect);
          simW = Math.max(80, Math.min(340, idealW));
          xAspectCorrection = idealW > 340 ? idealW / 340 : 1;
        } else {
          simW = Math.max(78, Math.min(targetMax, Math.round(rect.width * 0.34)));
          simH = Math.max(54, Math.round(simW / aspect));
          xAspectCorrection = 1;
        }
      } else {
        simH = Math.max(78, Math.min(targetMax, Math.round(rect.height * 0.34)));
        simW = Math.max(54, Math.round(simH * aspect));
        xAspectCorrection = 1;
      }

      offscreen.width = simW;
      offscreen.height = simH;
      buf1 = new Float32Array(simW * simH);
      buf2 = new Float32Array(simW * simH);
      imgData = offCtx.createImageData(simW, simH);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    configureBuffers(parent.getBoundingClientRect());

    const observer = new ResizeObserver(() => {
      const rect = parent.getBoundingClientRect();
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
      if (!rafId && hasEnergy) {
        rafId = requestAnimationFrame(step);
      }
    };

    const handlePointerEnter = (e: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
      dropRipple(nx, ny, 5, subtle ? 175 : 220);
      lastNormX = nx;
      lastNormY = ny;
      lastMoveTime = performance.now();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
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
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      dropRipple(nx, ny, 6, subtle ? 240 : 320);
    };

    parent.addEventListener('pointerenter', handlePointerEnter, { passive: true });
    parent.addEventListener('pointermove', handlePointerMove, { passive: true });
    parent.addEventListener('pointerdown', handlePointerDown, { passive: true });

    let ambientTimer: number | undefined;
    if (ambient) {
      dropRipple(0.24, 0.5, 6, 220);
      ambientTimer = window.setInterval(() => {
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
      if (rafId) cancelAnimationFrame(rafId);
      if (ambientTimer) clearInterval(ambientTimer);
      observer.disconnect();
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

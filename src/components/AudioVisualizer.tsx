import { useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import type { VisualizerStyle } from '../context/LibraryContext';

interface AudioVisualizerProps {
  styleMode: VisualizerStyle;
  accentColor: string;
  className?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(244, 182, 194, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
}

export function AudioVisualizer({
  styleMode,
  accentColor,
  className = '',
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { analyser, isPlaying } = usePlayer();
  const smoothedRef = useRef<Float32Array>(new Float32Array(64));
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    let barGradient: CanvasGradient | null = null;

    const rebuildBarGradient = () => {
      if (height <= 0) return;
      const centerY = Math.max(1, height * 0.84);
      const topY = Math.max(0, centerY - height * 0.7);
      const g = ctx.createLinearGradient(0, topY, 0, centerY);
      g.addColorStop(0, hexToRgba(accentColor, 1));
      g.addColorStop(0.55, hexToRgba(accentColor, 0.82));
      g.addColorStop(1, hexToRgba(accentColor, 0.36));
      barGradient = g;
    };

    // Pre-render radial particle glow sprite onto a small offscreen canvas
    const particleSprite = document.createElement('canvas');
    particleSprite.width = 64;
    particleSprite.height = 64;
    const spriteCtx = particleSprite.getContext('2d');
    if (spriteCtx) {
      const glow = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, hexToRgba(accentColor, 0.9));
      glow.addColorStop(0.45, hexToRgba(accentColor, 0.35));
      glow.addColorStop(1, hexToRgba(accentColor, 0));
      spriteCtx.fillStyle = glow;
      spriteCtx.fillRect(0, 0, 64, 64);
    }

    const isMobileViewport = window.innerWidth < 640;

    const resize = () => {
      const maxDpr = isMobileViewport ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildBarGradient();
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (particlesRef.current.length === 0) {
      const particleCount = isMobileViewport ? 32 : 56;
      particlesRef.current = Array.from({ length: particleCount }, (_, i) => ({
        x: ((i * 73) % 100) / 100,
        y: ((i * 41) % 100) / 100,
        vx: Math.sin(i * 1.7) * 0.0008,
        vy: Math.cos(i * 2.3) * 0.0008,
        radius: 1.5 + (i % 4) * 0.9,
        phase: i * 0.4,
      }));
    }

    const binCount = analyser ? analyser.frequencyBinCount : 256;
    const fftCount = analyser ? analyser.fftSize : 512;
    const freqData = new Uint8Array(binCount);
    const timeData = new Uint8Array(fftCount);
    const bandBgColor = hexToRgba(accentColor, 0.22);
    const capColor = hexToRgba('#ffffff', 0.92);
    const gridColor = 'rgba(255, 255, 255, 0.06)';
    const radialStrokeColor = hexToRgba(accentColor, 0.92);

    let rafId = 0;
    let tick = 0;
    let lastDrawTime = 0;
    let isDisposed = false;

    const renderFrame = (now: number) => {
      if (isDisposed) return;

      if (document.hidden) {
        rafId = 0;
        return;
      }

      // Auto-sync dimensions if mounted inside an animating container
      if (
        canvas.clientWidth > 0 &&
        canvas.clientHeight > 0 &&
        (canvas.clientWidth !== width || canvas.clientHeight !== height)
      ) {
        resize();
      }

      if (width === 0 || height === 0) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Throttle paused/idle rendering to ~15fps to save CPU/battery
      const minInterval = isPlaying && !prefersReducedMotion ? 0 : 66;
      if (minInterval > 0 && now - lastDrawTime < minInterval) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastDrawTime = now;

      tick += prefersReducedMotion ? 0.004 : 0.025;
      ctx.clearRect(0, 0, width, height);

      let hasSignal = false;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
        for (let i = 0; i < Math.min(48, freqData.length); i++) {
          if (freqData[i] > 2) {
            hasSignal = true;
            break;
          }
        }
      }

      if (!hasSignal) {
        const base = isPlaying ? 38 : 16;
        const swing = isPlaying ? 32 : 10;
        for (let i = 0; i < freqData.length; i++) {
          const shape = Math.exp(-i * 0.025);
          freqData[i] = Math.max(
            4,
            Math.floor(
              (base + swing * (0.5 + 0.5 * Math.sin(tick * 2.1 + i * 0.28))) *
                (0.45 + 0.55 * shape)
            )
          );
        }
        const waveAmp = isPlaying ? 26 : 6;
        for (let i = 0; i < timeData.length; i++) {
          timeData[i] =
            128 +
            Math.floor(
              waveAmp *
                Math.sin(tick * 2.6 + i * 0.075) *
                Math.cos(tick * 1.1 + i * 0.02)
            );
        }
      }

      // Logarithmic musical band mapping focused on active musical spectrum (bins 1..90)
      const bands = smoothedRef.current;
      const maxMusicalBin = Math.min(freqData.length - 1, Math.max(48, Math.floor(freqData.length * 0.36)));
      let bassSum = 0;
      for (let i = 0; i < bands.length; i++) {
        const norm = i / (bands.length - 1);
        const logRatio = Math.pow(norm, 1.45);
        const startBin = Math.max(0, Math.floor(logRatio * maxMusicalBin));
        const nextNorm = Math.min(1, (i + 1) / (bands.length - 1));
        const endBin = Math.max(
          startBin + 1,
          Math.min(freqData.length, Math.ceil(Math.pow(nextNorm, 1.45) * maxMusicalBin))
        );

        let peak = 0;
        for (let b = startBin; b < endBin; b++) {
          if (freqData[b] > peak) peak = freqData[b];
        }

        const perceptualTilt = 0.92 + norm * 0.55;
        const raw = Math.min(1, (peak / 255) * perceptualTilt);
        const target = Math.min(1, Math.pow(raw, 0.72));
        bands[i] += (target - bands[i]) * (prefersReducedMotion ? 0.1 : 0.28);
        if (i < 8) bassSum += bands[i];
      }
      const bassEnergy = bassSum / 8;

      if (styleMode === 'bars') {
        const barCount = Math.min(48, Math.max(24, Math.floor(width / 9)));
        const gap = Math.max(2.5, Math.min(5, width * 0.007));
        const totalGap = gap * (barCount - 1);
        const barWidth = Math.max(2.5, (width - totalGap) / barCount);
        const centerY = height * 0.84;
        const maxBarH = height * 0.7;

        // Subtle studio reference grid & baseline
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        for (let g = 1; g <= 3; g++) {
          const gy = centerY - (maxBarH * g) / 3;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(0, centerY + 1);
        ctx.lineTo(width, centerY + 1);
        ctx.stroke();

        for (let i = 0; i < barCount; i++) {
          const bandIdx = Math.min(
            bands.length - 1,
            Math.floor((i / barCount) * bands.length)
          );
          const val = bands[bandIdx] ?? 0;
          const barHeight = Math.max(5, val * maxBarH);
          const x = i * (barWidth + gap);
          const y = centerY - barHeight;
          const radius = Math.min(3.5, barWidth / 2);

          ctx.fillStyle = barGradient ?? radialStrokeColor;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, radius);
          ctx.fill();

          // Crisp peak cap on top of each bar for instant legibility at any height
          ctx.fillStyle = capColor;
          ctx.globalAlpha = 0.45 + val * 0.55;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, Math.min(2.5, barHeight), radius);
          ctx.fill();

          // Subtle mirror reflection below baseline
          ctx.globalAlpha = 0.25 + val * 0.55;
          ctx.fillStyle = bandBgColor;
          ctx.beginPath();
          ctx.roundRect(
            x,
            centerY + 4,
            barWidth,
            Math.max(2, barHeight * 0.2),
            Math.min(2.5, barWidth / 2)
          );
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else if (styleMode === 'radial') {
        const cx = width / 2;
        const cy = height / 2;
        const baseRadius = Math.min(width, height) * 0.24;

        // Soft pulsing halo
        const halo = ctx.createRadialGradient(
          cx,
          cy,
          baseRadius * 0.6,
          cx,
          cy,
          baseRadius * (1.8 + bassEnergy * 0.6)
        );
        halo.addColorStop(0, hexToRgba(accentColor, 0.3 * (0.4 + bassEnergy)));
        halo.addColorStop(1, hexToRgba(accentColor, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * 2.2, 0, Math.PI * 2);
        ctx.fill();

        const points = 64;
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = radialStrokeColor;
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2 - Math.PI / 2;
          const bandVal = bands[i % bands.length];
          const r =
            baseRadius + bandVal * Math.min(width, height) * 0.22;
          const px = cx + Math.cos(angle) * r;
          const py = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        // Inner harmonic spoke ring
        for (let i = 0; i < 48; i++) {
          const angle = (i / 48) * Math.PI * 2 - Math.PI / 2;
          const val = bands[i];
          const r1 = baseRadius * 0.88;
          const r2 = r1 + val * Math.min(width, height) * 0.17;
          ctx.strokeStyle = hexToRgba('#ffffff', 0.22 + val * 0.6);
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
          ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
          ctx.stroke();
        }
      } else if (styleMode === 'wave') {
        const midY = height / 2;

        // Subtle center axis and quarter lines for the waveform graph
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(width, midY);
        ctx.moveTo(0, height * 0.25);
        ctx.lineTo(width, height * 0.25);
        ctx.moveTo(0, height * 0.75);
        ctx.lineTo(width, height * 0.75);
        ctx.stroke();

        const layers = [
          { alpha: 0.95, ampScale: 1.0, width: 2.5, offset: 0, fill: true },
          { alpha: 0.48, ampScale: 0.68, width: 1.5, offset: 12, fill: false },
          { alpha: 0.24, ampScale: 0.42, width: 1.1, offset: -12, fill: false },
        ];

        for (const layer of layers) {
          ctx.beginPath();
          ctx.lineWidth = layer.width;
          ctx.strokeStyle =
            layer.alpha > 0.8
              ? hexToRgba(accentColor, layer.alpha)
              : hexToRgba('#ffffff', layer.alpha);

          const sliceWidth = width / (timeData.length - 1);
          for (let i = 0; i < timeData.length; i++) {
            const rawV = ((timeData[i] - 128) / 128) * 2.35;
            const v = Math.tanh(rawV);
            const envelope = Math.sin((i / (timeData.length - 1)) * Math.PI);
            const y =
              midY +
              v * (height * 0.4) * layer.ampScale * envelope +
              Math.sin(tick * 2 + i * 0.04) * layer.offset * (0.4 + bassEnergy);
            const x = i * sliceWidth;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          if (layer.fill) {
            ctx.lineTo(width, midY);
            ctx.lineTo(0, midY);
            ctx.closePath();
            ctx.fillStyle = hexToRgba(accentColor, 0.14);
            ctx.fill();
          }
        }
      } else {
        // Particle Field (uses pre-rendered offscreen sprite)
        const particles = particlesRef.current;
        const speedBoost = 1 + bassEnergy * 3.2;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const band = bands[i % bands.length];
          if (!prefersReducedMotion) {
            p.x += p.vx * speedBoost;
            p.y += p.vy * speedBoost;
            if (p.x < 0) p.x = 1;
            if (p.x > 1) p.x = 0;
            if (p.y < 0) p.y = 1;
            if (p.y > 1) p.y = 0;
          }

          const px = p.x * width;
          const py = p.y * height;
          const r = p.radius * (1 + band * 2.8);
          const glowRadius = r * 3.5;

          ctx.globalAlpha = 0.6 + band * 0.4;
          ctx.drawImage(
            particleSprite,
            px - glowRadius,
            py - glowRadius,
            glowRadius * 2,
            glowRadius * 2
          );

          ctx.globalAlpha = 0.45 + band * 0.55;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.2, r * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId && !isDisposed) {
        lastDrawTime = 0;
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      isDisposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      observer.disconnect();
    };
  }, [analyser, isPlaying, styleMode, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full ${className}`}
      aria-label="Audio frequency visualizer"
    />
  );
}

const MINI_BIN_INDICES = [2, 5, 10, 18];

export function MiniSpectrum({
  accentColor,
  active,
}: {
  accentColor: string;
  active: boolean;
}) {
  const { analyser, isPlaying } = usePlayer();
  const barsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!active || !isPlaying) return;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    let rafId = 0;
    let tick = 0;

    const update = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      tick += 0.14;
      let maxSample = 0;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        for (let i = 0; i < MINI_BIN_INDICES.length; i++) {
          const val = freqData[MINI_BIN_INDICES[i]] ?? 0;
          if (val > maxSample) maxSample = val;
        }
      }

      const container = barsRef.current;
      if (container) {
        const children = container.children;
        for (let i = 0; i < children.length; i++) {
          const el = children[i] as HTMLElement;
          let scale: number;
          if (freqData && maxSample > 4) {
            const raw = (freqData[MINI_BIN_INDICES[i]] ?? 0) / 255;
            scale = Math.max(0.24, Math.min(1, Math.pow(raw * 1.25, 0.72)));
          } else {
            scale = 0.32 + 0.62 * (0.5 + 0.5 * Math.sin(tick + i * 1.35));
          }
          el.style.transform = `scaleY(${scale.toFixed(3)})`;
        }
      }
      rafId = requestAnimationFrame(update);
    };

    const handleVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(update);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(update);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [active, isPlaying, analyser]);

  return (
    <div
      ref={barsRef}
      className="flex h-4 items-end gap-[2.5px]"
      aria-hidden="true"
    >
      {[0.4, 0.85, 0.55, 0.95].map((restScale, idx) => (
        <span
          key={idx}
          className="h-full w-[3px] origin-bottom rounded-full transition-transform duration-100"
          style={{
            backgroundColor: accentColor,
            transform: `scaleY(${active && isPlaying ? restScale : 0.25})`,
          }}
        />
      ))}
    </div>
  );
}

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

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (particlesRef.current.length === 0) {
      particlesRef.current = Array.from({ length: 56 }, (_, i) => ({
        x: ((i * 73) % 100) / 100,
        y: ((i * 41) % 100) / 100,
        vx: (Math.sin(i * 1.7) * 0.0008),
        vy: (Math.cos(i * 2.3) * 0.0008),
        radius: 1.5 + (i % 4) * 0.9,
        phase: i * 0.4,
      }));
    }

    const freqData = new Uint8Array(analyser ? analyser.frequencyBinCount : 128);
    const timeData = new Uint8Array(analyser ? analyser.fftSize : 256);

    let rafId = 0;
    let tick = 0;

    const renderFrame = () => {
      tick += prefersReducedMotion ? 0.004 : 0.02;
      ctx.clearRect(0, 0, width, height);

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
      } else {
        for (let i = 0; i < freqData.length; i++) {
          freqData[i] = Math.floor(
            10 + 8 * Math.sin(tick * 1.5 + i * 0.25)
          );
        }
        for (let i = 0; i < timeData.length; i++) {
          timeData[i] =
            128 + Math.floor(4 * Math.sin(tick * 2 + i * 0.1));
        }
      }

      // Compute smooth bands + bass energy
      const bands = smoothedRef.current;
      let bassSum = 0;
      for (let i = 0; i < bands.length; i++) {
        const binIndex = Math.min(
          freqData.length - 1,
          Math.floor((i / bands.length) * (freqData.length * 0.72))
        );
        const target = freqData[binIndex] / 255;
        bands[i] += (target - bands[i]) * (prefersReducedMotion ? 0.08 : 0.24);
        if (i < 8) bassSum += bands[i];
      }
      const bassEnergy = bassSum / 8;

      if (styleMode === 'bars') {
        const barCount = 48;
        const gap = Math.max(3, width * 0.006);
        const totalGap = gap * (barCount - 1);
        const barWidth = Math.max(2, (width - totalGap) / barCount);
        const centerY = height * 0.84;

        for (let i = 0; i < barCount; i++) {
          const val = bands[i] ?? 0;
          const barHeight = Math.max(4, val * (height * 0.68));
          const x = i * (barWidth + gap);
          const y = centerY - barHeight;

          const grad = ctx.createLinearGradient(0, y, 0, centerY);
          grad.addColorStop(0, hexToRgba(accentColor, 0.95));
          grad.addColorStop(0.65, hexToRgba(accentColor, 0.45));
          grad.addColorStop(1, hexToRgba(accentColor, 0.08));

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, Math.min(4, barWidth / 2));
          ctx.fill();

          // Subtle mirror reflection below baseline
          ctx.fillStyle = hexToRgba(accentColor, 0.14 * val);
          ctx.beginPath();
          ctx.roundRect(
            x,
            centerY + 4,
            barWidth,
            barHeight * 0.22,
            Math.min(3, barWidth / 2)
          );
          ctx.fill();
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
        halo.addColorStop(0, hexToRgba(accentColor, 0.26 * (0.4 + bassEnergy)));
        halo.addColorStop(1, hexToRgba(accentColor, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * 2.2, 0, Math.PI * 2);
        ctx.fill();

        const points = 64;
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = hexToRgba(accentColor, 0.9);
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
          const r2 = r1 + val * Math.min(width, height) * 0.16;
          ctx.strokeStyle = hexToRgba('#ffffff', 0.18 + val * 0.55);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
          ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
          ctx.stroke();
        }
      } else if (styleMode === 'wave') {
        const layers = [
          { alpha: 0.92, ampScale: 1.0, width: 2.4, offset: 0 },
          { alpha: 0.45, ampScale: 0.65, width: 1.5, offset: 14 },
          { alpha: 0.22, ampScale: 0.4, width: 1.1, offset: -14 },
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
            const v = (timeData[i] - 128) / 128;
            const envelope = Math.sin((i / (timeData.length - 1)) * Math.PI);
            const y =
              height / 2 +
              v * (height * 0.38) * layer.ampScale * envelope +
              Math.sin(tick * 2 + i * 0.04) * layer.offset * (0.4 + bassEnergy);
            const x = i * sliceWidth;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        // Particle Field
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

          const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 3.5);
          glow.addColorStop(0, hexToRgba(accentColor, 0.65 + band * 0.35));
          glow.addColorStop(1, hexToRgba(accentColor, 0));
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, r * 3.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = hexToRgba('#ffffff', 0.45 + band * 0.55);
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.2, r * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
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
    if (!active || !isPlaying || !analyser) return;
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    let rafId = 0;

    const update = () => {
      analyser.getByteFrequencyData(freqData);
      const container = barsRef.current;
      if (container) {
        const children = container.children;
        for (let i = 0; i < children.length; i++) {
          const el = children[i] as HTMLElement;
          const val = freqData[2 + i * 5] / 255;
          const scale = Math.max(0.2, Math.min(1, val * 1.15));
          el.style.transform = `scaleY(${scale})`;
        }
      }
      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [active, isPlaying, analyser]);

  return (
    <div
      ref={barsRef}
      className="flex h-3.5 items-end gap-[2px]"
      aria-hidden="true"
    >
      {[0.4, 0.85, 0.55, 0.95].map((restScale, idx) => (
        <span
          key={idx}
          className="h-full w-[2.5px] origin-bottom rounded-full transition-transform duration-100"
          style={{
            backgroundColor: accentColor,
            transform: `scaleY(${active && isPlaying ? restScale : 0.25})`,
          }}
        />
      ))}
    </div>
  );
}

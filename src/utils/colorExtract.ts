export interface ExtractedPalette {
  accentColor: string;
  glowColor: string;
  secondaryGlow: string;
}

const paletteCache = new Map<string, ExtractedPalette>();

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getSaturation(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  if (max === min) return 0;
  const l = (max + min) / 2;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

/**
 * Samples a downscaled 16x16 grid of the track cover art to find vibrant
 * primary & secondary accent colors. Falls back smoothly if CORS prevents readback.
 */
export function extractArtworkPalette(
  imageUrl: string,
  fallbackAccent: string,
  fallbackGlow: string
): Promise<ExtractedPalette> {
  const fallback: ExtractedPalette = {
    accentColor: fallbackAccent,
    glowColor: fallbackGlow,
    secondaryGlow: fallbackGlow,
  };

  if (!imageUrl || typeof window === 'undefined') {
    return Promise.resolve(fallback);
  }

  const cached = paletteCache.get(imageUrl);
  if (cached) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    let settled = false;
    const finish = (result: ExtractedPalette) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(fallback), 2500);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(fallback);
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let bestR = 244;
        let bestG = 182;
        let bestB = 194;
        let bestScore = -1;

        let secR = bestR;
        let secG = bestG;
        let secB = bestB;
        let secScore = -1;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (lum < 0.12 || lum > 0.9) continue;

          const sat = getSaturation(r, g, b);
          const score = sat * 2.2 + (1 - Math.abs(lum - 0.56));

          if (score > bestScore) {
            secR = bestR;
            secG = bestG;
            secB = bestB;
            secScore = bestScore;

            bestR = r;
            bestG = g;
            bestB = b;
            bestScore = score;
          } else if (
            score > secScore &&
            Math.abs(r - bestR) + Math.abs(g - bestG) + Math.abs(b - bestB) > 95
          ) {
            secR = r;
            secG = g;
            secB = b;
            secScore = score;
          }
        }

        if (bestScore < 0) {
          finish(fallback);
          return;
        }

        // Lift dark accents slightly so UI highlights stay crisp on dark glass
        const lift = (v: number, partnerMax: number) =>
          partnerMax < 150 ? Math.min(255, Math.round(v * 1.25 + 24)) : v;
        const peak = Math.max(bestR, bestG, bestB);
        const ar = lift(bestR, peak);
        const ag = lift(bestG, peak);
        const ab = lift(bestB, peak);

        const result: ExtractedPalette = {
          accentColor: rgbToHex(ar, ag, ab),
          glowColor: `rgba(${ar}, ${ag}, ${ab}, 0.42)`,
          secondaryGlow:
            secScore > 0
              ? `rgba(${secR}, ${secG}, ${secB}, 0.34)`
              : `rgba(${ar}, ${ag}, ${ab}, 0.24)`,
        };

        if (paletteCache.size >= 80) {
          const oldest = paletteCache.keys().next().value;
          if (oldest) paletteCache.delete(oldest);
        }
        paletteCache.set(imageUrl, result);
        finish(result);
      } catch {
        // Canvas tainted by CORS: cleanly return fallback while CSS blurred artwork still renders
        finish(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };

    img.src = imageUrl;
  });
}

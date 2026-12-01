import { getTrackById } from '../data/catalog.ts';
import { renderTrackWavBytes } from './wavSynth.ts';

const wavCache = new Map<string, Buffer>();

export function synthesizeTrackWav(trackId: string): Buffer | null {
  const cached = wavCache.get(trackId);
  if (cached) {
    return cached;
  }

  const track = getTrackById(trackId);
  if (!track || !track.synthProfile) {
    return null;
  }

  const bytes = renderTrackWavBytes(track);
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (wavCache.size >= 16) {
    const firstKey = wavCache.keys().next().value;
    if (firstKey) wavCache.delete(firstKey);
  }
  wavCache.set(trackId, buffer);
  return buffer;
}

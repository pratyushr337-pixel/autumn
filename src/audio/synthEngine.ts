import { getTrackById, type Track } from '../data/catalog.ts';

const SAMPLE_RATE = 22050;
const wavCache = new Map<string, Buffer>();

function semitoneToHz(rootHz: number, semitones: number): number {
  return rootHz * Math.pow(2, semitones / 12);
}

// Deterministic pseudo-random generator for reproducible percussion & tape texture
function createRng(seedStr: string) {
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 100000) / 100000;
  };
}

export function synthesizeTrackWav(trackId: string): Buffer | null {
  const cached = wavCache.get(trackId);
  if (cached) {
    return cached;
  }

  const track = getTrackById(trackId);
  if (!track) {
    return null;
  }

  const buffer = renderTrackWavBuffer(track);
  // Keep cache bounded to 14 tracks
  if (wavCache.size >= 16) {
    const firstKey = wavCache.keys().next().value;
    if (firstKey) wavCache.delete(firstKey);
  }
  wavCache.set(trackId, buffer);
  return buffer;
}

function renderTrackWavBuffer(track: Track): Buffer {
  const { duration, synthProfile } = track;
  const totalSamples = Math.floor(duration * SAMPLE_RATE);
  const channels = 2;
  const bytesPerSample = 2;
  const dataSize = totalSamples * channels * bytesPerSample;
  const buffer = Buffer.allocUnsafe(44 + dataSize);

  // RIFF / WAV Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * channels * bytesPerSample, 28);
  buffer.writeUInt16LE(channels * bytesPerSample, 32);
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const rng = createRng(track.id);
  const beatDuration = 60 / synthProfile.bpm;
  const barDuration = beatDuration * 4;
  const sixteenthDuration = beatDuration / 4;

  // Precompute melodic pattern across 16 steps per bar
  const leadSteps: number[] = [];
  for (let s = 0; s < 16; s++) {
    const active =
      synthProfile.drumMode === 'none'
        ? s % 4 === 0 || (s % 6 === 3 && rng() > 0.35)
        : s % 2 === 0 || (s % 3 === 1 && rng() > 0.45);
    if (active) {
      const idx = Math.floor(rng() * synthProfile.scaleIntervals.length);
      leadSteps.push(synthProfile.scaleIntervals[idx] + (rng() > 0.65 ? 12 : 0));
    } else {
      leadSteps.push(-999);
    }
  }

  // Delay buffer for spacious stereo echo (~3/8 beat)
  const delaySamples = Math.floor(beatDuration * 0.75 * SAMPLE_RATE);
  const delayL = new Float32Array(delaySamples);
  const delayR = new Float32Array(delaySamples);
  let delayIdx = 0;

  let lpStateL = 0;
  let lpStateR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;

    // Master fade-in (1.5s) and fade-out (3.0s)
    let masterEnv = 1.0;
    if (t < 1.5) {
      masterEnv = t / 1.5;
    } else if (t > duration - 3.0) {
      masterEnv = Math.max(0, (duration - t) / 3.0);
    }

    const barIndex = Math.floor(t / barDuration);
    const barTime = t % barDuration;
    const chord =
      synthProfile.progression[barIndex % synthProfile.progression.length];
    const beatTime = t % beatDuration;
    const sixteenthIndex = Math.floor(barTime / sixteenthDuration) % 16;
    const sixteenthTime = barTime % sixteenthDuration;

    // 1. Warm Polyphonic Chord Pad (with slow chorus detune)
    let padL = 0;
    let padR = 0;
    const padEnv =
      Math.min(1, barTime / 0.45) *
      Math.min(1, (barDuration - barTime) / 0.25 + 0.35);
    const lfo = Math.sin(2 * Math.PI * 0.22 * t) * 0.0025;

    for (let c = 0; c < chord.length; c++) {
      const freq = semitoneToHz(synthProfile.rootHz, chord[c]);
      const p1 = Math.sin(2 * Math.PI * freq * (1 + lfo) * t);
      const p2 = Math.sin(2 * Math.PI * freq * (1 - lfo * 1.1) * t);
      let harmonic = 0;
      if (synthProfile.padWave === 'warm') {
        harmonic = 0.28 * Math.sin(2 * Math.PI * freq * 2 * t) + 0.1 * Math.sin(2 * Math.PI * freq * 3 * t);
      } else if (synthProfile.padWave === 'glass') {
        harmonic = 0.22 * Math.sin(2 * Math.PI * freq * 3 * t);
      } else if (synthProfile.padWave === 'organ') {
        harmonic = 0.32 * Math.sin(2 * Math.PI * freq * 2 * t) + 0.16 * Math.sin(2 * Math.PI * freq * 4 * t);
      } else {
        harmonic = 0.24 * Math.sin(2 * Math.PI * freq * 1.5 * t);
      }
      const pan = c % 2 === 0 ? 0.58 : 0.42;
      padL += (p1 + harmonic) * pan;
      padR += (p2 + harmonic) * (1 - pan);
    }
    padL = (padL / chord.length) * padEnv * 0.24;
    padR = (padR / chord.length) * padEnv * 0.24;

    // 2. Sub-Bass / Analog Pulse
    const bassFreq = semitoneToHz(synthProfile.rootHz * 0.5, chord[0]);
    const bassEnv =
      synthProfile.drumMode === 'house'
        ? Math.min(1, beatTime / 0.08) * Math.exp(-beatTime * 2.2)
        : Math.min(1, barTime / 0.15) * 0.8;
    const bassTone =
      Math.sin(2 * Math.PI * bassFreq * t) +
      0.32 * Math.sin(2 * Math.PI * bassFreq * 2 * t);
    const bassSample = bassTone * bassEnv * 0.22;

    // 3. Melodic Lead / Arpeggio / Felt Piano
    let leadL = 0;
    let leadR = 0;
    const stepInterval = leadSteps[sixteenthIndex];
    if (stepInterval > -900) {
      const leadFreq = semitoneToHz(synthProfile.rootHz * 2, stepInterval);
      let decayRate = 6.5;
      let overtone = 0.25;
      if (synthProfile.leadStyle === 'piano') {
        decayRate = 4.2;
        overtone = 0.35;
      } else if (synthProfile.leadStyle === 'bell' || synthProfile.leadStyle === 'chime') {
        decayRate = 5.0;
        overtone = 0.45;
      }
      const noteEnv =
        Math.min(1, sixteenthTime / 0.008) * Math.exp(-sixteenthTime * decayRate);
      const tone =
        Math.sin(2 * Math.PI * leadFreq * t) +
        overtone *
          Math.sin(
            2 * Math.PI * leadFreq * (synthProfile.leadStyle === 'bell' ? 2.756 : 2) * t
          ) *
          Math.exp(-sixteenthTime * 10);
      const stereoPos = 0.35 + ((sixteenthIndex % 4) / 3) * 0.3;
      leadL = tone * noteEnv * 0.22 * (1 - stereoPos);
      leadR = tone * noteEnv * 0.22 * stereoPos;
    }

    // 4. Percussion Layer
    let drum = 0;
    if (synthProfile.drumMode !== 'none') {
      // Kick on beats 0 and 2 (or all 4 on house)
      const kickTrigger =
        synthProfile.drumMode === 'house'
          ? beatTime
          : barTime % (beatDuration * 2);
      if (kickTrigger < 0.18) {
        const pitchSweep = 135 * Math.exp(-kickTrigger * 28) + 46;
        const kickEnv = Math.exp(-kickTrigger * 16);
        drum += Math.sin(2 * Math.PI * pitchSweep * kickTrigger) * kickEnv * 0.34;
      }

      // Soft brushed snare on beats 1 and 3
      const snarePhase = (barTime - beatDuration + barDuration) % (beatDuration * 2);
      if (snarePhase < 0.14 && (barTime >= beatDuration * 0.99)) {
        const snareEnv = Math.exp(-snarePhase * 26);
        const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const body = Math.sin(2 * Math.PI * 185 * snarePhase);
        const level = synthProfile.drumMode === 'lofi' ? 0.11 : 0.16;
        drum += (noise * 0.65 + body * 0.35) * snareEnv * level;
      }

      // Crisp hi-hat on 8th / 16th steps
      if (sixteenthIndex % 2 === 1 && sixteenthTime < 0.045) {
        const hatEnv = Math.exp(-sixteenthTime * 65);
        const hatNoise = Math.sin(i * 78.233 + sixteenthIndex) * Math.cos(i * 31.7);
        drum += hatNoise * hatEnv * 0.055;
      }
    }

    // Stereo Delay Tap on Lead + Pad
    const wetL = delayL[delayIdx] * 0.38;
    const wetR = delayR[delayIdx] * 0.38;
    delayL[delayIdx] = leadR + padR * 0.3 + wetR * 0.35;
    delayR[delayIdx] = leadL + padL * 0.3 + wetL * 0.35;
    delayIdx = (delayIdx + 1) % delaySamples;

    // Gentle low-pass warmth based on track brightness
    const cutoff = 0.25 + synthProfile.brightness * 0.55;
    const rawL = padL + bassSample + leadL + wetL + drum;
    const rawR = padR + bassSample + leadR + wetR + drum;

    lpStateL += cutoff * (rawL - lpStateL);
    lpStateR += cutoff * (rawR - lpStateR);

    // Subtle soft-clip saturation for analog cohesion
    const outL = Math.tanh(lpStateL * 1.15) * masterEnv * 0.82;
    const outR = Math.tanh(lpStateR * 1.15) * masterEnv * 0.82;

    const sampleL = Math.max(-32767, Math.min(32767, Math.floor(outL * 32767)));
    const sampleR = Math.max(-32767, Math.min(32767, Math.floor(outR * 32767)));

    const offset = 44 + i * 4;
    buffer.writeInt16LE(sampleL, offset);
    buffer.writeInt16LE(sampleR, offset + 2);
  }

  return buffer;
}

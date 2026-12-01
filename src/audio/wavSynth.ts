import { getTrackById, type Track } from '../data/catalog.ts';

export const SYNTH_SAMPLE_RATE = 22050;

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

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function renderTrackWavBytes(track: Track): Uint8Array {
  const { duration, synthProfile } = track;
  if (!synthProfile) {
    return new Uint8Array(44);
  }
  const totalSamples = Math.floor(duration * SYNTH_SAMPLE_RATE);
  const channels = 2;
  const bytesPerSample = 2;
  const dataSize = totalSamples * channels * bytesPerSample;
  const bytes = new Uint8Array(44 + dataSize);
  const view = new DataView(bytes.buffer);

  // RIFF / WAV Header (little-endian)
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, SYNTH_SAMPLE_RATE, true);
  view.setUint32(28, SYNTH_SAMPLE_RATE * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const rng = createRng(track.id);
  const beatDuration = 60 / synthProfile.bpm;
  const barDuration = beatDuration * 4;
  const sixteenthDuration = beatDuration / 4;
  const twoPi = Math.PI * 2;

  // Precompute melodic pattern across 16 steps per bar
  const leadSteps = new Int16Array(16);
  for (let s = 0; s < 16; s++) {
    const active =
      synthProfile.drumMode === 'none'
        ? s % 4 === 0 || (s % 6 === 3 && rng() > 0.35)
        : s % 2 === 0 || (s % 3 === 1 && rng() > 0.45);
    if (active) {
      const idx = Math.floor(rng() * synthProfile.scaleIntervals.length);
      leadSteps[s] = synthProfile.scaleIntervals[idx] + (rng() > 0.65 ? 12 : 0);
    } else {
      leadSteps[s] = -999;
    }
  }

  // Precompute chord frequencies per progression slot to avoid Math.pow inside inner sample loop
  const progChords = synthProfile.progression.map((chord) =>
    chord.map((semitone) => semitoneToHz(synthProfile.rootHz, semitone))
  );
  const progBassFreqs = synthProfile.progression.map((chord) =>
    semitoneToHz(synthProfile.rootHz * 0.5, chord[0])
  );
  const leadFreqTable = new Float64Array(16);
  for (let s = 0; s < 16; s++) {
    leadFreqTable[s] =
      leadSteps[s] > -900
        ? semitoneToHz(synthProfile.rootHz * 2, leadSteps[s])
        : 0;
  }

  // Delay buffer for spacious stereo echo (~3/8 beat)
  const delaySamples = Math.floor(beatDuration * 0.75 * SYNTH_SAMPLE_RATE);
  const delayL = new Float32Array(delaySamples);
  const delayR = new Float32Array(delaySamples);
  let delayIdx = 0;

  let lpStateL = 0;
  let lpStateR = 0;
  const cutoff = 0.25 + synthProfile.brightness * 0.55;
  const invSampleRate = 1 / SYNTH_SAMPLE_RATE;

  for (let i = 0; i < totalSamples; i++) {
    const t = i * invSampleRate;

    // Master fade-in (1.5s) and fade-out (3.0s)
    let masterEnv = 1.0;
    if (t < 1.5) {
      masterEnv = t / 1.5;
    } else if (t > duration - 3.0) {
      masterEnv = Math.max(0, (duration - t) / 3.0);
    }

    const barIndex = Math.floor(t / barDuration);
    const barTime = t % barDuration;
    const progIdx = barIndex % progChords.length;
    const chordFreqs = progChords[progIdx];
    const beatTime = t % beatDuration;
    const sixteenthIndex = Math.floor(barTime / sixteenthDuration) % 16;
    const sixteenthTime = barTime % sixteenthDuration;

    // 1. Warm Polyphonic Chord Pad (with slow chorus detune)
    let padL = 0;
    let padR = 0;
    const padEnv =
      Math.min(1, barTime / 0.45) *
      Math.min(1, (barDuration - barTime) / 0.25 + 0.35);
    const lfo = Math.sin(twoPi * 0.22 * t) * 0.0025;

    for (let c = 0; c < chordFreqs.length; c++) {
      const freq = chordFreqs[c];
      const angle = twoPi * freq * t;
      const p1 = Math.sin(angle * (1 + lfo));
      const p2 = Math.sin(angle * (1 - lfo * 1.1));
      let harmonic = 0;
      if (synthProfile.padWave === 'warm') {
        harmonic = 0.28 * Math.sin(angle * 2) + 0.1 * Math.sin(angle * 3);
      } else if (synthProfile.padWave === 'glass') {
        harmonic = 0.22 * Math.sin(angle * 3);
      } else if (synthProfile.padWave === 'organ') {
        harmonic = 0.32 * Math.sin(angle * 2) + 0.16 * Math.sin(angle * 4);
      } else {
        harmonic = 0.24 * Math.sin(angle * 1.5);
      }
      const pan = c % 2 === 0 ? 0.58 : 0.42;
      padL += (p1 + harmonic) * pan;
      padR += (p2 + harmonic) * (1 - pan);
    }
    const padScale = (padEnv * 0.24) / chordFreqs.length;
    padL *= padScale;
    padR *= padScale;

    // 2. Sub-Bass / Analog Pulse
    const bassFreq = progBassFreqs[progIdx];
    const bassEnv =
      synthProfile.drumMode === 'house'
        ? Math.min(1, beatTime / 0.08) * Math.exp(-beatTime * 2.2)
        : Math.min(1, barTime / 0.15) * 0.8;
    const bassAngle = twoPi * bassFreq * t;
    const bassTone = Math.sin(bassAngle) + 0.32 * Math.sin(bassAngle * 2);
    const bassSample = bassTone * bassEnv * 0.22;

    // 3. Melodic Lead / Arpeggio / Felt Piano
    let leadL = 0;
    let leadR = 0;
    const leadFreq = leadFreqTable[sixteenthIndex];
    if (leadFreq > 0) {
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
      const leadAngle = twoPi * leadFreq * t;
      const tone =
        Math.sin(leadAngle) +
        overtone *
          Math.sin(
            leadAngle * (synthProfile.leadStyle === 'bell' ? 2.756 : 2)
          ) *
          Math.exp(-sixteenthTime * 10);
      const stereoPos = 0.35 + ((sixteenthIndex % 4) / 3) * 0.3;
      leadL = tone * noteEnv * 0.22 * (1 - stereoPos);
      leadR = tone * noteEnv * 0.22 * stereoPos;
    }

    // 4. Percussion Layer
    let drum = 0;
    if (synthProfile.drumMode !== 'none') {
      const kickTrigger =
        synthProfile.drumMode === 'house'
          ? beatTime
          : barTime % (beatDuration * 2);
      if (kickTrigger < 0.18) {
        const pitchSweep = 135 * Math.exp(-kickTrigger * 28) + 46;
        const kickEnv = Math.exp(-kickTrigger * 16);
        drum += Math.sin(twoPi * pitchSweep * kickTrigger) * kickEnv * 0.34;
      }

      const snarePhase = (barTime - beatDuration + barDuration) % (beatDuration * 2);
      if (snarePhase < 0.14 && barTime >= beatDuration * 0.99) {
        const snareEnv = Math.exp(-snarePhase * 26);
        const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const body = Math.sin(twoPi * 185 * snarePhase);
        const level = synthProfile.drumMode === 'lofi' ? 0.11 : 0.16;
        drum += (noise * 0.65 + body * 0.35) * snareEnv * level;
      }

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

    const rawL = padL + bassSample + leadL + wetL + drum;
    const rawR = padR + bassSample + leadR + wetR + drum;

    lpStateL += cutoff * (rawL - lpStateL);
    lpStateR += cutoff * (rawR - lpStateR);

    const sL = lpStateL * 1.15;
    const sR = lpStateR * 1.15;
    const clipL = sL / (1 + (sL < 0 ? -sL : sL));
    const clipR = sR / (1 + (sR < 0 ? -sR : sR));
    const outL = clipL * masterEnv * 0.9;
    const outR = clipR * masterEnv * 0.9;

    const sampleL = Math.max(-32767, Math.min(32767, (outL * 32767) | 0));
    const sampleR = Math.max(-32767, Math.min(32767, (outR * 32767) | 0));

    const offset = 44 + i * 4;
    view.setInt16(offset, sampleL, true);
    view.setInt16(offset + 2, sampleR, true);
  }

  return bytes;
}

const clientBlobUrlCache = new Map<string, string>();

export function getOrCreateClientTrackUrl(trackId: string): string | null {
  const existing = clientBlobUrlCache.get(trackId);
  if (existing) return existing;

  const track = getTrackById(trackId);
  if (!track || !track.synthProfile) return null;

  const bytes = renderTrackWavBytes(track);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);

  if (clientBlobUrlCache.size >= 8) {
    const oldestKey = clientBlobUrlCache.keys().next().value;
    if (oldestKey) {
      const oldestUrl = clientBlobUrlCache.get(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      clientBlobUrlCache.delete(oldestKey);
    }
  }
  clientBlobUrlCache.set(trackId, url);
  return url;
}

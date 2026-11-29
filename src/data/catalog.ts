export type MusicGenre =
  | 'Ambient'
  | 'Electronic'
  | 'Lo-Fi'
  | 'Neo-Classical'
  | 'Downtempo'
  | 'Synthwave';

export type MusicMood =
  | 'Late Night'
  | 'Focus'
  | 'Euphoric'
  | 'Reflective'
  | 'Kinetic';

export interface SynthProfile {
  rootHz: number;
  scaleIntervals: number[];
  progression: number[][];
  bpm: number;
  padWave: 'warm' | 'glass' | 'organ' | 'drift';
  leadStyle: 'bell' | 'pluck' | 'piano' | 'chime';
  drumMode: 'none' | 'lofi' | 'house' | 'break';
  brightness: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  albumId: string;
  albumTitle: string;
  coverUrl: string;
  duration: number;
  bpm: number;
  musicalKey: string;
  genre: MusicGenre;
  mood: MusicMood;
  year: number;
  accentColor: string;
  glowColor: string;
  trending?: boolean;
  newRelease?: boolean;
  synthProfile: SynthProfile;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: MusicGenre;
  coverUrl: string;
  accentColor: string;
  glowColor: string;
  description: string;
  featured?: boolean;
  newRelease?: boolean;
}

export interface CuratedCollection {
  id: string;
  title: string;
  subtitle: string;
  mood: MusicMood;
  accentColor: string;
  secondaryColor: string;
  trackIds: string[];
}

export const ALBUMS: Album[] = [
  {
    id: 'nocturne-glass',
    title: 'Nocturne Glass',
    artist: 'Klara Lindqvist',
    year: 2026,
    genre: 'Electronic',
    coverUrl: '/src/assets/images/album_nocturne_glass_1795938582962.jpg',
    accentColor: '#f4b6c2',
    glowColor: 'rgba(244, 182, 194, 0.28)',
    description:
      'Rain-slicked midnight synthesis recorded between Stockholm and Tokyo, pairing warm analog tape pads with kinetic arpeggiated pulses.',
    featured: true,
    newRelease: true,
  },
  {
    id: 'solar-drift',
    title: 'Solar Drift',
    artist: 'Arjun & The Meridian',
    year: 2026,
    genre: 'Downtempo',
    coverUrl: '/src/assets/images/album_solar_drift_1795938583845.jpg',
    accentColor: '#f7cad0',
    glowColor: 'rgba(247, 202, 208, 0.26)',
    description:
      'Horizon-wide desert downtempo shaped by resonant brass swells, muted electric bass, and unhurried dusk percussion.',
    newRelease: true,
  },
  {
    id: 'velvet-static',
    title: 'Velvet Static',
    artist: 'Sable Studio',
    year: 2025,
    genre: 'Lo-Fi',
    coverUrl: '/src/assets/images/album_velvet_static_1795938584174.jpg',
    accentColor: '#e89eb0',
    glowColor: 'rgba(232, 158, 176, 0.25)',
    description:
      'Intimate late-hour Rhodes chords, brushed vinyl warmth, and gently swung tape-saturated grooves built for deep focus.',
  },
  {
    id: 'submerged-echo',
    title: 'Submerged Echo',
    artist: 'Maren Solberg',
    year: 2026,
    genre: 'Ambient',
    coverUrl: '/src/assets/images/album_submerged_echo_1795938583805.jpg',
    accentColor: '#56b4c4',
    glowColor: 'rgba(86, 180, 196, 0.26)',
    description:
      'Weightless sub-aquatic harmonics, glass bells, and slow-breathing harmonic drones drifting beneath silver moonlight.',
    newRelease: true,
  },
  {
    id: 'concrete-bloom',
    title: 'Concrete Bloom',
    artist: 'Tomasz Kowalski',
    year: 2025,
    genre: 'Neo-Classical',
    coverUrl: '/src/assets/images/album_concrete_bloom_1795938584838.jpg',
    accentColor: '#f9bec7',
    glowColor: 'rgba(249, 190, 199, 0.24)',
    description:
      'Close-mic felt piano meditations and bowed cello overtones echoing across sun-warmed brutalist courtyards.',
  },
  {
    id: 'northern-signal',
    title: 'Northern Signal',
    artist: 'Vespera',
    year: 2026,
    genre: 'Synthwave',
    coverUrl: '/src/assets/images/album_northern_signal_1795938584974.jpg',
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.24)',
    description:
      'Wide-screen Nordic coastal synthscapes driven by crisp polyphonic sequences, distant amber horizons, and steady motorik pulse.',
    newRelease: true,
  },
];

export const TRACKS: Track[] = [
  {
    id: 'amber-rain',
    title: 'Amber Rain',
    artist: 'Klara Lindqvist',
    albumId: 'nocturne-glass',
    albumTitle: 'Nocturne Glass',
    coverUrl: '/src/assets/images/album_nocturne_glass_1795938582962.jpg',
    duration: 74,
    bpm: 118,
    musicalKey: 'F min',
    genre: 'Electronic',
    mood: 'Late Night',
    year: 2026,
    accentColor: '#f4b6c2',
    glowColor: 'rgba(244, 182, 194, 0.28)',
    trending: true,
    newRelease: true,
    synthProfile: {
      rootHz: 174.61,
      scaleIntervals: [0, 3, 5, 7, 10, 12],
      progression: [
        [0, 3, 7, 10],
        [-4, 0, 3, 7],
        [-2, 2, 5, 10],
        [-5, -2, 3, 7],
      ],
      bpm: 118,
      padWave: 'warm',
      leadStyle: 'pluck',
      drumMode: 'house',
      brightness: 0.72,
    },
  },
  {
    id: 'smoked-pane',
    title: 'Smoked Pane',
    artist: 'Klara Lindqvist',
    albumId: 'nocturne-glass',
    albumTitle: 'Nocturne Glass',
    coverUrl: '/src/assets/images/album_nocturne_glass_1795938582962.jpg',
    duration: 68,
    bpm: 122,
    musicalKey: 'C min',
    genre: 'Electronic',
    mood: 'Kinetic',
    year: 2026,
    accentColor: '#f4b6c2',
    glowColor: 'rgba(244, 182, 194, 0.28)',
    newRelease: true,
    synthProfile: {
      rootHz: 130.81,
      scaleIntervals: [0, 2, 3, 7, 8, 12],
      progression: [
        [0, 3, 7, 12],
        [-4, 0, 5, 8],
        [-2, 2, 7, 10],
        [-5, 0, 3, 7],
      ],
      bpm: 122,
      padWave: 'drift',
      leadStyle: 'bell',
      drumMode: 'house',
      brightness: 0.8,
    },
  },
  {
    id: 'sodium-reflection',
    title: 'Sodium Reflection',
    artist: 'Klara Lindqvist',
    albumId: 'nocturne-glass',
    albumTitle: 'Nocturne Glass',
    coverUrl: '/src/assets/images/album_nocturne_glass_1795938582962.jpg',
    duration: 82,
    bpm: 106,
    musicalKey: 'G min',
    genre: 'Electronic',
    mood: 'Euphoric',
    year: 2026,
    accentColor: '#f4b6c2',
    glowColor: 'rgba(244, 182, 194, 0.28)',
    trending: true,
    synthProfile: {
      rootHz: 196.0,
      scaleIntervals: [0, 3, 5, 7, 10, 14],
      progression: [
        [0, 3, 7, 10],
        [3, 7, 10, 14],
        [-2, 2, 5, 9],
        [-5, -2, 2, 7],
      ],
      bpm: 106,
      padWave: 'glass',
      leadStyle: 'chime',
      drumMode: 'break',
      brightness: 0.68,
    },
  },
  {
    id: 'copper-horizon',
    title: 'Copper Horizon',
    artist: 'Arjun & The Meridian',
    albumId: 'solar-drift',
    albumTitle: 'Solar Drift',
    coverUrl: '/src/assets/images/album_solar_drift_1795938583845.jpg',
    duration: 78,
    bpm: 94,
    musicalKey: 'D min',
    genre: 'Downtempo',
    mood: 'Euphoric',
    year: 2026,
    accentColor: '#f7cad0',
    glowColor: 'rgba(247, 202, 208, 0.26)',
    trending: true,
    newRelease: true,
    synthProfile: {
      rootHz: 146.83,
      scaleIntervals: [0, 2, 3, 7, 9, 12],
      progression: [
        [0, 3, 7, 10],
        [-2, 2, 5, 9],
        [-4, 0, 3, 7],
        [-5, -1, 2, 7],
      ],
      bpm: 94,
      padWave: 'warm',
      leadStyle: 'pluck',
      drumMode: 'break',
      brightness: 0.65,
    },
  },
  {
    id: 'dune-telemetry',
    title: 'Dune Telemetry',
    artist: 'Arjun & The Meridian',
    albumId: 'solar-drift',
    albumTitle: 'Solar Drift',
    coverUrl: '/src/assets/images/album_solar_drift_1795938583845.jpg',
    duration: 70,
    bpm: 98,
    musicalKey: 'A min',
    genre: 'Downtempo',
    mood: 'Focus',
    year: 2026,
    accentColor: '#f7cad0',
    glowColor: 'rgba(247, 202, 208, 0.26)',
    synthProfile: {
      rootHz: 220.0,
      scaleIntervals: [0, 3, 5, 7, 10, 12],
      progression: [
        [0, 3, 7, 12],
        [-5, -2, 3, 7],
        [-4, 0, 5, 8],
        [-2, 2, 5, 9],
      ],
      bpm: 98,
      padWave: 'drift',
      leadStyle: 'bell',
      drumMode: 'lofi',
      brightness: 0.6,
    },
  },
  {
    id: 'tungsten-grooves',
    title: 'Tungsten Grooves',
    artist: 'Sable Studio',
    albumId: 'velvet-static',
    albumTitle: 'Velvet Static',
    coverUrl: '/src/assets/images/album_velvet_static_1795938584174.jpg',
    duration: 66,
    bpm: 84,
    musicalKey: 'E min',
    genre: 'Lo-Fi',
    mood: 'Focus',
    year: 2025,
    accentColor: '#e89eb0',
    glowColor: 'rgba(232, 158, 176, 0.25)',
    trending: true,
    synthProfile: {
      rootHz: 164.81,
      scaleIntervals: [0, 3, 5, 7, 10, 14],
      progression: [
        [0, 3, 7, 10],
        [5, 9, 12, 14],
        [3, 7, 10, 14],
        [-2, 2, 5, 10],
      ],
      bpm: 84,
      padWave: 'organ',
      leadStyle: 'piano',
      drumMode: 'lofi',
      brightness: 0.45,
    },
  },
  {
    id: 'dust-on-brass',
    title: 'Dust on Brass',
    artist: 'Sable Studio',
    albumId: 'velvet-static',
    albumTitle: 'Velvet Static',
    coverUrl: '/src/assets/images/album_velvet_static_1795938584174.jpg',
    duration: 72,
    bpm: 80,
    musicalKey: 'B min',
    genre: 'Lo-Fi',
    mood: 'Late Night',
    year: 2025,
    accentColor: '#e89eb0',
    glowColor: 'rgba(232, 158, 176, 0.25)',
    synthProfile: {
      rootHz: 123.47,
      scaleIntervals: [0, 2, 3, 7, 10, 12],
      progression: [
        [0, 3, 7, 10],
        [-4, 0, 3, 7],
        [5, 8, 12, 15],
        [-2, 2, 5, 9],
      ],
      bpm: 80,
      padWave: 'organ',
      leadStyle: 'piano',
      drumMode: 'lofi',
      brightness: 0.42,
    },
  },
  {
    id: 'lunar-surface',
    title: 'Lunar Surface',
    artist: 'Maren Solberg',
    albumId: 'submerged-echo',
    albumTitle: 'Submerged Echo',
    coverUrl: '/src/assets/images/album_submerged_echo_1795938583805.jpg',
    duration: 88,
    bpm: 72,
    musicalKey: 'D maj',
    genre: 'Ambient',
    mood: 'Reflective',
    year: 2026,
    accentColor: '#56b4c4',
    glowColor: 'rgba(86, 180, 196, 0.26)',
    trending: true,
    newRelease: true,
    synthProfile: {
      rootHz: 146.83,
      scaleIntervals: [0, 2, 4, 7, 9, 12],
      progression: [
        [0, 4, 7, 11],
        [-5, -1, 2, 7],
        [-3, 0, 4, 9],
        [-7, -3, 0, 4],
      ],
      bpm: 72,
      padWave: 'glass',
      leadStyle: 'chime',
      drumMode: 'none',
      brightness: 0.58,
    },
  },
  {
    id: 'pelagic-drift',
    title: 'Pelagic Drift',
    artist: 'Maren Solberg',
    albumId: 'submerged-echo',
    albumTitle: 'Submerged Echo',
    coverUrl: '/src/assets/images/album_submerged_echo_1795938583805.jpg',
    duration: 84,
    bpm: 68,
    musicalKey: 'A maj',
    genre: 'Ambient',
    mood: 'Focus',
    year: 2026,
    accentColor: '#56b4c4',
    glowColor: 'rgba(86, 180, 196, 0.26)',
    synthProfile: {
      rootHz: 220.0,
      scaleIntervals: [0, 2, 4, 6, 9, 12],
      progression: [
        [0, 4, 7, 11],
        [-2, 2, 6, 9],
        [-5, -1, 4, 7],
        [0, 4, 9, 11],
      ],
      bpm: 68,
      padWave: 'drift',
      leadStyle: 'bell',
      drumMode: 'none',
      brightness: 0.52,
    },
  },
  {
    id: 'felt-courtyard',
    title: 'Felt Courtyard',
    artist: 'Tomasz Kowalski',
    albumId: 'concrete-bloom',
    albumTitle: 'Concrete Bloom',
    coverUrl: '/src/assets/images/album_concrete_bloom_1795938584838.jpg',
    duration: 76,
    bpm: 76,
    musicalKey: 'C maj',
    genre: 'Neo-Classical',
    mood: 'Reflective',
    year: 2025,
    accentColor: '#f9bec7',
    glowColor: 'rgba(249, 190, 199, 0.24)',
    trending: true,
    synthProfile: {
      rootHz: 130.81,
      scaleIntervals: [0, 2, 4, 5, 7, 9, 11, 12],
      progression: [
        [0, 4, 7, 11],
        [-3, 0, 4, 7],
        [-7, -3, 0, 5],
        [-5, -1, 2, 7],
      ],
      bpm: 76,
      padWave: 'warm',
      leadStyle: 'piano',
      drumMode: 'none',
      brightness: 0.48,
    },
  },
  {
    id: 'shaft-of-four',
    title: 'Shaft of Four',
    artist: 'Tomasz Kowalski',
    albumId: 'concrete-bloom',
    albumTitle: 'Concrete Bloom',
    coverUrl: '/src/assets/images/album_concrete_bloom_1795938584838.jpg',
    duration: 70,
    bpm: 82,
    musicalKey: 'F maj',
    genre: 'Neo-Classical',
    mood: 'Focus',
    year: 2025,
    accentColor: '#f9bec7',
    glowColor: 'rgba(249, 190, 199, 0.24)',
    synthProfile: {
      rootHz: 174.61,
      scaleIntervals: [0, 2, 4, 7, 9, 12],
      progression: [
        [0, 4, 7, 11],
        [-5, -1, 2, 7],
        [-3, 0, 4, 9],
        [-2, 2, 5, 9],
      ],
      bpm: 82,
      padWave: 'organ',
      leadStyle: 'piano',
      drumMode: 'none',
      brightness: 0.44,
    },
  },
  {
    id: 'basalt-coast',
    title: 'Basalt Coast',
    artist: 'Vespera',
    albumId: 'northern-signal',
    albumTitle: 'Northern Signal',
    coverUrl: '/src/assets/images/album_northern_signal_1795938584974.jpg',
    duration: 80,
    bpm: 112,
    musicalKey: 'E min',
    genre: 'Synthwave',
    mood: 'Kinetic',
    year: 2026,
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.24)',
    trending: true,
    newRelease: true,
    synthProfile: {
      rootHz: 164.81,
      scaleIntervals: [0, 2, 3, 7, 10, 12],
      progression: [
        [0, 3, 7, 12],
        [-4, 0, 3, 7],
        [-2, 2, 5, 10],
        [-5, -2, 2, 7],
      ],
      bpm: 112,
      padWave: 'warm',
      leadStyle: 'pluck',
      drumMode: 'house',
      brightness: 0.85,
    },
  },
  {
    id: 'lighthouse-beam',
    title: 'Lighthouse Beam',
    artist: 'Vespera',
    albumId: 'northern-signal',
    albumTitle: 'Northern Signal',
    coverUrl: '/src/assets/images/album_northern_signal_1795938584974.jpg',
    duration: 75,
    bpm: 108,
    musicalKey: 'A min',
    genre: 'Synthwave',
    mood: 'Euphoric',
    year: 2026,
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.24)',
    newRelease: true,
    synthProfile: {
      rootHz: 220.0,
      scaleIntervals: [0, 3, 5, 7, 10, 12],
      progression: [
        [0, 3, 7, 10],
        [3, 7, 10, 14],
        [-2, 2, 5, 9],
        [-4, 0, 3, 7],
      ],
      bpm: 108,
      padWave: 'glass',
      leadStyle: 'bell',
      drumMode: 'break',
      brightness: 0.78,
    },
  },
  {
    id: 'midnight-harbor',
    title: 'Midnight Harbor',
    artist: 'Vespera',
    albumId: 'northern-signal',
    albumTitle: 'Northern Signal',
    coverUrl: '/src/assets/images/album_northern_signal_1795938584974.jpg',
    duration: 72,
    bpm: 100,
    musicalKey: 'D min',
    genre: 'Synthwave',
    mood: 'Late Night',
    year: 2026,
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.24)',
    synthProfile: {
      rootHz: 146.83,
      scaleIntervals: [0, 3, 5, 7, 10, 12],
      progression: [
        [0, 3, 7, 10],
        [-5, -2, 3, 7],
        [-4, 0, 3, 7],
        [-2, 2, 5, 9],
      ],
      bpm: 100,
      padWave: 'drift',
      leadStyle: 'chime',
      drumMode: 'lofi',
      brightness: 0.66,
    },
  },
];

export const CURATED_COLLECTIONS: CuratedCollection[] = [
  {
    id: 'after-hours',
    title: 'After Hours Architecture',
    subtitle: 'Midnight electronic & lo-fi textures for quiet city streets',
    mood: 'Late Night',
    accentColor: '#f4b6c2',
    secondaryColor: '#272018',
    trackIds: ['amber-rain', 'dust-on-brass', 'midnight-harbor', 'sodium-reflection'],
  },
  {
    id: 'deep-work',
    title: 'Deep Focus Frequencies',
    subtitle: 'Minimal felt piano, ocean drones, and steady tape warmth',
    mood: 'Focus',
    accentColor: '#56b4c4',
    secondaryColor: '#13262b',
    trackIds: ['pelagic-drift', 'tungsten-grooves', 'shaft-of-four', 'dune-telemetry'],
  },
  {
    id: 'kinetic-pulse',
    title: 'Kinetic Coastline',
    subtitle: 'Forward-driving arpeggios and wide analog synth progressions',
    mood: 'Kinetic',
    accentColor: '#f7cad0',
    secondaryColor: '#2a1a16',
    trackIds: ['basalt-coast', 'smoked-pane', 'copper-horizon', 'lighthouse-beam'],
  },
  {
    id: 'still-light',
    title: 'Still Light & Echo',
    subtitle: 'Reflective harmonic studies with slow resonant decay',
    mood: 'Reflective',
    accentColor: '#f9bec7',
    secondaryColor: '#262115',
    trackIds: ['lunar-surface', 'felt-courtyard', 'sodium-reflection', 'pelagic-drift'],
  },
];

export function getTrackById(id: string): Track | undefined {
  return TRACKS.find((t) => t.id === id);
}

export function getAlbumById(id: string): Album | undefined {
  return ALBUMS.find((a) => a.id === id);
}

export function getAlbumTracks(albumId: string): Track[] {
  return TRACKS.filter((t) => t.albumId === albumId);
}

// WINGSPAN tuning constants: one place for every number the flight model,
// the slot geometry and the painter agree on. Distances in the course are
// metres; the chase camera maps them to screen pixels at PX_PER_M when a
// slot is right in front of the nose.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PX_PER_M = 43;          // screen pixels per metre at the slot plane
export const WING_HALF_M = 5.5;      // half the 11 m wingspan, centre to tip
export const SLOT_HALF_LEN_M = 7.2;  // half the long axis of a slot opening
export const CLIP_TOLERANCE_M = 0.28; // forgiving margin before a tip counts as rock
export const COURSE_SEED = 20261219;
export const GATE_COUNT = 12;
export const HULL_MAX = 3;
export const FUEL_MAX = 100;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (d) => (d * Math.PI) / 180;
// Smallest signed difference between two headings, in degrees.
export const angleDiff = (a, b) => ((a - b + 540) % 360) - 180;

// Deterministic course generator feed: same canyon for every pilot.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// The one palette the whole scene is painted from: warm rock, teal water and
// slot glow, cream aircraft. Dusk only shifts the sky and light.
export const PALETTE = {
  day: {
    skyTop: '#5fb6dd', skyMid: '#a8d8e8', skyLow: '#f2d9a7',
    sun: '#fff3c4', mesaFar: '#b98a68', mesaNear: '#9c6b4a',
    wallDark: '#6e3f27', wallMid: '#8a5233', wallLight: '#a96f45',
    pillarDark: '#5f3620', pillarMid: '#7d4a2c', pillarLight: '#9a6238',
    river: '#2e8f96', riverLight: '#7fd4d8',
    tree: '#2f5d3a', cloud: 'rgba(255,252,244,0.92)',
  },
  dusk: {
    skyTop: '#3a4a7a', skyMid: '#c46a5a', skyLow: '#f2a65a',
    sun: '#ffd9a0', mesaFar: '#7a4a52', mesaNear: '#5c3542',
    wallDark: '#4a2c2c', wallMid: '#63383a', wallLight: '#7d4a44',
    pillarDark: '#40262a', pillarMid: '#57333a', pillarLight: '#6e4248',
    river: '#2a6a7a', riverLight: '#5aa8b8',
    tree: '#22382c', cloud: 'rgba(255,214,190,0.85)',
  },
};

export const INK = '#17303a';        // dark rim that separates plane from rock
export const CREAM = '#fdf3d8';
export const TEAL = '#14b8a6';
export const TEAL_DARK = '#0b7a72';
export const AMBER = '#ffb020';
export const WARN = '#ff5a3c';

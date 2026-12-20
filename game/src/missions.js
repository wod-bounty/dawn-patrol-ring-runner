// missions.js — the dawn course: eight golden rings down a snowy river
// valley, then a lit runway. Pure data plus small course queries, so the
// renderer, HUD minimap and scoring all read the same truth.

export const COURSE_LENGTH = 6200;          // metres from start to runway end
export const RUNWAY = { z0: 5400, z1: 6200, halfWidth: 26, heading: 0 };
export const RING_RADIUS = 24;              // generous, but clipping hurts

// Ring centres wander across the valley and step up and down, so each gate
// asks for a fresh bank and pitch instead of one held line.
export const RINGS = [
  { z: 650,  x: 0,   y: 105 },
  { z: 1250, x: -70, y: 85 },
  { z: 1850, x: 75,  y: 125 },
  { z: 2450, x: -95, y: 70 },
  { z: 3050, x: 55,  y: 140 },
  { z: 3650, x: -45, y: 95 },
  { z: 4250, x: 90,  y: 75 },
  { z: 4850, x: 0,   y: 110 },
];

/** The next ring the pilot still has to reach, or null on final approach. */
export function nextRing(planeZ, ringState) {
  for (let i = 0; i < RINGS.length; i++) {
    if (ringState[i] === 'pending' && RINGS[i].z > planeZ - 40) return i;
  }
  return null;
}

/** Bearing (degrees, 0 = course north) from the plane to a course point. */
export function bearingTo(plane, target) {
  const dx = target.x - plane.x;
  const dz = Math.max(1, target.z - plane.z);
  return (Math.atan2(dx, dz) * 180 / Math.PI + 360) % 360;
}

/** Letter grade for a finished flight, from rings, time, fuel and hull. */
export function gradeFlight({ ringsHit, seconds, fuel, hull, landed }) {
  if (!landed) return '—';
  let score = ringsHit * 1000 + Math.max(0, 900 - seconds * 4)
    + fuel * 6 + hull * 8;
  if (ringsHit === RINGS.length) score += 1500;
  const grade = score >= 9800 ? 'S' : score >= 8200 ? 'A'
    : score >= 6400 ? 'B' : score >= 4200 ? 'C' : 'D';
  return { score: Math.round(score), grade };
}

/** Deterministic pseudo-random from an integer seed (clouds, pines, gusts). */
export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

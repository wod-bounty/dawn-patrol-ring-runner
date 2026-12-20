// world.js — the dawn valley and its pseudo-3D projection.
// The course runs north (+z); x is metres east of the valley centreline,
// y is metres above the valley floor. Everything scenic is drawn from
// those coordinates with one pinhole projection, back to front: sky, sun,
// layered snow peaks, the river valley floor in perspective strips, pines,
// golden rings, the lit runway and drifting cloud.

import { RINGS, RING_RADIUS, RUNWAY, seeded } from './missions.js';
import { clamp, lerp } from './input.js';

export const FOCAL = 620; // projection focal length in px at 1280 wide

/** River centreline x at course distance z (a lazy S down the valley). */
export function riverX(z) { return Math.sin(z * 0.0011) * 90 + Math.sin(z * 0.00037) * 60; }

/** Terrain height (m) at a point: flat valley floor, walls rising steeply. */
export function terrainHeight(x, z) {
  if (z > RUNWAY.z0 - 500 && Math.abs(x) < 90) return 0; // runway clearing
  const fromRiver = Math.abs(x - riverX(z));
  const wall = Math.max(0, fromRiver - 150);
  return Math.min(320, wall * wall * 0.004 + wall * 0.35
    + Math.sin(z * 0.004 + x * 0.01) * 6);
}

/** Project a world point; returns null when behind the camera. */
export function project(cam, x, y, z, w, h) {
  const dz = z - cam.z;
  if (dz < 6) return null;
  const s = FOCAL * (w / 1280) / dz;
  return {
    x: w / 2 + (x - cam.x) * s,
    y: h * 0.46 + (cam.y - y) * s,
    s, dz,
  };
}

function skyGradient(ctx, w, horizon) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  g.addColorStop(0, '#2b3a6e');
  g.addColorStop(0.38, '#6a5a9e');
  g.addColorStop(0.62, '#d97b6c');
  g.addColorStop(0.85, '#ffb36b');
  g.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, horizon * 1.25);
}

function drawSun(ctx, w, horizon, cam) {
  const sx = w * 0.63 - cam.x * 0.15, sy = horizon - horizon * 0.52;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, horizon * 0.75);
  glow.addColorStop(0, 'rgba(255,236,190,0.95)');
  glow.addColorStop(0.12, 'rgba(255,190,110,0.55)');
  glow.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - horizon, sy - horizon, horizon * 2, horizon * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(sx, sy, horizon * 0.055, 0, 7); ctx.fill();
}

/** One parallax ridge of snow peaks; nearer layers are darker and lower. */
function drawRidge(ctx, w, horizon, cam, layer) {
  const { base, amp, color, snow, shift, seed } = layer;
  const rand = seeded(seed);
  const peaks = [];
  for (let i = 0; i <= 14; i++) peaks.push(0.35 + rand() * 0.85);
  const off = ((-cam.x * shift) % (w / 7) + w / 7) % (w / 7);
  ctx.beginPath();
  ctx.moveTo(-w / 7, horizon + 4);
  for (let i = 0; i <= 16; i++) {
    const px = (i - 1) * (w / 7) + off;
    const py = horizon - base - peaks[i % peaks.length] * amp;
    ctx.lineTo(px, py);
    ctx.lineTo(px + w / 14, horizon - base * 0.35 - peaks[(i + 3) % peaks.length] * amp * 0.3);
  }
  ctx.lineTo(w + w / 7, horizon + 4);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  // Snow caps: short bright strokes just under each summit.
  ctx.fillStyle = snow;
  for (let i = 0; i <= 16; i++) {
    const px = (i - 1) * (w / 7) + off;
    const py = horizon - base - peaks[i % peaks.length] * amp;
    const cw = amp * 0.13, ch = amp * 0.15;
    ctx.beginPath();
    ctx.moveTo(px - cw, py + ch);
    ctx.lineTo(px - cw * 0.35, py + ch * 0.72);
    ctx.lineTo(px, py + ch * 0.95);
    ctx.lineTo(px + cw * 0.4, py + ch * 0.68);
    ctx.lineTo(px + cw, py + ch);
    ctx.lineTo(px, py - 1);
    ctx.closePath(); ctx.fill();
  }
}

/** Valley floor in perspective strips, far to near, with river and walls. */
function drawValleyFloor(ctx, w, h, cam) {
  const horizon = h * 0.46;
  const strips = 46;
  let prev = null;
  for (let i = strips; i >= 0; i--) {
    const dz = 24 * Math.pow(1.16, i);        // exponential depth steps
    const z = cam.z + dz;
    const s = FOCAL * (w / 1280) / dz;
    const y = horizon + cam.y * s;
    const row = { z, s, y };
    if (prev) paintStrip(ctx, w, cam, prev, row);
    prev = row;
  }
}

function paintStrip(ctx, w, cam, far, near) {
  // Snowy meadow with dawn shading that warms toward the horizon.
  const t = clamp(1 - near.s * 0.55, 0, 1);
  const meadow = mixColor([206, 219, 240], [188, 168, 200], t);
  ctx.fillStyle = meadow;
  ctx.fillRect(0, far.y, w, Math.max(1, near.y - far.y + 1));
  const edge = (row, x) => w / 2 + (x - cam.x) * row.s;
  // River ribbon following its S-curve, catching the sunrise.
  const riverHalf = near.z > 4980 ? 0 : 26;
  ctx.beginPath();
  ctx.moveTo(edge(far, riverX(far.z) - riverHalf), far.y);
  ctx.lineTo(edge(far, riverX(far.z) + riverHalf), far.y);
  ctx.lineTo(edge(near, riverX(near.z) + riverHalf), near.y);
  ctx.lineTo(edge(near, riverX(near.z) - riverHalf), near.y);
  ctx.closePath();
  ctx.fillStyle = mixColor([86, 150, 205], [240, 170, 120], t * 0.55);
  ctx.fill();
  // Valley walls: pine-dark slopes climbing away on both banks.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const inner = (row) => edge(row, riverX(row.z) + side * 150);
    const outer = (row) => edge(row, riverX(row.z) + side * 720);
    const lift = (row) => row.y - 210 * row.s;
    ctx.moveTo(inner(far), far.y);
    ctx.lineTo(outer(far), lift(far));
    ctx.lineTo(outer(near), lift(near));
    ctx.lineTo(inner(near), near.y);
    ctx.closePath();
    ctx.fillStyle = side < 0
      ? mixColor([58, 84, 96], [110, 96, 130], t)
      : mixColor([74, 96, 104], [128, 106, 134], t);
    ctx.fill();
    // Snow dusting along the upper wall.
    ctx.beginPath();
    ctx.moveTo(edge(far, riverX(far.z) + side * 430), far.y - 130 * far.s);
    ctx.lineTo(outer(far), lift(far));
    ctx.lineTo(outer(near), lift(near));
    ctx.lineTo(edge(near, riverX(near.z) + side * 430), near.y - 130 * near.s);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240,244,255,0.28)';
    ctx.fill();
  }
}

function mixColor(a, b, t) {
  const c = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Scattered pines on both banks, placed deterministically by course z. */
function drawPines(ctx, w, h, cam) {
  const base = Math.floor(cam.z / 90);
  for (let i = 42; i >= 0; i--) {
    const slot = base + i;
    const rand = seeded(slot * 7 + 13);
    for (let j = 0; j < 3; j++) {
      const z = slot * 90 + rand() * 80;
      const side = rand() < 0.5 ? -1 : 1;
      const x = riverX(z) + side * (120 + rand() * 260);
      const p = project(cam, x, terrainHeight(x, z), z, w, h);
      if (!p || p.x < -40 || p.x > w + 40) continue;
      const size = clamp(16 * p.s, 1, 90);
      ctx.fillStyle = 'rgba(30,58,52,0.92)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - size);
      ctx.lineTo(p.x - size * 0.32, p.y);
      ctx.lineTo(p.x + size * 0.32, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(245,248,255,0.8)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - size);
      ctx.lineTo(p.x - size * 0.14, p.y - size * 0.62);
      ctx.lineTo(p.x + size * 0.14, p.y - size * 0.62);
      ctx.closePath(); ctx.fill();
    }
  }
}

/** The lit runway: asphalt strip, threshold bars, edge lights, numbers. */
function drawRunway(ctx, w, h, cam, time) {
  if (cam.z > RUNWAY.z1) return;
  const corners = [
    project(cam, -RUNWAY.halfWidth, 0, RUNWAY.z1, w, h),
    project(cam, RUNWAY.halfWidth, 0, RUNWAY.z1, w, h),
    project(cam, RUNWAY.halfWidth, 0, Math.max(RUNWAY.z0, cam.z + 8), w, h),
    project(cam, -RUNWAY.halfWidth, 0, Math.max(RUNWAY.z0, cam.z + 8), w, h),
  ];
  if (corners.some((c) => !c)) return;
  ctx.beginPath();
  corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
  ctx.closePath();
  ctx.fillStyle = '#33383f'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  // Centreline dashes and threshold piano keys.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let z = RUNWAY.z0 + 60; z < RUNWAY.z1 - 40; z += 90) {
    const a = project(cam, 0, 0, z, w, h), b = project(cam, 0, 0, z + 42, w, h);
    if (!a || !b) continue;
    const hw = Math.max(1, 1.6 * a.s);
    ctx.beginPath();
    ctx.moveTo(a.x - hw, a.y); ctx.lineTo(a.x + hw, a.y);
    ctx.lineTo(b.x + hw * 0.6, b.y); ctx.lineTo(b.x - hw * 0.6, b.y);
    ctx.closePath(); ctx.fill();
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = project(cam, i * 6, 0, RUNWAY.z0 + 8, w, h);
    const b = project(cam, i * 6, 0, RUNWAY.z0 + 70, w, h);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = Math.max(1, 2.4 * a.s);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Edge lights twinkling amber, plus green threshold lights.
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 80) {
    for (const side of [-1, 1]) {
      const p = project(cam, side * (RUNWAY.halfWidth + 4), 1, z, w, h);
      if (!p) continue;
      const r = clamp(1.5 * p.s, 1, 7);
      const tw = 0.75 + 0.25 * Math.sin(time * 4 + z * 0.05);
      ctx.fillStyle = z === RUNWAY.z0 ? '#5dff8a' : `rgba(255,196,86,${tw})`;
      ctx.shadowColor = '#ffb347'; ctx.shadowBlur = r * 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  // Approach guidance: four PAPI-style lights left of the threshold.
  const papi = project(cam, -RUNWAY.halfWidth - 18, 2, RUNWAY.z0 + 30, w, h);
  if (papi) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < 2 ? '#ff5a4e' : '#ffffff';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(papi.x + i * clamp(4 * papi.s, 3, 14), papi.y, clamp(1.6 * papi.s, 1.5, 6), 0, 7);
      ctx.fill(); ctx.shadowBlur = 0;
    }
  }
}

/** Golden rings: glowing torus with a bright rim; state recolours them. */
function drawRings(ctx, w, h, cam, ringState, time, nextIdx) {
  const order = RINGS.map((r, i) => i).sort((a, b) => RINGS[b].z - RINGS[a].z);
  for (const i of order) {
    const ring = RINGS[i];
    const p = project(cam, ring.x, ring.y, ring.z, w, h);
    if (!p || p.dz > 2600) continue;
    const r = RING_RADIUS * p.s;
    if (r < 2) continue;
    const state = ringState[i];
    const pulse = i === nextIdx ? 1 + Math.sin(time * 5) * 0.03 : 1;
    const colors = {
      pending: ['#ffd34d', '#ff9d2e'],
      hit: ['#7dff9a', '#2ecc71'],
      missed: ['rgba(180,180,190,0.5)', 'rgba(140,140,150,0.4)'],
      clipped: ['#ffb04d', '#e67e22'],
    }[state];
    ctx.save();
    ctx.shadowColor = colors[0];
    ctx.shadowBlur = clamp(r * 0.35, 2, 42);
    ctx.strokeStyle = colors[1];
    ctx.lineWidth = clamp(r * 0.16, 1.5, 26);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = clamp(r * 0.09, 1, 15);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.restore();
    // Orbiting sparkles on the target ring so the eye finds it at dawn.
    if (i === nextIdx && r > 14) {
      ctx.fillStyle = '#fff6cf';
      for (let k = 0; k < 6; k++) {
        const a = time * 2.2 + k * Math.PI / 3;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, clamp(r * 0.045, 1.5, 5), 0, 7);
        ctx.fill();
      }
    }
    if (r > 26) {
      ctx.fillStyle = 'rgba(40,26,8,0.85)';
      ctx.font = `700 ${clamp(r * 0.34, 11, 34)}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), p.x, p.y - r - clamp(r * 0.3, 10, 30));
    }
  }
}

/** Soft dawn clouds drifting past at altitude, seeded by course slot. */
function drawClouds(ctx, w, h, cam, time) {
  const base = Math.floor(cam.z / 420);
  for (let i = 9; i >= 0; i--) {
    const slot = base + i;
    const rand = seeded(slot * 31 + 7);
    const z = slot * 420 + rand() * 320;
    const x = (rand() - 0.5) * 900 + Math.sin(time * 0.05 + slot) * 12;
    const y = 190 + rand() * 150;
    const p = project(cam, x, y, z, w, h);
    if (!p) continue;
    const cw = clamp(150 * p.s, 6, 460);
    ctx.fillStyle = 'rgba(255,226,214,0.5)';
    for (const [ox, oy, rr] of [[0, 0, 0.5], [-0.42, 0.08, 0.34], [0.42, 0.06, 0.38], [0.12, -0.14, 0.36]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * cw, p.y + oy * cw * 0.4, cw * rr, cw * rr * 0.34, 0, 0, 7);
      ctx.fill();
    }
  }
}

/** Draw the whole scene behind the aircraft and HUD. */
export function drawWorld(ctx, w, h, cam, ringState, time, nextIdx) {
  const horizon = h * 0.46;
  skyGradient(ctx, w, horizon);
  drawSun(ctx, w, horizon, cam);
  drawRidge(ctx, w, horizon, cam,
    { base: horizon * 0.1, amp: horizon * 0.52, color: '#8d7bb8', snow: 'rgba(255,240,235,0.9)', shift: 0.06, seed: 41 });
  drawRidge(ctx, w, horizon, cam,
    { base: horizon * 0.02, amp: horizon * 0.4, color: '#5d5f96', snow: 'rgba(255,246,240,0.95)', shift: 0.16, seed: 97 });
  drawValleyFloor(ctx, w, h, cam);
  drawRunway(ctx, w, h, cam, time);
  drawPines(ctx, w, h, cam);
  drawRings(ctx, w, h, cam, ringState, time, nextIdx);
  drawClouds(ctx, w, h, cam, time);
}

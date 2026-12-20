// hud.js — lit flight instruments over the dawn: ALT/SPD/HDG readouts, a
// compass tape, an attitude ball, fuel and hull bars, throttle, wind,
// ring tally, timer, a course minimap and the target guidance arrow.

import { RINGS, RUNWAY, COURSE_LENGTH, bearingTo } from './missions.js';
import { clamp } from './input.js';
import { roundRect } from './aircraft.js';

const PANEL = 'rgba(16,20,34,0.72)';
const INK = '#f6ead2', GOLD = '#ffd34d', DIM = 'rgba(246,234,210,0.62)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, warn) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = DIM;
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = warn ? '#ff7a5c' : INK;
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(value, x, y + 32);
  const vw = ctx.measureText(value).width;
  ctx.fillStyle = DIM;
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(unit, x + vw + 5, y + 32);
}

export function drawHud(ctx, w, h, game) {
  const p = game.plane;
  // Top-left instrument cluster: the three numbers a pilot lives by.
  panel(ctx, 18, 16, 372, 76);
  readout(ctx, 36, 42, 'ALT', String(Math.max(0, Math.round(p.y * 3.28))), 'FT',
    p.y < 26 && game.state === 'playing');
  readout(ctx, 158, 42, 'SPD', String(Math.round(p.speed)), 'KT', p.speed < 58);
  const hdg = ((Math.round(p.heading) % 360) + 360) % 360;
  readout(ctx, 278, 42, 'HDG', String(hdg).padStart(3, '0') + '°', '', false);
  drawCompassTape(ctx, w, p.heading);
  if (game.camera !== 'cockpit') {
    drawAttitudeBall(ctx, 84, h - 96, 56, p);
    drawBars(ctx, 168, h - 142, game);
  }
  drawMinimap(ctx, w - 196, 16, 178, 252, game);
  drawScoreStrip(ctx, w, h, game);
  if (game.state === 'playing') drawGuidance(ctx, w, h, game);
  if (game.message && game.messageT > 0) drawMessage(ctx, w, h, game);
}

/** Compass tape across the top centre, cardinals labelled. */
function drawCompassTape(ctx, w, heading) {
  const tw = Math.min(430, w * 0.36), x0 = w / 2 - tw / 2, y = 16;
  panel(ctx, x0, y, tw, 46);
  ctx.save();
  roundRect(ctx, x0 + 4, y + 4, tw - 8, 38, 9); ctx.clip();
  const pxPerDeg = tw / 90;
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(heading / 5) * 5 + d) % 360 + 360) % 360;
    const x = w / 2 + (deg - heading + ((heading - deg + 540) % 360) - 180 + 180
      - ((heading - deg + 540) % 360) + ((deg - heading + 540) % 360) - 180) * 0
      + d * pxPerDeg + ((Math.round(heading / 5) * 5 - heading) * pxPerDeg);
    ctx.strokeStyle = DIM; ctx.lineWidth = deg % 45 === 0 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + 34); ctx.lineTo(x, y + (deg % 45 === 0 ? 22 : 28));
    ctx.stroke();
    if (cardinals[deg]) {
      ctx.fillStyle = deg === 0 ? GOLD : INK;
      ctx.font = '700 16px Georgia, serif';
      ctx.fillText(cardinals[deg], x, y + 19);
    }
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 46); ctx.lineTo(w / 2 + 7, y + 46);
  ctx.lineTo(w / 2, y + 56); ctx.closePath(); ctx.fill();
}

/** Attitude ball: sky/ground split that rolls and pitches with the plane. */
function drawAttitudeBall(ctx, cx, cy, r, p) {
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,90,0.55)'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#101423';
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank * 0.8);
  const pitchPx = p.pitch * r * 0.55;
  ctx.fillStyle = '#4d7fa8'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(246,234,210,0.6)'; ctx.lineWidth = 1.5;
  for (const d of [-0.45, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, pitchPx + d * r); ctx.lineTo(r * 0.34, pitchPx + d * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol over the ball.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx, cy + r * 0.14); ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7); ctx.stroke();
}

/** Fuel, hull and throttle bars — the two resources that force decisions. */
function drawBars(ctx, x, y, game) {
  const p = game.plane;
  panel(ctx, x, y, 228, 126);
  const rows = [
    ['FUEL', p.fuel / 100, p.fuel < 22 ? '#ff7a5c' : '#ffb36b'],
    ['HULL', p.hull / 100, p.hull < 35 ? '#ff7a5c' : '#7dff9a'],
    ['THR', p.throttle, GOLD],
  ];
  rows.forEach(([label, frac, color], i) => {
    const ry = y + 18 + i * 36;
    ctx.fillStyle = DIM; ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 16, ry + 12);
    ctx.fillStyle = 'rgba(246,234,210,0.16)';
    roundRect(ctx, x + 66, ry, 118, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.01) { roundRect(ctx, x + 66, ry, 118 * clamp(frac, 0, 1), 13, 6); ctx.fill(); }
    ctx.fillStyle = INK; ctx.font = '700 14px Georgia, serif';
    ctx.fillText(label === 'THR' ? `${Math.round(frac * 100)}%` : String(Math.round(frac * 100)),
      x + 192, ry + 12);
  });
  // Wind readout with a gust arrow.
  ctx.fillStyle = DIM; ctx.font = '700 13px Georgia, serif';
  ctx.fillText('WIND', x + 16, y + 116);
  ctx.fillStyle = Math.abs(game.wind) > 9 ? '#ffb36b' : INK;
  ctx.font = '700 15px Georgia, serif';
  const arrow = game.wind > 1 ? '→' : game.wind < -1 ? '←' : '·';
  ctx.fillText(`${arrow} ${Math.abs(Math.round(game.wind))} KT`, x + 66, y + 116);
  ctx.fillStyle = DIM; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(game.audio.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', x + 214, y + 116);
}

/** Course minimap: valley ribbon, rings, runway and the plane marker. */
function drawMinimap(ctx, x, y, w, h, game) {
  panel(ctx, x, y, w, h);
  ctx.fillStyle = DIM; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('DAWN COURSE', x + 14, y + 22);
  const mapY = (z) => y + h - 18 - (z / COURSE_LENGTH) * (h - 58);
  const mapX = (wx) => x + w / 2 + clamp(wx, -340, 340) / 340 * (w / 2 - 18);
  // River ribbon down the middle.
  ctx.strokeStyle = 'rgba(110,170,220,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let z = 0; z <= COURSE_LENGTH; z += 200) {
    const rx = mapX(Math.sin(z * 0.0011) * 90 + Math.sin(z * 0.00037) * 60);
    if (z === 0) ctx.moveTo(rx, mapY(z)); else ctx.lineTo(rx, mapY(z));
  }
  ctx.stroke();
  // Runway block at the far end.
  ctx.fillStyle = '#3a4048';
  ctx.fillRect(mapX(0) - 7, mapY(RUNWAY.z1), 14, mapY(RUNWAY.z0) - mapY(RUNWAY.z1));
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
  ctx.strokeRect(mapX(0) - 7, mapY(RUNWAY.z1), 14, mapY(RUNWAY.z0) - mapY(RUNWAY.z1));
  RINGS.forEach((ring, i) => {
    const state = game.ringState[i];
    ctx.strokeStyle = state === 'hit' ? '#7dff9a'
      : state === 'pending' ? GOLD : 'rgba(190,190,200,0.55)';
    ctx.lineWidth = i === game.nextIdx ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), i === game.nextIdx ? 8 : 6, 0, 7);
    ctx.stroke();
    ctx.fillStyle = DIM; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), mapX(ring.x), mapY(ring.z) + 3.5);
  });
  // Plane marker, nose up-course, tilted by bank.
  const px = mapX(game.plane.x), py = mapY(clamp(game.plane.z, 0, COURSE_LENGTH));
  ctx.save();
  ctx.translate(px, py); ctx.rotate(game.plane.bank * 0.7);
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = DIM; ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('RWY', mapX(0) + 12, mapY(RUNWAY.z0) + 4);
}

/** Rings tally, clock and score along the bottom centre. */
function drawScoreStrip(ctx, w, h, game) {
  const bw = 430, x = w / 2 - bw / 2, y = game.camera === 'cockpit' ? h * 0.665 : h - 58;
  panel(ctx, x, y, bw, 44);
  ctx.textAlign = 'center';
  const mm = Math.floor(game.seconds / 60), ss = Math.floor(game.seconds % 60);
  ctx.fillStyle = INK; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`RINGS ${game.ringsHit} / ${RINGS.length}`, x + 92, y + 29);
  ctx.fillStyle = GOLD;
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, x + bw / 2, y + 29);
  ctx.fillStyle = INK;
  ctx.fillText(`SCORE ${game.score}`, x + bw - 92, y + 29);
  // Ring pips.
  RINGS.forEach((_, i) => {
    const state = game.ringState[i];
    ctx.fillStyle = state === 'hit' ? '#7dff9a'
      : state === 'clipped' ? '#ffb04d'
      : state === 'missed' ? 'rgba(190,190,200,0.4)' : 'rgba(255,211,77,0.35)';
    ctx.beginPath();
    ctx.arc(x + bw / 2 - 63 + i * 18, y + 12, 5, 0, 7);
    ctx.fill();
  });
}

/** Arrow + distance to the next ring, or to the runway on final. */
function drawGuidance(ctx, w, h, game) {
  const target = game.nextIdx !== null
    ? RINGS[game.nextIdx] : { x: 0, y: 0, z: RUNWAY.z0 };
  const label = game.nextIdx !== null ? `RING ${game.nextIdx + 1}` : 'RUNWAY';
  const dist = Math.max(0, Math.round(target.z - game.plane.z));
  const rel = ((bearingTo(game.plane, target) - game.plane.heading + 540) % 360) - 180;
  const cx = w / 2, cy = 96;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel * Math.PI / 180);
  ctx.fillStyle = GOLD;
  ctx.shadowColor = 'rgba(255,190,90,0.8)'; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(10, 9); ctx.lineTo(0, 3); ctx.lineTo(-10, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = INK; ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(10,12,24,0.8)'; ctx.shadowBlur = 6;
  ctx.fillText(`${label} · ${dist} M`, cx, cy + 38);
  ctx.shadowBlur = 0;
  if (game.plane.speed < 58) {
    ctx.fillStyle = '#ff7a5c'; ctx.font = '700 24px Georgia, serif';
    ctx.fillText('⚠ STALL — NOSE DOWN / THROTTLE UP', cx, h * 0.3);
  }
}

function drawMessage(ctx, w, h, game) {
  ctx.save();
  ctx.globalAlpha = clamp(game.messageT, 0, 1);
  ctx.fillStyle = game.messageColor || GOLD;
  ctx.font = '700 34px Georgia, serif'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(10,12,24,0.85)'; ctx.shadowBlur = 10;
  ctx.fillText(game.message, w / 2, h * 0.24);
  ctx.restore();
}

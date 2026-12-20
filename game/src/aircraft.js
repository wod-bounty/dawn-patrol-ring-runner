// aircraft.js — the little red dawn-patrol plane, drawn from behind and
// slightly above (chase view) or over the nose (cockpit view). Wings,
// tailplane, fin, canopy, exhausts, fixed gear and a spinning prop disc
// are all vector shapes that bank and pitch with the flight model.

import { clamp } from './input.js';

/**
 * Chase view: plane centred low in frame, rolled by bank, nose rising
 * and falling with pitch. `scale` lets the cockpit shot sit closer.
 */
export function drawAircraftChase(ctx, w, h, plane, time, scale = 1) {
  const cx = w / 2 + plane.bank * w * 0.035;
  const cy = h * 0.685 - plane.pitch * h * 0.045
    + Math.sin(time * 7) * 1.6;                       // engine tremble
  const u = Math.min(w, h) * 0.00108 * scale;          // one design unit
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.62);
  // Soft shadow blob far below sells the altitude.
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(30,36,70,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + plane.bank * 60, h * 0.94,
    120 * scale * clamp(1 - plane.y / 420, 0.25, 1), 13 * scale, 0, 0, 7);
  ctx.fill();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.62);
  ctx.scale(u, u);

  const red = '#c1272d', darkRed = '#8e1b20', cream = '#f6ead2';
  // Main wing: broad, slightly swept, cream tips and roundels.
  wing(ctx, -215, 26, red, darkRed);
  wing(ctx, 215, 26, red, darkRed);
  for (const s of [-1, 1]) {
    ctx.fillStyle = cream;
    roundRect(ctx, s > 0 ? 168 : -214, 8, 46, 30, 12); ctx.fill();
    ctx.fillStyle = '#274b8f';
    ctx.beginPath(); ctx.arc(s * 128, 23, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2f5ff';
    ctx.beginPath(); ctx.arc(s * 128, 23, 11, 0, 7); ctx.fill();
    ctx.fillStyle = red;
    ctx.beginPath(); ctx.arc(s * 128, 23, 5.5, 0, 7); ctx.fill();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(70,10,14,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s * 66, 34); ctx.lineTo(s * 200, 30); ctx.stroke();
  }
  // Tailplane and fin, nearer the camera so drawn larger and lower.
  ctx.fillStyle = darkRed;
  ctx.beginPath();
  ctx.moveTo(-96, 96); ctx.lineTo(-30, 78); ctx.lineTo(30, 78); ctx.lineTo(96, 96);
  ctx.lineTo(84, 116); ctx.lineTo(-84, 116); ctx.closePath(); ctx.fill();
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.moveTo(-9, 118); ctx.lineTo(-7, 34); ctx.quadraticCurveTo(0, 16, 10, 34);
  ctx.lineTo(12, 118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cream;
  ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('7', 1, 84);
  // Fuselage tapering to the nose, with a cream cheatline.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, darkRed); body.addColorStop(0.5, '#e0483f');
  body.addColorStop(1, darkRed);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, 118);
  ctx.quadraticCurveTo(-36, 40, -30, -34);
  ctx.quadraticCurveTo(-24, -92, 0, -104);
  ctx.quadraticCurveTo(24, -92, 30, -34);
  ctx.quadraticCurveTo(36, 40, 17, 118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = cream;
  ctx.fillRect(-31, -16, 62, 9);
  // Canopy glass with a dawn glint, pilot silhouette inside.
  const glass = ctx.createLinearGradient(-20, -70, 22, -18);
  glass.addColorStop(0, '#bfe3f2'); glass.addColorStop(0.45, '#4d7fa8');
  glass.addColorStop(1, '#22364f');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -42, 21, 34, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(28,26,34,0.85)';
  ctx.beginPath(); ctx.arc(0, -34, 10, 0, 7); ctx.fill();       // helmet
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-8, -58, 6, 13, 0.4, 0, 7); ctx.fill();
  // Exhaust stubs and fixed landing gear with spats.
  ctx.fillStyle = '#4a423c';
  ctx.fillRect(-40, -52, 12, 26); ctx.fillRect(28, -52, 12, 26);
  for (const s of [-1, 1]) {
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(s * 26, 30); ctx.lineTo(s * 62, 78); ctx.stroke();
    ctx.fillStyle = darkRed;
    ctx.beginPath(); ctx.ellipse(s * 66, 86, 15, 24, s * 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = '#22242a';
    ctx.beginPath(); ctx.ellipse(s * 66, 104, 12, 10, 0, 0, 7); ctx.fill();
  }
  // Propeller: translucent disc plus two blurred blades, spinning fast.
  ctx.save();
  ctx.translate(0, -108);
  ctx.fillStyle = 'rgba(240,238,230,0.13)';
  ctx.beginPath(); ctx.ellipse(0, 0, 104, 20, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(250,246,235,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 104, 20, 0, 0, 7); ctx.stroke();
  const a = time * 46;
  ctx.rotate(Math.sin(a) * 0.16);
  ctx.fillStyle = 'rgba(52,38,28,0.78)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 56, Math.sin(a + (s > 0 ? 0 : Math.PI)) * 7, 52, 8, s * 0.1, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function wing(ctx, tipX, rootY, red, darkRed) {
  const s = Math.sign(tipX);
  const g = ctx.createLinearGradient(0, rootY - 26, 0, rootY + 30);
  g.addColorStop(0, '#d63a34'); g.addColorStop(1, darkRed);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(s * 18, rootY - 24);
  ctx.lineTo(tipX, rootY - 12);
  ctx.quadraticCurveTo(tipX + s * 10, rootY + 6, tipX - s * 8, rootY + 16);
  ctx.lineTo(s * 20, rootY + 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = red; ctx.lineWidth = 2; ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Cockpit view: nose and prop ahead, canopy frame around the edges and a
 * wooden instrument panel with six lit gauges along the bottom. The HUD
 * still carries the precise numbers; these dials sell the seat.
 */
export function drawCockpit(ctx, w, h, plane, time) {
  const cx = w / 2, horizonY = h * 0.46;
  ctx.save();
  ctx.translate(cx, horizonY + h * 0.16);
  ctx.rotate(plane.bank * 0.35);
  // Engine cowling sweeping to the prop hub.
  const cowl = ctx.createLinearGradient(-w * 0.16, 0, w * 0.16, 0);
  cowl.addColorStop(0, '#8e1b20'); cowl.addColorStop(0.5, '#d63a34');
  cowl.addColorStop(1, '#8e1b20');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(-w * 0.115, h * 0.3);
  ctx.quadraticCurveTo(-w * 0.07, -h * 0.05, -w * 0.028, -h * 0.13);
  ctx.lineTo(w * 0.028, -h * 0.13);
  ctx.quadraticCurveTo(w * 0.07, -h * 0.05, w * 0.115, h * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6ead2';
  ctx.fillRect(-w * 0.06, h * 0.055, w * 0.12, h * 0.016);
  // Prop disc ahead of the nose.
  ctx.translate(0, -h * 0.145);
  ctx.fillStyle = 'rgba(240,238,230,0.12)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.135, h * 0.04, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(250,246,235,0.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.135, h * 0.04, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.arc(0, 0, h * 0.02, 0, 7); ctx.fill();
  ctx.restore();
  // Canopy frame pillars.
  ctx.fillStyle = 'rgba(38,30,28,0.92)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * w * 0.5, 0);
    ctx.lineTo(cx + s * w * 0.465, 0);
    ctx.lineTo(cx + s * w * 0.385, h * 0.72);
    ctx.lineTo(cx + s * w * 0.455, h * 0.72);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, w, h * 0.035);
  // Instrument panel: dark wood, brass-rimmed gauges, warm backlight.
  const panelY = h * 0.74;
  const wood = ctx.createLinearGradient(0, panelY, 0, h);
  wood.addColorStop(0, '#4b3220'); wood.addColorStop(1, '#2c1c11');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, panelY + h * 0.06);
  ctx.quadraticCurveTo(cx, panelY - h * 0.05, w, panelY + h * 0.06);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 3; ctx.stroke();
  const gauges = [
    ['ALT', plane.y / 300], ['SPD', plane.speed / 150],
    ['HDG', ((plane.heading % 360) + 360) % 360 / 360],
    ['RPM', plane.throttle], ['FUEL', plane.fuel / 100],
    ['OIL', 0.62 + Math.sin(time * 2) * 0.03],
  ];
  gauges.forEach(([label, frac], i) => {
    const gx = w * (0.2 + i * 0.12), gy = h * 0.885, gr = h * 0.062;
    ctx.fillStyle = '#171a20';
    ctx.shadowColor = 'rgba(255,190,90,0.8)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(246,234,210,0.75)'; ctx.lineWidth = 2;
    for (let t = 0; t <= 8; t++) {
      const a = Math.PI * 0.75 + t * Math.PI * 1.5 / 8;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * gr * 0.78, gy + Math.sin(a) * gr * 0.78);
      ctx.lineTo(gx + Math.cos(a) * gr * 0.92, gy + Math.sin(a) * gr * 0.92);
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * gr * 0.8, gy + Math.sin(na) * gr * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#f6ead2';
    ctx.font = `700 ${Math.round(h * 0.02)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, gx, gy + gr * 0.55);
  });
  // Control stick between the pilot's knees.
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = h * 0.016; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, h);
  ctx.lineTo(cx + plane.bank * w * 0.03, h * 0.9 - plane.pitch * h * 0.02);
  ctx.stroke();
  ctx.fillStyle = '#171a20';
  ctx.beginPath();
  ctx.arc(cx + plane.bank * w * 0.03, h * 0.9 - plane.pitch * h * 0.02, h * 0.018, 0, 7);
  ctx.fill();
}

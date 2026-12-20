// main.js — Dawn Patrol: Ring Runner. Game state, flight model and the
// main loop. Fly the red plane through eight golden rings down a snowy
// dawn valley, mind fuel, hull, wind and stall speed, then land on the
// lit runway. Pure Canvas 2D, no libraries, no network.

import { RINGS, RING_RADIUS, RUNWAY, nextRing, gradeFlight } from './missions.js';
import { drawWorld, terrainHeight } from './world.js';
import { drawAircraftChase, drawCockpit, roundRect } from './aircraft.js';
import { drawHud } from './hud.js';
import { FlightInput, clamp, lerp } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 800, DPR = 1;

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // cover | cockpit | valley | landing

const game = {
  state: 'menu',           // menu | playing | paused | crashed | landed
  camera: 'chase',         // chase | cockpit
  plane: null,
  ringState: RINGS.map(() => 'pending'),
  ringsHit: 0, score: 0, seconds: 0, wind: 0,
  message: '', messageT: 0, messageColor: '#ffd34d',
  nextIdx: 0, endTitle: '', endLines: [], grade: null,
  audio: new FlightAudio(),
  shake: 0, stallBeep: 0,
};

function freshPlane() {
  return {
    x: 0, y: 105, z: 0, vx: 0, vy: 0,
    speed: 92, throttle: 0.62, bank: 0, pitch: 0,
    heading: 0, fuel: 100, hull: 100,
  };
}

function resetFlight() {
  game.plane = freshPlane();
  game.ringState = RINGS.map(() => 'pending');
  game.ringsHit = 0; game.score = 0; game.seconds = 0;
  game.message = ''; game.messageT = 0; game.shake = 0;
  game.nextIdx = 0; game.grade = null;
}
resetFlight();

function say(text, color = '#ffd34d') {
  game.message = text; game.messageColor = color; game.messageT = 2.4;
  statusEl.textContent = text;
}

const input = new FlightInput(canvas, (action) => {
  if (SHOT) return;
  game.audio.ensureStarted();
  if (action === 'mute') {
    game.audio.setMuted(!game.audio.muted);
    say(game.audio.muted ? 'SOUND OFF' : 'SOUND ON');
  } else if (action === 'camera') {
    game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
    say(game.camera === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW');
  } else if (action === 'pause') {
    if (game.state === 'playing') { game.state = 'paused'; say('PAUSED'); }
    else if (game.state === 'paused') game.state = 'playing';
  } else if (action === 'restart') {
    resetFlight(); game.state = 'playing'; say('DAWN PATROL — GO!');
  } else if (action === 'start') {
    if (game.state === 'menu' || game.state === 'crashed' || game.state === 'landed') {
      resetFlight(); game.state = 'playing'; say('THROUGH THE GOLDEN RINGS!');
    } else if (game.state === 'paused') game.state = 'playing';
  }
});

/** One physics step: controls, wind gusts, fuel burn, ring and ground. */
function stepFlight(dt) {
  const p = game.plane;
  const c = input.read();
  game.seconds += dt;
  // Gusting crosswind: layered sines make banks of rough air down-valley.
  game.wind = Math.sin(game.seconds * 0.35 + p.z * 0.0016) * 7
    + Math.sin(game.seconds * 1.7) * 3.5;
  p.throttle = clamp(p.throttle + c.throttle * dt * 0.55, 0, 1);
  const targetBank = c.roll;
  p.bank = lerp(p.bank, targetBank, 1 - Math.exp(-dt * 4.2));
  p.pitch = lerp(p.pitch, c.pitch, 1 - Math.exp(-dt * 3.4));
  // Airspeed: engine pulls toward throttle speed, climbing bleeds it.
  const cruise = 34 + p.throttle * 108;
  p.speed += (cruise - p.speed) * dt * 0.45 - p.pitch * dt * 13;
  p.speed = clamp(p.speed, 26, 152);
  const stalled = p.speed < 58;
  if (stalled) {
    game.stallBeep -= dt;
    if (game.stallBeep <= 0) { game.audio.stallWarning(); game.stallBeep = 0.55; }
  }
  // Motion: bank slides the plane sideways, pitch climbs or sinks.
  const forward = p.speed * 0.62;                    // kt -> m/s-ish pace
  const prevZ = p.z;
  p.z += forward * dt;
  p.vx = lerp(p.vx, p.bank * 46 + game.wind * 0.9, 1 - Math.exp(-dt * 2.6));
  p.x = clamp(p.x + p.vx * dt, -520, 520);
  const lift = stalled ? -16 : p.pitch * 26 - Math.abs(p.bank) * 5;
  p.vy = lerp(p.vy, lift, 1 - Math.exp(-dt * 2.8));
  p.y += p.vy * dt;
  if (p.y > 330) { p.y = 330; p.vy = Math.min(p.vy, 0); }
  p.heading = clamp(p.vx * 0.55, -42, 42);
  // Fuel: full throttle drinks, gliding sips — the pacing decision.
  p.fuel = Math.max(0, p.fuel - dt * (0.32 + p.throttle * 1.05));
  if (p.fuel <= 0) {
    p.throttle = 0;
    if (!game.fuelWarned) { say('FUEL EMPTY — GLIDE FOR THE RUNWAY!', '#ff7a5c'); game.fuelWarned = true; }
  }
  checkRings(prevZ);
  game.nextIdx = nextRing(p.z, game.ringState);
  checkGround();
  game.audio.update(p.throttle, p.speed, true);
}

/** Ring crossings: clean centre, rim clip (hull damage) or a clean miss. */
function checkRings(prevZ) {
  const p = game.plane;
  RINGS.forEach((ring, i) => {
    if (game.ringState[i] !== 'pending') return;
    if (prevZ < ring.z && p.z >= ring.z) {
      const dist = Math.hypot(p.x - ring.x, p.y - ring.y);
      if (dist <= RING_RADIUS * 0.72) {
        game.ringState[i] = 'hit';
        game.ringsHit++;
        const bonus = Math.round((1 - dist / RING_RADIUS) * 400);
        game.score += 600 + bonus;
        say(dist < 7 ? `RING ${i + 1} — DEAD CENTRE! +${600 + bonus}` : `RING ${i + 1} CLEAN! +${600 + bonus}`, '#7dff9a');
        game.audio.ringChime(game.ringsHit);
      } else if (dist <= RING_RADIUS * 1.18) {
        game.ringState[i] = 'clipped';
        game.ringsHit++;
        p.hull = Math.max(0, p.hull - 16);
        game.score += 250;
        game.shake = 0.55;
        say(`RING ${i + 1} CLIPPED — HULL ${Math.round(p.hull)}`, '#ffb04d');
        game.audio.thud();
        if (p.hull <= 0) crash('The clipped ring tore the wing off.');
      } else {
        game.ringState[i] = 'missed';
        say(`RING ${i + 1} MISSED`, '#c9c9d4');
        game.audio.missBuzz();
      }
    }
  });
}

/** Terrain, water and runway contact: landing, scrape or crash. */
function checkGround() {
  if (game.state !== 'playing') return;
  const p = game.plane;
  const ground = terrainHeight(p.x, p.z);
  const onRunway = p.z >= RUNWAY.z0 && p.z <= RUNWAY.z1
    && Math.abs(p.x) <= RUNWAY.halfWidth;
  if (onRunway && p.y <= 3.2) {
    if (p.vy < -13 || Math.abs(p.bank) > 0.55 || p.speed > 128) {
      crash(p.vy < -13 ? 'You slammed into the runway too hard.'
        : Math.abs(p.bank) > 0.55 ? 'A wingtip caught the runway.'
        : 'Too fast — you ran out of runway.');
    } else {
      land();
    }
    return;
  }
  if (p.z > RUNWAY.z1 + 60 && p.y < 60) {
    crash('You overshot the runway into the far hills.');
    return;
  }
  if (p.y <= ground + 2.5) {
    if (onRunway || (ground < 4 && p.vy > -9 && p.speed < 105)) {
      crash(onRunway ? 'Down, but not in one piece.'
        : 'You belly-landed in the snow short of the runway.');
    } else {
      crash(ground > 40 ? 'You flew into the snowy valley wall.'
        : 'You ditched in the icy river.');
    }
  }
}

function crash(reason) {
  if (game.state !== 'playing') return;
  game.state = 'crashed';
  game.shake = 1;
  game.endTitle = 'DOWN IN THE VALLEY';
  game.endLines = [reason,
    `Rings ${game.ringsHit} of ${RINGS.length} · Score ${game.score}`,
    'Press R or Enter to fly the dawn patrol again.'];
  game.audio.thud(); game.audio.crashSting();
  game.audio.update(0, 0, false);
  statusEl.textContent = `Crashed. ${reason}`;
}

function land() {
  game.state = 'landed';
  const p = game.plane;
  const gentle = p.vy > -5;
  game.score += 1200 + (gentle ? 500 : 0) + Math.round(p.fuel * 4 + p.hull * 4);
  game.grade = gradeFlight({
    ringsHit: game.ringsHit, seconds: game.seconds,
    fuel: p.fuel, hull: p.hull, landed: true,
  });
  game.endTitle = game.ringsHit === RINGS.length
    ? 'PERFECT DAWN PATROL!' : 'WHEELS DOWN — WELCOME HOME';
  game.endLines = [
    `${gentle ? 'A greaser of a landing' : 'A firm arrival'} · Rings ${game.ringsHit}/${RINGS.length}`,
    `Time ${game.seconds.toFixed(1)}s · Fuel ${Math.round(p.fuel)} · Hull ${Math.round(p.hull)}`,
    `Final score ${game.score} · Grade ${game.grade.grade}`,
    'Press R or Enter to fly again for a better grade.'];
  say('LANDED!', '#7dff9a');
  game.audio.landingFanfare();
  game.audio.update(0, 0, false);
  statusEl.textContent = `Landed. Score ${game.score}, grade ${game.grade.grade}.`;
}

/** Title, pause and end-of-flight overlays over the live valley. */
function drawOverlay() {
  if (game.state === 'playing') return;
  ctx.fillStyle = 'rgba(14,18,36,0.44)';
  ctx.fillRect(0, 0, W, H);
  const bw = Math.min(680, W * 0.88), bx = W / 2 - bw / 2;
  const bh = game.state === 'menu' ? 430 : 330, by = H / 2 - bh / 2;
  ctx.fillStyle = 'rgba(16,20,38,0.88)';
  roundRect(ctx, bx, by, bw, bh, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  if (game.state === 'menu') {
    ctx.fillStyle = '#ffd34d';
    ctx.font = '700 54px Georgia, serif';
    ctx.fillText('DAWN PATROL', W / 2, by + 78);
    ctx.fillStyle = '#f6ead2';
    ctx.font = 'italic 700 30px Georgia, serif';
    ctx.fillText('— Ring Runner —', W / 2, by + 122);
    ctx.font = '19px Georgia, serif';
    const lines = [
      'First light over the snow valley. Thread all eight golden',
      'rings, watch fuel, hull and the gusting crosswind —',
      'then grease her onto the lit runway.',
      '',
      '← → / A D  bank      ↑ ↓  pitch      W / S  throttle',
      'Mouse steers · C cockpit · P pause · M sound · R restart',
      'Slow below 58 kt and she stalls. Clip a ring and it bites.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, by + 172 + i * 30));
    ctx.fillStyle = '#7dff9a';
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText('Press ENTER or click to take off', W / 2, by + bh - 34);
  } else if (game.state === 'paused') {
    ctx.fillStyle = '#ffd34d'; ctx.font = '700 44px Georgia, serif';
    ctx.fillText('PAUSED', W / 2, by + 90);
    ctx.fillStyle = '#f6ead2'; ctx.font = '20px Georgia, serif';
    ctx.fillText('The dawn waits for no pilot — except now.', W / 2, by + 140);
    ctx.fillText('P or Enter to resume · R to restart', W / 2, by + 190);
    ctx.fillText('← → bank · ↑ ↓ pitch · W/S throttle · C camera · M sound', W / 2, by + 236);
  } else {
    ctx.fillStyle = game.state === 'landed' ? '#7dff9a' : '#ff7a5c';
    ctx.font = '700 40px Georgia, serif';
    ctx.fillText(game.endTitle, W / 2, by + 84);
    ctx.fillStyle = '#f6ead2'; ctx.font = '21px Georgia, serif';
    game.endLines.forEach((line, i) => ctx.fillText(line, W / 2, by + 150 + i * 40));
  }
}

/**
 * Screenshot presets (?shot=cover|cockpit|valley|landing): pose the plane
 * mid-flight at a photogenic moment and hold it there, so the store
 * screenshots are honest renders of the real game.
 */
function applyShotPreset(name) {
  resetFlight();
  game.state = 'playing';
  const p = game.plane;
  if (name === 'cover') {
    Object.assign(p, { x: -6, y: 100, z: 385, speed: 104, throttle: 0.78, bank: -0.28, pitch: 0.12, heading: -6, fuel: 88, hull: 100 });
    game.seconds = 14; game.score = 0;
    say('THROUGH THE GOLDEN RINGS!');
  } else if (name === 'cockpit') {
    game.camera = 'cockpit';
    Object.assign(p, { x: -38, y: 92, z: 930, speed: 98, throttle: 0.72, bank: 0.34, pitch: 0.05, heading: 9, fuel: 79, hull: 100 });
    game.ringState[0] = 'hit'; game.ringsHit = 1; game.score = 940; game.seconds = 31;
    say('RING 1 CLEAN! +940', '#7dff9a');
  } else if (name === 'valley') {
    Object.assign(p, { x: -18, y: 78, z: 2160, speed: 112, throttle: 0.84, bank: 0.46, pitch: -0.08, heading: 14, fuel: 64, hull: 84 });
    game.ringState = ['hit', 'hit', 'hit', 'pending', 'pending', 'pending', 'pending', 'pending'];
    game.ringsHit = 3; game.score = 2870; game.seconds = 68;
    say('RING 3 — DEAD CENTRE! +1000', '#7dff9a');
  } else if (name === 'landing') {
    Object.assign(p, { x: 3, y: 27, z: 5130, speed: 73, throttle: 0.34, bank: -0.1, pitch: -0.22, heading: -2, fuel: 31, hull: 84 });
    game.ringState = ['hit', 'hit', 'hit', 'hit', 'hit', 'clipped', 'hit', 'hit'];
    game.ringsHit = 8; game.score = 7640; game.seconds = 126;
    say('FINAL APPROACH — RUNWAY AHEAD', '#ffd34d');
  }
  game.nextIdx = nextRing(p.z, game.ringState);
  game.wind = name === 'valley' ? 11 : 5;
}
if (SHOT) applyShotPreset(SHOT);

let lastT = performance.now();
let menuDrift = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const time = now / 1000;
  if (!SHOT) {
    if (game.state === 'playing') stepFlight(dt);
    else if (game.state === 'menu') {
      // Attract mode: drift down the valley behind the title card.
      menuDrift += dt * 34;
      const p = game.plane;
      p.z = 200 + (menuDrift % 4200);
      p.x = Math.sin(menuDrift * 0.0016) * 55;
      p.y = 108 + Math.sin(menuDrift * 0.004) * 16;
      p.bank = Math.cos(menuDrift * 0.0016) * 0.35;
      p.pitch = Math.cos(menuDrift * 0.004) * 0.14;
      p.speed = 96; p.throttle = 0.7; p.heading = p.bank * 22;
      game.nextIdx = nextRing(p.z, game.ringState);
    }
    if (game.messageT > 0) game.messageT -= dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 1.6);
  } else if (game.messageT > 0) {
    game.messageT = Math.max(game.messageT, 1.6); // hold the caption for the shot
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (game.shake > 0 && !SHOT) {
    ctx.translate((Math.random() - 0.5) * game.shake * 16,
      (Math.random() - 0.5) * game.shake * 12);
  }
  const cam = { x: game.plane.x, y: game.plane.y, z: game.plane.z };
  drawWorld(ctx, W, H, cam, game.ringState, SHOT ? 8.4 : time, game.nextIdx);
  if (game.state !== 'crashed') {
    if (game.camera === 'cockpit') drawCockpit(ctx, W, H, game.plane, SHOT ? 8.4 : time);
    else drawAircraftChase(ctx, W, H, game.plane, SHOT ? 8.4 : time, 1);
  }
  drawHud(ctx, W, H, game);
  drawOverlay();
}
requestAnimationFrame(frame);

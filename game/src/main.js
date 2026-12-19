// WINGSPAN: roll sideways or clip the canyon.
// Flight model and state machine. You fly a fixed canyon course of twelve
// slots, each narrower than your wingspan, rolling the wing to match each
// slot's angle and steering the centre through it; clearance metres score,
// clips cost hull, boost costs fuel, and the run ends with a landing on the
// valley runway. Rendering lives in terrain/gates/plane/hud; this file
// owns time, decisions and consequences.
import { VIEW_W, VIEW_H, PX_PER_M, WING_HALF_M, GATE_COUNT, HULL_MAX, FUEL_MAX, clamp, deg, WARN, AMBER, TEAL } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { buildCourse, evaluateCrossing, drawGate, drawClearanceLabels } from './gates.js';
import { drawBackdrop, drawRunway, drawGustStreaks, drawSpeedLines, drawForeground, drawPlaneShadow, drawVignette } from './terrain.js';
import { drawPlane } from './plane.js';
import { drawHud, drawTitle, drawEnd, drawPauseHelp } from './hud.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function loadBest() {
  try { return Number(localStorage.getItem('wingspan-best')) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('wingspan-best', String(v)); } catch { /* private mode */ }
}

const state = {
  mode: 'title', help: false, time: 0, frozen: Boolean(shot),
  course: buildCourse(), gateIndex: 0, gateDist: 300, phase: 'gates',
  px: 0, py: 0.4, roll: 90, rollVel: 0, throttle: 0.62, boost: false,
  speedKt: 110, alt: 1240, heading: 42, fuel: FUEL_MAX, hull: HULL_MAX,
  score: 0, best: loadBest(), passed: 0, clips: 0, streak: 0,
  runwayDist: 850, palette: 'day', banner: '', bannerT: 0, bannerColour: AMBER,
  particles: [], floaters: [], shake: 0, gustActive: false, rating: '',
  stallT: 0, muted: false,
};

function banner(text, colour = AMBER, seconds = 2.4) {
  state.banner = text;
  state.bannerColour = colour;
  state.bannerT = seconds;
}

function startRun() {
  state.course = buildCourse();
  Object.assign(state, {
    mode: 'play', help: false, gateIndex: 0, gateDist: 290, phase: 'gates',
    px: 0, py: 0, roll: 0, rollVel: 0, throttle: 0.62, boost: false,
    fuel: FUEL_MAX, hull: HULL_MAX, score: 0, passed: 0, clips: 0, streak: 0,
    runwayDist: 850, palette: 'day', particles: [], floaters: [], shake: 0,
    gustActive: false, rating: '', stallT: 0,
  });
  banner('SLOT 1 — ROLL KNIFE-EDGE', TEAL, 2.8);
  audio.unlock();
  audio.click();
}

function endRun(won, rating) {
  state.mode = won ? 'win' : 'loss';
  state.rating = rating;
  if (state.score > state.best) { state.best = state.score; saveBest(state.best); }
  audio.engine(0, false, false);
  audio.touchdown(won);
}

const input = createInput(canvas, VIEW_W, VIEW_H, {
  onInteract: () => audio.unlock(),
  onPointer: () => {
    if (state.mode === 'title' || state.mode === 'win' || state.mode === 'loss') startRun();
  },
  onKey: (k) => {
    if (k === 'enter' || k === ' ') {
      if (state.mode !== 'play' && state.mode !== 'pause') startRun();
    } else if (k === 'p' || k === 'escape') {
      if (state.mode === 'play') state.mode = 'pause';
      else if (state.mode === 'pause') { state.mode = 'play'; state.help = false; }
    } else if (k === 'h') {
      if (state.mode === 'play') { state.mode = 'pause'; state.help = true; }
      else if (state.mode === 'pause') { state.mode = 'play'; state.help = false; }
    } else if (k === 'r') {
      if (state.mode === 'play' || state.mode === 'pause' || state.mode === 'win' || state.mode === 'loss') startRun();
    } else if (k === 'm') {
      state.muted = audio.toggleMute();
    }
  },
});

function planeScreen() {
  return { x: VIEW_W / 2 + state.px * PX_PER_M, y: VIEW_H / 2 + state.py * PX_PER_M };
}

function spawnSparks(x, y, colour, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 260;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      t: 0.5 + Math.random() * 0.5, colour, r: 2 + Math.random() * 3,
    });
  }
}

function crossGate(gate) {
  const verdict = evaluateCrossing(state, gate);
  const c = planeScreen();
  if (verdict.clipped) {
    state.hull -= 1;
    state.clips += 1;
    state.streak = 0;
    state.shake = 16;
    const sign = verdict.clipTip === 0 ? 1 : -1;
    const tipX = c.x + Math.cos(deg(state.roll)) * WING_HALF_M * PX_PER_M * sign;
    const tipY = c.y + Math.sin(deg(state.roll)) * WING_HALF_M * PX_PER_M * sign;
    spawnSparks(tipX, tipY, WARN, 34);
    spawnSparks(tipX, tipY, AMBER, 20);
    audio.clip();
    if (state.hull <= 0) {
      endRun(false, 'Third clip — the wing folds');
      return;
    }
    banner(`CLIPPED THE ROCK — HULL ${state.hull}/${HULL_MAX}`, WARN, 2.6);
  } else {
    state.passed += 1;
    state.streak += 1;
    const tightBonus = Math.round(Math.max(0, 1.4 - verdict.minClearance) * 55);
    const centreBonus = Math.round(Math.max(0, 70 - verdict.centreError * 42));
    const speedBonus = Math.round(Math.max(0, state.speedKt - 82) * 0.7);
    const gained = 120 + tightBonus + centreBonus + speedBonus + state.streak * 15;
    state.score += gained;
    state.floaters.push({ x: c.x, y: c.y - 150, text: `+${gained}`, t: 1.4, colour: AMBER });
    banner(
      verdict.centreError < 0.55 ? 'DEAD CENTRE — CLEAN' : `CLEAN · ${verdict.minClearance.toFixed(1)}m TO SPARE`,
      TEAL, 1.8,
    );
    audio.pass(state.streak);
  }
  state.gateIndex += 1;
  if (state.gateIndex >= GATE_COUNT) {
    state.phase = 'runway';
    state.runwayDist = 850;
    state.palette = 'dusk';
    banner('CANYON CLEAR — FINAL APPROACH 09', TEAL, 3.2);
  } else {
    state.gateDist = state.course[state.gateIndex].spacing;
  }
}

function touchdown() {
  const rollErr = Math.abs(((state.roll + 180) % 360) - 180);
  if (state.py < 1.35) {
    // Too high over the threshold: go around, if the fuel allows it.
    if (state.fuel > 14) {
      state.fuel -= 12;
      state.runwayDist = 760;
      banner('TOO HIGH — GOING AROUND', WARN, 3);
      audio.gust();
      return;
    }
    endRun(false, 'Out of fuel on the go-around');
    return;
  }
  if (rollErr > 28) { endRun(false, 'Touched down banked — gear collapses'); return; }
  if (Math.abs(state.px) > 2.7) { endRun(false, 'Off the strip into the gravel'); return; }
  if (state.speedKt > 150) { endRun(false, 'Too hot — ran out of runway'); return; }
  let rating = 'FIRM ARRIVAL';
  let bonus = 420;
  if (Math.abs(state.px) < 0.7 && rollErr < 8 && state.speedKt < 118 && state.py > 2.1) {
    rating = 'PERFECT — GREASED IT';
    bonus = 900;
  } else if (Math.abs(state.px) < 1.5 && rollErr < 16 && state.speedKt < 134) {
    rating = 'SMOOTH LANDING';
    bonus = 650;
  }
  state.score += bonus + Math.round(state.fuel * 4) + state.hull * 150;
  endRun(true, rating);
}

function update(dt) {
  state.time += dt;
  if (state.mode !== 'play') {
    audio.engine(0, false, false);
    return;
  }
  // Roll: A/D or arrows spin the wing with weight.
  const rollInput = (input.down('d', 'arrowright') ? 1 : 0) - (input.down('a', 'arrowleft') ? 1 : 0);
  state.rollVel += (rollInput * 155 - state.rollVel) * Math.min(1, dt * 7);
  state.roll = ((state.roll + state.rollVel * dt + 540) % 360) - 180;
  // Centre: mouse position is the target; arrows nudge vertically.
  if (input.mouse.seen) {
    const tx = clamp((input.mouse.x - VIEW_W / 2) / PX_PER_M, -5.6, 5.6);
    const ty = clamp((input.mouse.y - VIEW_H / 2) / PX_PER_M, -3.4, 3.4);
    state.px += (tx - state.px) * Math.min(1, dt * 4.2);
    state.py += (ty - state.py) * Math.min(1, dt * 4.2);
  }
  if (input.down('arrowup')) state.py = clamp(state.py - dt * 2.6, -3.4, 3.4);
  if (input.down('arrowdown')) state.py = clamp(state.py + dt * 2.6, -3.4, 3.4);
  // Throttle and boost; boost is a fuel-for-speed decision.
  if (input.down('w')) state.throttle = clamp(state.throttle + dt * 0.55, 0.12, 1);
  if (input.down('s')) state.throttle = clamp(state.throttle - dt * 0.55, 0.12, 1);
  state.boost = input.down('shift') && state.fuel > 0;
  if (state.fuel <= 0) state.throttle = Math.max(0.12, state.throttle - dt * 0.2);
  state.fuel = Math.max(0, state.fuel - dt * (0.85 + (state.boost ? 2.4 : 0)));
  state.speedKt = 62 + state.throttle * 78 + (state.boost ? 22 : 0);
  const forward = state.speedKt * 0.514; // knots to metres per second
  audio.engine(state.throttle, state.boost, true);

  if (state.fuel <= 0 && state.phase === 'gates') {
    state.stallT += dt;
    if (state.stallT > 7) { endRun(false, 'Tanks dry — glided into the river'); return; }
    if (state.stallT > 0.1 && state.bannerT <= 0) banner('FUEL EXHAUSTED — GLIDING', WARN, 2);
  }

  if (state.phase === 'gates') {
    const gate = state.course[state.gateIndex];
    state.gateDist -= forward * dt;
    state.gustActive = Boolean(gate && gate.gust && state.gateDist < 150 && state.gateDist > -10);
    if (state.gustActive) {
      state.px = clamp(state.px + gate.gust * dt * 1.35, -5.6, 5.6);
      if (!gate.warned) {
        gate.warned = true;
        banner(gate.gust > 0 ? 'CROSSWIND → LEAN INTO IT' : '← CROSSWIND — LEAN INTO IT', WARN, 2.6);
        audio.gust();
      }
    }
    if (gate && state.gateDist <= 0) crossGate(gate);
  } else {
    state.gustActive = false;
    state.runwayDist -= forward * dt;
    if (state.runwayDist <= 0) touchdown();
  }

  state.alt = state.phase === 'runway'
    ? Math.max(40, Math.round(140 + state.runwayDist * 0.35 - state.py * 30))
    : Math.round(1240 - state.py * 165);
  state.heading = state.phase === 'runway' ? 90 + state.px * 2 : 42 + state.px * 1.5;

  state.bannerT = Math.max(0, state.bannerT - dt);
  state.shake = Math.max(0, state.shake - dt * 34);
  for (const p of state.particles) {
    p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
  }
  state.particles = state.particles.filter((p) => p.t > 0);
  for (const f of state.floaters) { f.t -= dt * 0.7; f.y -= dt * 44; }
  state.floaters = state.floaters.filter((f) => f.t > 0);
  // Damage smoke trail.
  if (state.hull < HULL_MAX && Math.random() < dt * 22) {
    const c = planeScreen();
    state.particles.push({
      x: c.x - 58, y: c.y + 82, vx: -46, vy: 30,
      t: 0.9, colour: 'rgba(60,54,50,0.55)', r: 7 + Math.random() * 7,
    });
  }
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackdrop(ctx, { palette: state.palette, time: state.time, throughSlot: (state.mode === 'play' || state.mode === 'pause') && state.phase === 'gates' });
  if (state.phase === 'runway') {
    drawRunway(ctx, clamp(1.18 - state.runwayDist / 850, 0.16, 1), state.palette);
  } else {
    const gate = state.course[state.gateIndex];
    if (gate) drawGate(ctx, gate, state.gateDist, VIEW_W, VIEW_H, state.palette, state.gateIndex);
  }
  const c = planeScreen();
  // Depth layers in play: the wing's shadow on the rock beside the slot
  // (sharper as the gate nears), then foreground corner rocks. Both sit
  // behind the aircraft and HUD, clear of the subject.
  if (state.mode === 'play') {
    if (state.phase === 'gates') {
      drawPlaneShadow(ctx, c.x, c.y, state.roll, clamp(1 - state.gateDist / 130, 0, 1) * 0.16);
    }
    drawForeground(ctx, state.palette);
    drawVignette(ctx);
  }
  if (state.gustActive) {
    const gate = state.course[state.gateIndex];
    drawGustStreaks(ctx, state.time, gate ? gate.gust : 1, c.x, c.y);
  }
  if (state.boost) drawSpeedLines(ctx, state.time, 1);
  drawPlane(ctx, c.x, c.y, {
    roll: state.roll, time: state.time, boost: state.boost,
    damage: HULL_MAX - state.hull, shake: 0, gear: state.phase === 'runway',
    scale: state.mode === 'title' ? (state.planeScale || 1) : 1,
  });
  // Particles over the aircraft: sparks and smoke.
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.t, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.phase === 'gates' && state.mode === 'play' && state.gateDist < 40) {
    const gate = state.course[state.gateIndex];
    if (gate) drawClearanceLabels(ctx, state, gate, c, state.gateDist, VIEW_W, VIEW_H);
  }
  ctx.restore();

  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'win' || state.mode === 'loss') { drawHud(ctx, state); drawEnd(ctx, state); }
  else {
    drawHud(ctx, state);
    if (state.mode === 'pause') drawPauseHelp(ctx, state);
  }
}

// Deterministic screenshot states: the real game, frozen at a chosen
// moment of a real run. Used by the QA script; harmless in normal play.
function applyShot(name) {
  state.time = 2.35;
  state.bannerT = 0;
  if (name === 'cover') {
    Object.assign(state, {
      mode: 'play', gateIndex: 3, gateDist: 1.6, phase: 'gates', palette: 'day',
      px: 0, py: -0.1, roll: 90, throttle: 0.72, speedKt: 118, alt: 1240,
      heading: 42, fuel: 72, hull: 3, score: 1840, streak: 3, passed: 3, clips: 0,
    });
    state.course[3] = { angle: 90, width: 3.6, cx: 0, cy: 0, gust: 0, spacing: 270 };
  } else if (name === 'gust') {
    Object.assign(state, {
      mode: 'play', gateIndex: 1, gateDist: 1.4, phase: 'gates', palette: 'day',
      px: -0.55, py: 0.45, roll: 45, throttle: 0.8, speedKt: 124, alt: 1166,
      heading: 41, fuel: 38, hull: 2, score: 960, streak: 0, passed: 1, clips: 1,
      gustActive: true, banner: 'CROSSWIND → LEAN INTO IT', bannerT: 9, bannerColour: WARN,
    });
    state.course[1] = { angle: 45, width: 3.9, cx: -0.4, cy: 0.25, gust: 1, spacing: 265 };
  } else if (name === 'runway') {
    Object.assign(state, {
      mode: 'play', gateIndex: GATE_COUNT, phase: 'runway', palette: 'dusk',
      runwayDist: 260, px: 0.3, py: 1.55, roll: 4, throttle: 0.34, speedKt: 89,
      alt: 185, heading: 91, fuel: 44, hull: 2, score: 3260, streak: 5,
      passed: 11, clips: 1, banner: 'FINAL — ALIGN · LEVEL · DESCEND', bannerT: 9, bannerColour: AMBER,
    });
  } else if (name === 'title') {
    Object.assign(state, {
      mode: 'title', gateIndex: 0, gateDist: 64, phase: 'gates', palette: 'day',
      px: 0, py: 0.85, roll: 90, planeScale: 0.82, throttle: 0.62, speedKt: 110, alt: 1150,
      heading: 42, fuel: 100, hull: 3, score: 0, best: Math.max(state.best, 2840),
    });
    state.course[0] = { angle: 90, width: 4.3, cx: 0, cy: 0, gust: 0, spacing: 290 };
  } else if (name === 'win') {
    Object.assign(state, {
      mode: 'win', phase: 'runway', palette: 'dusk', runwayDist: 60,
      px: 0.2, py: 2.3, roll: 2, speedKt: 92, alt: 90, heading: 90,
      fuel: 31, hull: 2, score: 4310, passed: 11, clips: 1,
      rating: 'PERFECT — GREASED IT',
    });
  } else if (name === 'loss') {
    Object.assign(state, {
      mode: 'loss', gateIndex: 6, gateDist: 8, phase: 'gates', palette: 'day',
      px: 0.4, py: 0.2, roll: 18, speedKt: 121, alt: 1207, heading: 43,
      fuel: 52, hull: 0, score: 1975, passed: 5, clips: 3,
      rating: 'Third clip — the wing folds',
    });
  }
}
if (shot) applyShot(shot);

let last = performance.now();
let statusTick = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt);
  render();
  statusTick += dt;
  if (statusTick > 0.6) {
    statusTick = 0;
    statusEl.textContent = state.mode === 'play'
      ? `Slot ${Math.min(state.gateIndex + 1, GATE_COUNT)} of ${GATE_COUNT}, hull ${state.hull}, fuel ${Math.round(state.fuel)} percent, score ${state.score}`
      : `WINGSPAN ${state.mode} screen`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// QA hook: lets the automated checks drive a real run and read state.
window.__game = { state, start: startRun, version: 'wingspan-1' };

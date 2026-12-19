// The aeroplane: a cream-and-teal bush plane from a rear three-quarter
// chase camera, above and behind her. One coherent projection for every
// part: the fuselage axis runs away from the camera into the slot (tail
// large and low in the foreground, nose small toward the opening), and
// the wing, tailplane, fin, canopy and paint all roll rigidly around
// that axis. The wing centre is the aircraft centre the flight model
// steers, so the wingtips land exactly where the clearance maths puts
// them; the fuselage hangs below the high wing, canopy poking above it.
import { PX_PER_M, WING_HALF_M, deg, INK, CREAM, TEAL, TEAL_DARK, AMBER } from './config.js';

// Screen direction of one metre of forward travel, in PX_PER_M units:
// into the frame and up, a touch to the right (camera behind-left).
const FWD = { x: 0.30, y: -0.47 };
const FWD_ANGLE = Math.atan2(FWD.y, FWD.x);
// Fuselage centreline sits this far below the wing (aircraft-up metres).
const BODY_U = -0.55;

// Project aircraft coordinates (r = right, u = up, f = forward, metres)
// to screen pixels around the wing centre. Parts nearer the camera
// (negative f, the tail) draw larger; the nose shrinks away.
function projector(rollDeg) {
  const a = deg(rollDeg);
  const right = { x: Math.cos(a), y: Math.sin(a) };
  const up = { x: Math.sin(a), y: -Math.cos(a) };
  const P = (r, u, f) => {
    const s = 1 - f * 0.045;
    return {
      x: (right.x * r + up.x * u) * PX_PER_M * s + FWD.x * f * PX_PER_M,
      y: (right.y * r + up.y * u) * PX_PER_M * s + FWD.y * f * PX_PER_M,
    };
  };
  P.right = right;
  P.up = up;
  return P;
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

// Wingtip vortex trails streaming back toward the camera: motion and a
// visual anchor for the clearance badges pinned to the same tips.
function drawTrails(ctx, P) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const tip = P(side * WING_HALF_M, 0, 0);
    const back = { x: tip.x - FWD.x * PX_PER_M * 3.4, y: tip.y - FWD.y * PX_PER_M * 3.4 };
    const mid = {
      x: (tip.x + back.x) / 2 + P.right.x * side * 10,
      y: (tip.y + back.y) / 2 + P.right.y * side * 10,
    };
    ctx.strokeStyle = 'rgba(255,252,240,0.38)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(mid.x, mid.y, back.x, back.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Propeller at the far nose: a translucent disc in the right/up plane
// (it faces the camera, so it reads as a circle), one blurred blade
// pair spinning in that same plane, amber spinner on the axis.
function drawProp(ctx, P, time) {
  const c = P(0, BODY_U, 3.72);
  const radius = 1.24 * PX_PER_M * (1 - 3.72 * 0.045);
  ctx.save();
  ctx.fillStyle = 'rgba(23,48,58,0.20)';
  ctx.beginPath(); ctx.arc(c.x, c.y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(23,48,58,0.50)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c.x, c.y, radius, 0, Math.PI * 2); ctx.stroke();
  const bladeA = time * 39;
  const bx = Math.cos(bladeA) * radius * 0.94;
  const by = Math.sin(bladeA) * radius * 0.94;
  ctx.strokeStyle = 'rgba(23,48,58,0.70)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  line(ctx, { x: c.x - bx, y: c.y - by }, { x: c.x + bx, y: c.y + by });
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

// The main wing: one tapered surface through the centre, chord running
// fore-aft along the fuselage axis. Level, it is a broad band; rolled
// knife-edge the same surface turns edge-on to the camera above and
// reads as a slim vertical blade — exactly the roll the slot demands.
function drawWing(ctx, P, damage) {
  const lead = (r) => 1.22 - Math.abs(r) / WING_HALF_M * 0.40;
  const trail = (r) => -1.08 + Math.abs(r) / WING_HALF_M * 0.36;
  const outline = [
    P(-WING_HALF_M, 0, lead(WING_HALF_M)), P(0, 0, lead(0)), P(WING_HALF_M, 0, lead(WING_HALF_M)),
    P(WING_HALF_M, 0, trail(WING_HALF_M)), P(0, 0, trail(0)), P(-WING_HALF_M, 0, trail(WING_HALF_M)),
  ];
  // Underside in shadow, offset a touch below the top surface.
  ctx.save();
  ctx.translate(-P.up.x * 6, -P.up.y * 6);
  poly(ctx, outline);
  ctx.fillStyle = '#7a5c38';
  ctx.fill();
  ctx.restore();
  const gradFrom = P(0, 0, lead(0));
  const gradTo = P(0, 0, trail(0));
  const grad = ctx.createLinearGradient(gradFrom.x, gradFrom.y, gradTo.x, gradTo.y);
  grad.addColorStop(0, '#fff8e2');
  grad.addColorStop(0.55, CREAM);
  grad.addColorStop(1, '#e3cd9c');
  poly(ctx, outline);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 4.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  poly(ctx, outline);
  ctx.clip();
  // Teal tip bands with an amber pinstripe, so each tip reads at
  // thumbnail size in any roll attitude.
  for (const side of [-1, 1]) {
    poly(ctx, [
      P(side * 4.52, 0, lead(4.52)), P(side * WING_HALF_M, 0, lead(WING_HALF_M)),
      P(side * WING_HALF_M, 0, trail(WING_HALF_M)), P(side * 4.52, 0, trail(4.52)),
    ]);
    ctx.fillStyle = TEAL;
    ctx.fill();
    poly(ctx, [
      P(side * 4.34, 0, lead(4.34)), P(side * 4.52, 0, lead(4.52)),
      P(side * 4.52, 0, trail(4.52)), P(side * 4.34, 0, trail(4.34)),
    ]);
    ctx.fillStyle = AMBER;
    ctx.fill();
  }
  // Leading-edge sheen, aileron hinge and rib lines running fore-aft.
  ctx.strokeStyle = 'rgba(20,184,166,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  outline.slice(0, 3).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(23,48,58,0.50)';
  ctx.lineWidth = 2.4;
  line(ctx, P(-WING_HALF_M + 0.3, 0, -0.34), P(WING_HALF_M - 0.3, 0, -0.34));
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(23,48,58,0.28)';
  for (let r = -4.6; r <= 4.6; r += 1.15) {
    if (Math.abs(r) < 0.6) continue;
    line(ctx, P(r, 0, lead(r)), P(r, 0, trail(r)));
  }
  // Scorch where rock has bitten, once hull is lost.
  if (damage > 0) {
    const s = P(WING_HALF_M - 0.7, 0, -0.1);
    ctx.fillStyle = 'rgba(40,30,26,0.55)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 26, 13, Math.atan2(P.right.y, P.right.x), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Navigation lights on the exact tip points: red left, green right.
  for (const [side, colour] of [[-1, '#ff4a3c'], [1, '#37e08a']]) {
    const tip = P(side * WING_HALF_M, 0, 0);
    ctx.save();
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 13;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// Tail feathers at the near end: tailplane spanning right-left and the
// fin standing in aircraft-up, both rolling with the wing. Drawn before
// the fuselage so their roots tuck behind the tail cone.
function drawTail(ctx, P) {
  const tailplane = [
    P(-2.05, BODY_U + 0.18, -3.38), P(0, BODY_U + 0.18, -3.22), P(2.05, BODY_U + 0.18, -3.38),
    P(2.05, BODY_U + 0.18, -4.08), P(0, BODY_U + 0.18, -4.20), P(-2.05, BODY_U + 0.18, -4.08),
  ];
  poly(ctx, tailplane);
  ctx.fillStyle = '#f3e3ba';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (const side of [-1, 1]) {
    poly(ctx, [
      P(side * 1.52, BODY_U + 0.18, -3.32), P(side * 2.05, BODY_U + 0.18, -3.38),
      P(side * 2.05, BODY_U + 0.18, -4.08), P(side * 1.52, BODY_U + 0.18, -4.04),
    ]);
    ctx.fillStyle = TEAL;
    ctx.fill();
  }
}

function drawFin(ctx, P) {
  // Fin: swept leading edge up from the tail cone, rudder hinge line.
  // Painted after the fuselage: from behind-above it stands over the
  // tail cone in every roll attitude.
  const fin = [
    P(0, BODY_U + 0.05, -4.08), P(0, BODY_U + 1.48, -3.96),
    P(0, BODY_U + 1.58, -3.36), P(0, BODY_U + 0.34, -2.66),
    P(0, BODY_U + 0.02, -3.05),
  ];
  poly(ctx, fin);
  ctx.fillStyle = TEAL;
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(23,48,58,0.55)';
  ctx.lineWidth = 2.2;
  line(ctx, P(0, BODY_U + 1.50, -3.60), P(0, BODY_U + 0.08, -3.80));
  const badge = P(0, BODY_U + 1.02, -3.64);
  ctx.fillStyle = CREAM;
  ctx.font = '800 21px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('W', badge.x, badge.y);
}

// Landing gear: two legs splayed from the lower fuselage to spatted
// wheels, plus the little tailwheel. Sells "bush plane" from behind.
function drawGear(ctx, P) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    line(ctx, P(side * 0.34, BODY_U - 0.48, 0.82), P(side * 0.72, BODY_U - 0.94, 0.62));
    line(ctx, P(side * 0.34, BODY_U - 0.48, 0.22), P(side * 0.72, BODY_U - 0.94, 0.62));
  }
  line(ctx, P(0, BODY_U - 0.12, -3.85), P(0, BODY_U - 0.52, -4.02));
  ctx.restore();
  for (const side of [-1, 1]) {
    const w = P(side * 0.72, BODY_U - 1.00, 0.62);
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(FWD_ANGLE);
    ctx.fillStyle = '#26313a';
    ctx.beginPath(); ctx.ellipse(0, 0, 13.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = TEAL;
    ctx.beginPath(); ctx.ellipse(1, -2, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const tw = P(0, BODY_U - 0.58, -4.04);
  ctx.fillStyle = '#26313a';
  ctx.beginPath(); ctx.arc(tw.x, tw.y, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// Fuselage stations, tail to nose: [forward, radius, centre-up offset].
const STATIONS = [
  [-4.05, 0.13, 0.16], [-3.70, 0.26, 0.14], [-3.00, 0.39, 0.09],
  [-2.10, 0.52, 0.05], [-1.10, 0.65, 0.01], [-0.10, 0.74, 0],
  [0.90, 0.77, 0], [1.80, 0.72, -0.02], [2.60, 0.62, -0.05],
  [3.25, 0.52, -0.07], [3.68, 0.39, -0.08],
];

function drawFuselage(ctx, P, opts) {
  // Boost flame first, streaming back past the tail toward the camera.
  if (opts.boost) {
    const exhaust = P(0.38, BODY_U - 0.30, 3.05);
    const flick = 3.4 + Math.sin(opts.time * 47) * 0.8;
    const tip = {
      x: exhaust.x - FWD.x * PX_PER_M * flick,
      y: exhaust.y - FWD.y * PX_PER_M * flick,
    };
    const side = { x: -FWD.y, y: FWD.x };
    const flame = ctx.createLinearGradient(exhaust.x, exhaust.y, tip.x, tip.y);
    flame.addColorStop(0, 'rgba(255,240,190,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,50,0.85)');
    flame.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = flame;
    poly(ctx, [
      { x: exhaust.x + side.x * 7, y: exhaust.y + side.y * 7 },
      tip,
      { x: exhaust.x - side.x * 7, y: exhaust.y - side.y * 7 },
    ]);
    ctx.fill();
  }
  // Silhouette: station centres offset across the axis by each radius.
  const perp = { x: -FWD.y, y: FWD.x };
  const perpLen = Math.hypot(perp.x, perp.y);
  const across = { x: perp.x / perpLen, y: perp.y / perpLen };
  const left = [];
  const right = [];
  for (const [f, radius, lift] of STATIONS) {
    const c = P(0, BODY_U + lift, f);
    const w = radius * PX_PER_M * (1 - f * 0.045);
    left.push({ x: c.x + across.x * w, y: c.y + across.y * w });
    right.push({ x: c.x - across.x * w, y: c.y - across.y * w });
  }
  const body = new Path2D();
  left.forEach((p, i) => (i === 0 ? body.moveTo(p.x, p.y) : body.lineTo(p.x, p.y)));
  right.reverse().forEach((p) => body.lineTo(p.x, p.y));
  body.closePath();
  // Light falls across the tube: bright dorsal side, teal belly shade.
  const dorsal = P(0, BODY_U + 0.80, 0.4);
  const belly = P(0, BODY_U - 0.80, 0.4);
  const grad = ctx.createLinearGradient(dorsal.x, dorsal.y, belly.x, belly.y);
  grad.addColorStop(0, '#fff9e6');
  grad.addColorStop(0.5, CREAM);
  grad.addColorStop(0.82, '#a8d8c8');
  grad.addColorStop(1, TEAL_DARK);
  ctx.fillStyle = grad;
  ctx.fill(body);
  ctx.lineWidth = 4.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke(body);
  ctx.save();
  ctx.clip(body);
  // Cheatlines painted around the tube: they swing with the roll
  // because their offsets are in aircraft right/up, not screen space.
  for (const [rOff, colour, width] of [[0.65, TEAL, 9], [0.50, AMBER, 3.4], [-0.65, TEAL_DARK, 6]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    STATIONS.slice(1, -1).forEach(([f, radius, lift], i) => {
      const p = P(rOff * radius / 0.74, BODY_U + lift - 0.12, f);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  // Panel rings around the tube at a few stations.
  ctx.strokeStyle = 'rgba(23,48,58,0.32)';
  ctx.lineWidth = 1.8;
  for (const [f, radius, lift] of [STATIONS[3], STATIONS[5], STATIONS[8]]) {
    const c = P(0, BODY_U + lift, f);
    const w = radius * PX_PER_M * (1 - f * 0.045);
    line(ctx,
      { x: c.x + across.x * w, y: c.y + across.y * w },
      { x: c.x - across.x * w, y: c.y - across.y * w });
  }
  ctx.restore();
  // Registration along the rear fuselage, reading tail-to-nose.
  const reg = P(0.40, BODY_U + 0.30, -2.30);
  ctx.save();
  ctx.translate(reg.x, reg.y);
  ctx.rotate(FWD_ANGLE);
  ctx.fillStyle = INK;
  ctx.font = '800 16px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RYU-1', 0, 0);
  ctx.restore();
}

function drawStruts(ctx, P) {
  // Wing struts under the wing surface: lower fuselage up to r = ±2.3.
  ctx.save();
  ctx.strokeStyle = 'rgba(23,48,58,0.80)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    line(ctx, P(side * 0.40, BODY_U - 0.46, 0.72), P(side * 2.3, -0.05, 0.46));
    line(ctx, P(side * 0.40, BODY_U - 0.46, 0.10), P(side * 2.3, -0.05, -0.34));
  }
  ctx.restore();
}

// Canopy above the wing line: glasshouse with two headrests, pilot
// helmets and a lit instrument panel at its front end — the cockpit
// read from behind, rolling with the airframe.
function drawCanopy(ctx, P) {
  // Local frame in metres: x forward along the fuselage, y to aircraft
  // right — so seats, panel and glass all roll with the airframe.
  const c = P(0, BODY_U + 0.60, 1.02);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.transform(FWD.x * PX_PER_M, FWD.y * PX_PER_M,
    P.right.x * PX_PER_M * 0.95, P.right.y * PX_PER_M * 0.95, 0, 0);
  const glass = ctx.createLinearGradient(0, -0.45, 0, 0.45);
  glass.addColorStop(0, '#cdeef6');
  glass.addColorStop(0.5, '#3d7f96');
  glass.addColorStop(1, '#17303a');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, 0, 1.06, 0.50, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 0.10;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, 1.06, 0.50, 0, 0, Math.PI * 2); ctx.clip();
  // Instrument panel across the front of the glass, gauges lit.
  ctx.fillStyle = 'rgba(10,32,40,0.92)';
  ctx.fillRect(0.62, -0.52, 0.48, 1.04);
  for (const [dx, dy, colour] of [[0.92, -0.25, TEAL], [0.92, 0, AMBER], [0.92, 0.25, '#37e08a'], [0.74, -0.13, CREAM], [0.74, 0.15, TEAL]]) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(dx, dy, 0.078, 0, Math.PI * 2); ctx.fill();
  }
  // Two helmets side by side, headrests behind them.
  for (const dy of [-0.23, 0.23]) {
    ctx.fillStyle = '#5c3a26';
    ctx.beginPath(); ctx.ellipse(-0.70, dy, 0.19, 0.17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(-0.42, dy, 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAL_DARK;
    ctx.beginPath(); ctx.arc(-0.44, dy, 0.19, Math.PI * 0.9, Math.PI * 1.95); ctx.fill();
  }
  // Sky glint along the glass.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.085;
  ctx.lineCap = 'round';
  line(ctx, { x: -0.82, y: -0.30 }, { x: 0.44, y: -0.35 });
  ctx.restore();
  ctx.restore();
}

// Draw the whole aircraft centred at (x, y), banked to rollDeg. Paint
// order is far-to-near along the fuselage axis: prop, wing, tail,
// gear, body, canopy.
export function drawPlane(ctx, x, y, opts) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.scale && opts.scale !== 1) ctx.scale(opts.scale, opts.scale);
  if (opts.shake) ctx.translate((Math.random() - 0.5) * opts.shake, (Math.random() - 0.5) * opts.shake);
  const P = projector(opts.roll);
  drawTrails(ctx, P);
  drawProp(ctx, P, opts.time || 0);
  drawStruts(ctx, P);
  drawWing(ctx, P, opts.damage || 0);
  drawTail(ctx, P);
  if (opts.gear) drawGear(ctx, P); // retracted in the canyon, down to land
  drawFuselage(ctx, P, opts);
  drawFin(ctx, P);
  drawCanopy(ctx, P);
  ctx.restore();
}

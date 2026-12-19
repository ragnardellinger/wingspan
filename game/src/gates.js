// The canyon slots: course layout, the clearance maths that decides clean
// thread versus clipped wingtip, and painting the rock pillars whose inner
// edges glow teal. A slot is a rectangle in the rock: long axis at `angle`
// degrees (90 = vertical knife-edge), half-width `width` metres across it.
// Your wingspan is 11 m; every slot is narrower, so roll is not optional.
import {
  PX_PER_M, WING_HALF_M, SLOT_HALF_LEN_M, CLIP_TOLERANCE_M, GATE_COUNT,
  COURSE_SEED, seededRandom, clamp, deg, PALETTE, TEAL, INK, CREAM,
} from './config.js';

const ANGLE_PLAN = [90, 45, 90, -45, 0, 90, 45, -45, 90, 0, -45, 90];

export function buildCourse() {
  const rand = seededRandom(COURSE_SEED);
  const gates = [];
  for (let i = 0; i < GATE_COUNT; i++) {
    const t = i / (GATE_COUNT - 1);
    gates.push({
      angle: ANGLE_PLAN[i],
      width: 4.35 - t * 1.3 + (rand() - 0.5) * 0.15, // 8.7 m slots narrow to 6.1 m
      cx: (rand() - 0.5) * (1.6 + t * 2.6),
      cy: (rand() - 0.5) * (1.2 + t * 1.8),
      gust: i === 1 || i === 5 || i === 8 ? (rand() > 0.5 ? 1 : -1) : 0,
      spacing: 255 + rand() * 45,
    });
  }
  return gates;
}

// Perspective: a slot 30 m ahead is half its crossing size on screen.
export const gateScale = (distM) => 1 / (1 + Math.max(0, distM) / 30);

export function gateCentreScreen(gate, distM, viewW, viewH) {
  const f = gateScale(distM);
  return { x: viewW / 2 + gate.cx * PX_PER_M * f, y: viewH / 2 + gate.cy * PX_PER_M * f, f };
}

// Where the two wingtips are, in course metres, for a given aircraft state.
export function wingtips(plane) {
  const a = deg(plane.roll);
  const dx = Math.cos(a) * WING_HALF_M;
  const dy = Math.sin(a) * WING_HALF_M;
  return [
    { x: plane.px + dx, y: plane.py + dy },
    { x: plane.px - dx, y: plane.py - dy },
  ];
}

// The verdict at the crossing plane. Forgiving on purpose: a tip only clips
// when it truly overlaps rock, with a small tolerance for a graze.
export function evaluateCrossing(plane, gate) {
  const a = deg(gate.angle);
  const axis = { x: Math.cos(a), y: Math.sin(a) };
  const normal = { x: -Math.sin(a), y: Math.cos(a) };
  const tips = wingtips(plane).map((tip) => {
    const rel = { x: tip.x - gate.cx, y: tip.y - gate.cy };
    const along = rel.x * axis.x + rel.y * axis.y;
    const perp = rel.x * normal.x + rel.y * normal.y;
    const inRockBand = Math.abs(along) <= SLOT_HALF_LEN_M;
    return {
      tip, along, perp,
      clipped: inRockBand && Math.abs(perp) > gate.width + CLIP_TOLERANCE_M,
      clearance: gate.width - Math.abs(perp),
    };
  });
  // Label clearance: distance from each tip to the wall on its own side.
  const labelClearance = [gate.width - tips[0].perp, gate.width + tips[1].perp];
  return {
    clipped: tips.some((t) => t.clipped),
    clipTip: tips.findIndex((t) => t.clipped),
    tips,
    labelClearance,
    minClearance: Math.min(tips[0].clearance, tips[1].clearance),
    centreError: Math.hypot(plane.px - gate.cx, plane.py - gate.cy),
    rollError: Math.abs(((plane.roll - gate.angle + 270) % 180) - 90),
  };
}

function slotPoint(centre, scale, angleDeg, u, v) {
  const a = deg(angleDeg);
  const ax = Math.cos(a); const ay = Math.sin(a);
  const nx = -Math.sin(a); const ny = Math.cos(a);
  return {
    x: centre.x + (u * ax + v * nx) * PX_PER_M * scale,
    y: centre.y + (u * ay + v * ny) * PX_PER_M * scale,
  };
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

// One rock pillar: the half-plane beyond one inner edge of the slot, with a
// jagged skyline at its top end, wavy strata of varied thickness and tone,
// facets, fracture columns, scree, a shaded receding inner wall (the rock
// has thickness — the slot is a passage, not a gap between flat slabs) and
// a warm rim under the teal target glow.
function drawPillar(ctx, gate, centre, scale, side, palette, seed) {
  const rand = seededRandom(seed);
  const W = gate.width;
  const topU = -7.05;
  const botU = 9.2;
  const outerV = side * (W + 16);
  const innerV = side * W;
  const P = (u, v) => slotPoint(centre, scale, gate.angle, u, v);
  // Skyline profile from inner edge outward.
  const sky = [];
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const v = innerV + (outerV - innerV) * (i / steps);
    const lift = i === 0 ? 0.15 : rand() * 1.25;
    sky.push(P(topU - lift, v));
  }
  const pts = [P(botU, innerV), ...sky, P(botU, outerV)];
  poly(ctx, pts);
  const grad = ctx.createLinearGradient(P(0, innerV).x, P(0, innerV).y, P(0, outerV).x, P(0, outerV).y);
  grad.addColorStop(0, palette.pillarLight);
  grad.addColorStop(0.22, palette.pillarMid);
  grad.addColorStop(1, palette.pillarDark);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  poly(ctx, pts);
  ctx.clip();
  // Strata: wavy bands of uneven thickness, each its own rock tone, so the
  // face reads as layered stone rather than siding. Boundaries wander as
  // they run outward and sag slightly with distance.
  const bandEdges = [topU - 0.6];
  while (bandEdges[bandEdges.length - 1] < botU) {
    bandEdges.push(bandEdges[bandEdges.length - 1] + 0.45 + rand() * 1.15);
  }
  const tones = ['rgba(255,196,138,0.16)', 'rgba(52,28,16,0.24)', 'rgba(214,140,84,0.14)',
    'rgba(40,20,10,0.18)', 'rgba(255,220,170,0.10)', 'rgba(120,66,36,0.20)'];
  const wavyEdge = (u, wobble) => {
    const line = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      line.push(P(u + Math.sin(t * 5.1 + seed) * wobble + t * 0.4, innerV + (outerV - innerV) * t));
    }
    return line;
  };
  for (let band = 0; band < bandEdges.length - 1; band++) {
    const top = wavyEdge(bandEdges[band], 0.10 + rand() * 0.10);
    const bot = wavyEdge(bandEdges[band + 1], 0.10 + rand() * 0.10);
    poly(ctx, [...top, ...bot.reverse()]);
    ctx.fillStyle = tones[band % tones.length];
    ctx.fill();
  }
  // Vertical shading: sunlit crown, deepening toward the base.
  const shade = ctx.createLinearGradient(0, P(topU, innerV).y, 0, P(botU, innerV).y);
  shade.addColorStop(0, 'rgba(255,226,180,0.10)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(26,12,6,0.34)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1280, 720);
  // Angular facets: big soft triangles of light and shade.
  for (let i = 0; i < 16; i++) {
    const v = innerV + (outerV - innerV) * rand() * 0.8;
    const u = topU + rand() * (botU - topU);
    poly(ctx, [P(u, v),
      P(u + 1.6 + rand() * 2.6, v + side * (1 + rand() * 2.8)),
      P(u + 0.4 + rand(), v + side * (2.6 + rand() * 3.2))]);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,205,150,0.07)' : 'rgba(40,20,10,0.10)';
    ctx.fill();
  }
  // Strata seams: dark undercut with a lit lip beneath each boundary.
  for (const u of bandEdges.slice(1, -1)) {
    const line = wavyEdge(u, 0.14);
    ctx.strokeStyle = 'rgba(46,24,14,0.30)';
    ctx.lineWidth = Math.max(1, 5 * scale);
    ctx.beginPath();
    line.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    const lip = wavyEdge(u + 0.30, 0.14);
    ctx.strokeStyle = 'rgba(255,205,150,0.20)';
    ctx.lineWidth = Math.max(1, 3 * scale);
    ctx.beginPath();
    lip.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  // Fracture columns: long near-vertical cracks with a lit edge, plus
  // shorter branching cracks for scale.
  for (let i = 0; i < 7; i++) {
    const v = innerV + (outerV - innerV) * (0.06 + rand() * 0.62);
    const u = topU + rand() * 5;
    const len = 3.5 + rand() * 5;
    const drift = side * (rand() - 0.5) * 0.8;
    for (const [off, style, wdt] of [[0, 'rgba(34,17,8,0.5)', 3.2], [0.09, 'rgba(255,205,150,0.22)', 2]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = Math.max(1, wdt * scale);
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const p = P(u + (len * s) / 4, v + side * off + drift * (s / 4) + (rand() - 0.5) * 0.16);
        if (s === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(40,20,10,0.42)';
  ctx.lineWidth = Math.max(1, 2.2 * scale);
  for (let i = 0; i < 9; i++) {
    const v = innerV + (outerV - innerV) * (0.08 + rand() * 0.5);
    const u = topU + rand() * (botU - topU);
    const p = P(u, v);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + (rand() - 0.5) * 60 * scale, p.y + (30 + rand() * 70) * scale);
    ctx.stroke();
  }
  // Scree: angular fallen blocks banked along the inner edge's lower run
  // and scattered at the base, each with a lit top face.
  for (let i = 0; i < 22; i++) {
    const nearEdge = i < 14;
    const u = nearEdge ? 3.4 + rand() * 4.6 : 6.4 + rand() * 2.4;
    const v = innerV + side * (nearEdge ? 0.15 + rand() * 1.1 : rand() * 7);
    const s = (0.22 + rand() * 0.4) * (nearEdge ? 1 : 1.5);
    const a = P(u, v); const b = P(u + s, v + side * s * 1.4); const c = P(u - s * 0.4, v + side * s * 1.7);
    poly(ctx, [a, b, c]);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(46,24,14,0.42)' : 'rgba(214,150,96,0.38)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.28)';
    ctx.lineWidth = Math.max(1, 1.6 * scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();

  // Receding inner wall: the shaded thickness of the rock between the
  // front teal edge and a smaller, hazier back edge, tapering toward the
  // slot centre at both ends. Strata lines converge across it.
  const depth = Math.min(0.92, W * 0.26);
  const backV = side * (W - depth);
  const shrinkU = (u) => u * 0.82 + 0.55; // back opening is shorter, centred
  const fT = P(topU, innerV); const fB = P(botU, innerV);
  const bT = P(shrinkU(topU), backV); const bB = P(shrinkU(botU), backV);
  poly(ctx, [fT, fB, bB, bT]);
  const wallGrad = ctx.createLinearGradient(fT.x, fT.y, bT.x, bT.y);
  wallGrad.addColorStop(0, 'rgba(38,19,10,0.92)');
  wallGrad.addColorStop(0.55, 'rgba(74,40,22,0.90)');
  wallGrad.addColorStop(1, 'rgba(128,78,46,0.88)');
  ctx.fillStyle = wallGrad;
  ctx.fill();
  ctx.save();
  poly(ctx, [fT, fB, bB, bT]);
  ctx.clip();
  for (const u of bandEdges.slice(1, -1)) {
    const p1 = P(u, innerV); const p2 = P(shrinkU(u), backV);
    ctx.strokeStyle = 'rgba(20,10,5,0.45)';
    ctx.lineWidth = Math.max(1, 4 * scale);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    const q1 = P(u + 0.3, innerV); const q2 = P(shrinkU(u + 0.3), backV);
    ctx.strokeStyle = 'rgba(255,205,150,0.16)';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke();
  }
  // Warm bounce light deep in the passage, toward the far opening.
  const bounce = ctx.createLinearGradient(fT.x, fT.y, bT.x, bT.y);
  bounce.addColorStop(0, 'rgba(255,170,90,0)');
  bounce.addColorStop(1, 'rgba(255,190,110,0.20)');
  ctx.fillStyle = bounce;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();
  // Lit back edge where the passage opens to the sky beyond.
  ctx.strokeStyle = 'rgba(255,222,175,0.55)';
  ctx.lineWidth = Math.max(1, 2.4 * scale);
  ctx.beginPath(); ctx.moveTo(bT.x, bT.y); ctx.lineTo(bB.x, bB.y); ctx.stroke();

  // Warm rim light on the front edge, under the teal target glow.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,176,84,0.55)';
  ctx.lineWidth = Math.max(3, 15 * scale);
  ctx.shadowColor = 'rgba(255,150,60,0.8)';
  ctx.shadowBlur = 16 * scale;
  ctx.beginPath(); ctx.moveTo(fT.x, fT.y); ctx.lineTo(fB.x, fB.y); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = Math.max(2, 6 * scale);
  ctx.shadowColor = TEAL;
  ctx.shadowBlur = 18 * scale;
  ctx.beginPath(); ctx.moveTo(fT.x, fT.y); ctx.lineTo(fB.x, fB.y); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(220,255,248,0.9)';
  ctx.lineWidth = Math.max(1, 2 * scale);
  ctx.beginPath(); ctx.moveTo(fT.x, fT.y); ctx.lineTo(fB.x, fB.y); ctx.stroke();
}

function drawPine(ctx, x, y, s, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 3; i++) {
    const w = (16 - i * 4) * s;
    const top = y - (14 + i * 11) * s;
    ctx.beginPath();
    ctx.moveTo(x - w, top + 16 * s);
    ctx.lineTo(x + w, top + 16 * s);
    ctx.lineTo(x, top);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(x - 1.6 * s, y - 2 * s, 3.2 * s, 6 * s);
}

export function drawGate(ctx, gate, distM, viewW, viewH, paletteName, gateIndex) {
  const palette = PALETTE[paletteName];
  const centre = gateCentreScreen(gate, distM, viewW, viewH);
  drawPillar(ctx, gate, centre, centre.f, 1, palette, 1000 + gateIndex * 17);
  drawPillar(ctx, gate, centre, centre.f, -1, palette, 2000 + gateIndex * 23);
  // Pines only on the skyline, well away from the slot edges and clear of
  // the ALT/SPD HUD boxes (x 16-212 and 1068-1264, y 10-84) and the
  // heading tape, and only when the slot stands upright enough for a
  // skyline to make sense.
  if (Math.abs(((gate.angle % 180) + 180) % 180 - 90) < 1 && centre.f > 0.55) {
    for (const side of [1, -1]) {
      for (const out of [3.4, 5.9]) {
        const p = slotPoint(centre, centre.f, gate.angle, -7.25, side * (gate.width + out));
        const inHud = p.y < 130 && (p.x < 250 || p.x > viewW - 250 || (p.x > 430 && p.x < viewW - 430));
        if (!inHud && p.x > 24 && p.x < viewW - 24) {
          drawPine(ctx, p.x, p.y + 6, centre.f * 1.05, palette.tree);
        }
      }
    }
  }
  return centre;
}

// Clearance badges pinned to the wingtips themselves: a leader line touches
// the tip, the number is the live distance to that side's rock wall.
export function drawClearanceLabels(ctx, plane, gate, planeScreen) {
  const verdict = evaluateCrossing(plane, gate);
  const a = deg(plane.roll);
  const tipsScreen = [
    { x: planeScreen.x + Math.cos(a) * WING_HALF_M * PX_PER_M, y: planeScreen.y + Math.sin(a) * WING_HALF_M * PX_PER_M },
    { x: planeScreen.x - Math.cos(a) * WING_HALF_M * PX_PER_M, y: planeScreen.y - Math.sin(a) * WING_HALF_M * PX_PER_M },
  ];
  ctx.save();
  ctx.font = '800 25px "Arial Narrow", Arial, sans-serif';
  tipsScreen.forEach((tip, i) => {
    const value = clamp(verdict.labelClearance[i], -9.9, 9.9);
    const label = `${value.toFixed(1)}m`;
    // Badge sits beside the tip, pushed toward the slot centre side so it
    // never sits on the rock: right of the top tip, left of the bottom tip
    // when knife-edge; general rule is perpendicular offset from the wing.
    const sideSign = i === 0 ? 1 : -1;
    const ox = -Math.sin(a) * 58 * sideSign + Math.cos(a) * 20 * sideSign;
    const oy = Math.cos(a) * 58 * sideSign + Math.sin(a) * 20 * sideSign;
    const bx = clamp(tip.x + ox, 70, 1210);
    const by = clamp(tip.y + oy, 96, 612);
    const w = ctx.measureText(label).width + 26;
    ctx.strokeStyle = 'rgba(220,255,248,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = TEAL;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,38,44,0.88)';
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by - 19, w, 38, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx, by + 1);
  });
  ctx.restore();
  return verdict;
}

export { INK };

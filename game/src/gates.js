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
  const topU = -6.35;
  const botU = 9.2;
  const outerV = side * (W + 16);
  const innerV = side * W;
  const P = (u, v) => slotPoint(centre, scale, gate.angle, u, v);
  // Skyline profile from inner edge outward.
  const sky = [];
  const steps = 9;
  for (let i = 0; i <= steps; i++) {
    const v = innerV + (outerV - innerV) * (i / steps);
    const lift = i === 0 ? 0.10 : rand() * 1.05;
    sky.push(P(topU - lift, v));
  }
  const pts = [P(botU, innerV), ...sky, P(botU, outerV)];
  poly(ctx, pts);
  const grad = ctx.createLinearGradient(P(0, innerV).x, P(0, innerV).y, P(0, outerV).x, P(0, outerV).y);
  grad.addColorStop(0, palette.pillarLight);
  grad.addColorStop(0.20, palette.pillarMid);
  grad.addColorStop(1, palette.pillarDark);
  if (side > 0) { grad.addColorStop(0.55, palette.pillarDark); }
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
    bandEdges.push(bandEdges[bandEdges.length - 1] + 0.85 + rand() * 1.7);
  }
  const tones = ['rgba(255,196,138,0.20)', 'rgba(42,22,12,0.32)', 'rgba(214,140,84,0.18)',
    'rgba(32,16,8,0.26)', 'rgba(255,220,170,0.14)', 'rgba(110,58,30,0.26)'];
  const wavyEdge = (u, wobble) => {
    const line = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      line.push(P(u + Math.sin(t * 5.1 + seed) * wobble + t * 5.4, innerV + (outerV - innerV) * t));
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
  for (let i = 0; i < 10; i++) {
    const v = innerV + (outerV - innerV) * rand() * 0.8;
    const u = topU + rand() * (botU - topU);
    poly(ctx, [P(u, v),
      P(u + 1.1 + rand() * 1.8, v + side * (0.7 + rand() * 1.9)),
      P(u + 0.3 + rand() * 0.7, v + side * (1.8 + rand() * 2.2))]);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,205,150,0.05)' : 'rgba(32,16,8,0.08)';
    ctx.fill();
  }
  // Strata seams: dark undercut with a lit lip beneath each boundary.
  for (const u of bandEdges.slice(1, -1)) {
    const line = wavyEdge(u, 0.14);
    ctx.strokeStyle = 'rgba(46,24,14,0.22)';
    ctx.lineWidth = Math.max(1, 5 * scale);
    ctx.beginPath();
    line.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    const lip = wavyEdge(u + 0.30, 0.14);
    ctx.strokeStyle = 'rgba(255,205,150,0.13)';
    ctx.lineWidth = Math.max(1, 3 * scale);
    ctx.beginPath();
    lip.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  // Fracture columns: long near-vertical cracks with a lit edge, plus
  // shorter branching cracks for scale.
  for (let i = 0; i < 5; i++) {
    const v = innerV + (outerV - innerV) * (0.06 + rand() * 0.62);
    const u = topU + rand() * 5;
    const len = 2.4 + rand() * 3.4;
    const drift = side * (rand() - 0.5) * 0.8;
    for (const [off, style, wdt] of [[0, 'rgba(34,17,8,0.38)', 2.6], [0.09, 'rgba(255,205,150,0.16)', 1.6]]) {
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
  ctx.strokeStyle = 'rgba(40,20,10,0.26)';
  ctx.lineWidth = Math.max(1, 1.8 * scale);
  for (let i = 0; i < 6; i++) {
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
  for (let i = 0; i < 14; i++) {
    const nearEdge = i < 9;
    const u = nearEdge ? 3.4 + rand() * 4.6 : 6.4 + rand() * 2.4;
    const v = innerV + side * (nearEdge ? 0.15 + rand() * 1.1 : rand() * 7);
    const s = (0.22 + rand() * 0.4) * (nearEdge ? 1 : 1.5);
    const a = P(u, v); const b = P(u + s, v + side * s * 1.4); const c = P(u - s * 0.4, v + side * s * 1.7);
    poly(ctx, [a, b, c]);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(46,24,14,0.34)' : 'rgba(214,150,96,0.30)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.28)';
    ctx.lineWidth = Math.max(1, 1.6 * scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();

  // Receding inner wall: the shaded thickness of the rock between the
  // front teal edge and a smaller, hazier back edge, tapering toward the
  // slot centre at both ends. Strata lines converge across it.
  const depth = Math.min(1.18, W * 0.34);
  const backV = side * (W - depth);
  const shrinkU = (u) => u * 0.82 + 0.55; // back opening is shorter, centred
  const fT = P(topU, innerV); const fB = P(botU, innerV);
  const bT = P(shrinkU(topU), backV); const bB = P(shrinkU(botU), backV);
  poly(ctx, [fT, fB, bB, bT]);
  const wallGrad = ctx.createLinearGradient(fT.x, fT.y, bT.x, bT.y);
  wallGrad.addColorStop(0, 'rgba(24,12,6,0.95)');
  wallGrad.addColorStop(0.55, 'rgba(58,32,18,0.93)');
  wallGrad.addColorStop(1, 'rgba(122,74,44,0.90)');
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
  ctx.lineWidth = Math.max(3, 11 * scale);
  ctx.shadowColor = 'rgba(255,150,60,0.8)';
  ctx.shadowBlur = 16 * scale;
  ctx.beginPath(); ctx.moveTo(fT.x, fT.y); ctx.lineTo(fB.x, fB.y); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = Math.max(2, 4.6 * scale);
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
        const p = slotPoint(centre, centre.f, gate.angle, -6.55, side * (gate.width + out));
        const inHud = p.y < 130 && (p.x < 250 || p.x > viewW - 250 || (p.x > 430 && p.x < viewW - 430));
        if (!inHud && p.x > 24 && p.x < viewW - 24) {
          drawPine(ctx, p.x, p.y + 6, centre.f * 1.05, palette.tree);
        }
      }
    }
  }
  return centre;
}

// Clearance measured, not just labelled: a dashed line runs from each
// wingtip straight to the glowing wall on its side, ticked at the rock,
// with the metres badge sitting on the line itself. The wall endpoint
// uses the gate's perspective scale so the line truly touches the edge
// the pilot is about to thread.
export function drawClearanceLabels(ctx, plane, gate, planeScreen, distM = 0, viewW = 1280, viewH = 720) {
  const verdict = evaluateCrossing(plane, gate);
  const a = deg(plane.roll);
  const ga = deg(gate.angle);
  const axis = { x: Math.cos(ga), y: Math.sin(ga) };
  const normal = { x: -Math.sin(ga), y: Math.cos(ga) };
  const centre = gateCentreScreen(gate, distM, viewW, viewH);
  const tipsScreen = [
    { x: planeScreen.x + Math.cos(a) * WING_HALF_M * PX_PER_M, y: planeScreen.y + Math.sin(a) * WING_HALF_M * PX_PER_M },
    { x: planeScreen.x - Math.cos(a) * WING_HALF_M * PX_PER_M, y: planeScreen.y - Math.sin(a) * WING_HALF_M * PX_PER_M },
  ];
  ctx.save();
  ctx.font = '800 21px "Arial Narrow", Arial, sans-serif';
  tipsScreen.forEach((tip, i) => {
    const value = clamp(verdict.labelClearance[i], -9.9, 9.9);
    const label = `${value.toFixed(1)}m`;
    // Wall point level with this tip: same along-slot position, out at
    // the slot half-width on the side this tip is measured against.
    const wallSide = i === 0 ? 1 : -1;
    const along = verdict.tips[i].along;
    const wall = {
      x: centre.x + (axis.x * along + normal.x * wallSide * gate.width) * PX_PER_M * centre.f,
      y: centre.y + (axis.y * along + normal.y * wallSide * gate.width) * PX_PER_M * centre.f,
    };
    const tight = value < 0.9;
    const colour = tight ? '#ff5a3c' : TEAL;
    ctx.strokeStyle = tight ? 'rgba(255,120,90,0.95)' : 'rgba(190,255,246,0.92)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(wall.x, wall.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Tick across the line where it meets the rock.
    const tick = 9;
    ctx.beginPath();
    ctx.moveTo(wall.x - axis.x * tick, wall.y - axis.y * tick);
    ctx.lineTo(wall.x + axis.x * tick, wall.y + axis.y * tick);
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = CREAM;
    ctx.stroke();
    // Badge on the measurement line, nudged toward the slot centre so
    // it never covers the tip or the wall.
    const bx = clamp(tip.x + (wall.x - tip.x) * 0.52, 64, 1216);
    const by = clamp(tip.y + (wall.y - tip.y) * 0.52, 84, 620);
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(8,34,40,0.92)';
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by - 16, w, 32, 9);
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

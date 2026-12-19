// The world behind the slot: sky, sun, mesas, the canyon walls converging
// to the horizon, a river ribbon on the floor and the valley runway that
// waits at the end of the course. One flat-shaded style throughout, painted
// fresh each frame from the palette — no image assets anywhere.
import { PALETTE, seededRandom, clamp } from './config.js';

function ridge(ctx, points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, s, colour) {
  ctx.fillStyle = colour;
  for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 24]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, r * s, r * 0.52 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBackdrop(ctx, scene) {
  const p = PALETTE[scene.palette];
  const horizon = 452;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);

  // Sun with a soft halo, parked clear of the subject.
  const sunX = scene.palette === 'dusk' ? 1052 : 332;
  const sunY = scene.palette === 'dusk' ? 300 : 62;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 92);
  halo.addColorStop(0, 'rgba(255,240,190,0.70)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 100, sunY - 100, 200, 200);
  ctx.fillStyle = p.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, Math.PI * 2); ctx.fill();

  cloud(ctx, 905, 58, 0.85, p.cloud);
  cloud(ctx, 238, 40, 0.55, p.cloud);
  // Interest inside the slot's sky strip, only while flying the gates (on
  // the title screen it would sit behind the lettering): sunlight spilling
  // through the passage — a glow, no second sun disc — and two small
  // clouds kept clear of the wingtips and propeller arc.
  if (scene.throughSlot) {
    if (scene.palette !== 'dusk') {
      const glow = ctx.createRadialGradient(606, 116, 4, 606, 116, 96);
      glow.addColorStop(0, 'rgba(255,242,196,0.85)');
      glow.addColorStop(0.4, 'rgba(255,232,170,0.40)');
      glow.addColorStop(1, 'rgba(255,232,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(500, 10, 212, 212);
    }
    cloud(ctx, 542, 178, 0.52, p.cloud);
    cloud(ctx, 548, 316, 0.40, p.cloud);
  }

  // Distant flat-top mesas, two depths, silhouetted against the sky.
  ridge(ctx, [[0, 392], [150, 392], [185, 338], [360, 338], [400, 392], [560, 392], [600, 356], [760, 356], [800, 392], [980, 392], [1020, 330], [1200, 330], [1240, 392], [1280, 392]], p.mesaFar);
  ridge(ctx, [[0, 438], [210, 438], [255, 384], [430, 384], [475, 438], [820, 438], [865, 390], [1060, 390], [1105, 438], [1280, 438]], p.mesaNear);
  // A nearer hazy mesa framed by the slot, behind the runway threshold,
  // with a strata line so the far opening has a horizon of its own.
  if (scene.throughSlot) {
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = p.mesaNear;
  ctx.beginPath();
  const mesaPts = [[452, 452], [512, 388], [606, 388], [640, 416], [692, 384], [784, 384], [828, 452]];
  mesaPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,220,180,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(512, 388); ctx.lineTo(606, 388);
  ctx.moveTo(692, 384); ctx.lineTo(784, 384);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,40,26,0.30)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(492, 416); ctx.lineTo(812, 414);
  ctx.stroke();
  }

  // Canyon walls sweeping from the frame edges down to the valley floor.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : 1280;
    const innerTop = 640 + side * 205;
    const innerBot = 640 + side * 330;
    ctx.fillStyle = p.wallMid;
    ctx.beginPath();
    ctx.moveTo(edge, 300);
    ctx.lineTo(innerTop, horizon - 6);
    ctx.lineTo(innerBot, 720);
    ctx.lineTo(edge, 720);
    ctx.closePath();
    ctx.fill();
    // Strata following the wall slope, unevenly spaced and toned, with
    // facet triangles so the slope is rock, not a ramp.
    ctx.save();
    ctx.clip();
    const wallRand = seededRandom(side < 0 ? 31 : 47);
    let wy = 318;
    for (let i = 0; wy < 720; i++) {
      const thick = 26 + wallRand() * 52;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(46,24,14,0.20)' : i % 3 === 1 ? 'rgba(255,205,150,0.10)' : 'rgba(120,66,36,0.16)';
      ctx.beginPath();
      ctx.moveTo(edge, wy);
      ctx.lineTo(innerBot, wy + 150);
      ctx.lineTo(innerBot, wy + 150 + thick);
      ctx.lineTo(edge, wy + thick);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(46,24,14,0.18)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(edge, wy);
      ctx.lineTo(innerBot, wy + 150);
      ctx.stroke();
      wy += thick;
    }
    for (let i = 0; i < 10; i++) {
      const x = side < 0 ? wallRand() * 430 : 850 + wallRand() * 430;
      const y = 330 + wallRand() * 330;
      ctx.fillStyle = wallRand() > 0.5 ? 'rgba(255,205,150,0.07)' : 'rgba(40,20,10,0.10)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + side * (60 + wallRand() * 110), y + 40 + wallRand() * 70);
      ctx.lineTo(x + side * (10 + wallRand() * 40), y + 90 + wallRand() * 80);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,220,170,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(edge, 300);
    ctx.lineTo(innerTop, horizon - 6);
    ctx.lineTo(innerBot, 720);
    ctx.stroke();
  }

  // Valley floor and the river ribbon winding out of the slot.
  ctx.fillStyle = scene.palette === 'dusk' ? '#4c342c' : '#64452a';
  ctx.beginPath();
  ctx.moveTo(435, horizon);
  ctx.lineTo(845, horizon);
  ctx.lineTo(970, 720);
  ctx.lineTo(310, 720);
  ctx.closePath();
  ctx.fill();
  // Converging floor seams: the valley floor rushing under the plane.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(30,16,8,0.18)';
  ctx.lineWidth = 3;
  for (const dx of [-260, -120, 120, 260]) {
    ctx.beginPath();
    ctx.moveTo(640 + dx * 0.18, horizon);
    ctx.lineTo(640 + dx * 1.9, 720);
    ctx.stroke();
  }
  const floorShade = ctx.createLinearGradient(0, horizon, 0, 720);
  floorShade.addColorStop(0, 'rgba(255,214,160,0.16)');
  floorShade.addColorStop(1, 'rgba(20,10,5,0.38)');
  ctx.fillStyle = floorShade;
  ctx.fillRect(300, horizon, 680, 280);
  ctx.restore();
  ctx.fillStyle = p.river;
  ctx.beginPath();
  ctx.moveTo(614, horizon + 4);
  ctx.bezierCurveTo(606, 535, 612, 610, 588, 720);
  ctx.lineTo(532, 720);
  ctx.bezierCurveTo(566, 605, 584, 535, 598, horizon + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.riverLight;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(606, horizon + 14);
  ctx.bezierCurveTo(596, 545, 592, 610, 562, 712);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Sun sparkle on the water: short bright dashes along the ribbon.
  ctx.strokeStyle = 'rgba(255,250,220,0.5)';
  ctx.lineCap = 'round';
  const sparkRand = seededRandom(2026);
  for (let i = 0; i < 9; i++) {
    const t = sparkRand();
    const y = horizon + 22 + t * 240;
    const cx = 602 - t * 42 - Math.sin(t * 4.2) * 10 + (sparkRand() - 0.5) * 22;
    ctx.lineWidth = 2 + t * 2.4;
    ctx.globalAlpha = 0.35 + sparkRand() * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - 4 - t * 7, y);
    ctx.lineTo(cx + 4 + t * 7, y + 5 + t * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Scrub dots on the valley floor for ground speed reference.
  const rand = seededRandom(777);
  ctx.fillStyle = p.tree;
  for (let i = 0; i < 34; i++) {
    const t = rand();
    const y = horizon + 14 + t * 250;
    const spread = 60 + t * 330;
    const x = 640 + (rand() - 0.5) * 2 * spread;
    if (Math.abs(x - 612) < 46 && y > 500) continue; // keep the river clear
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + t * 6, 2 + t * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The valley strip. `size` 0..1 grows it from a thumbnail beyond the slot to
// the full finale approach; the painted target ring is the touchdown zone.
export function drawRunway(ctx, size, paletteName) {
  const p = PALETTE[paletteName];
  const cx = 640;
  const topY = 470 - size * 26;
  const botY = 470 + 150 + size * 210;
  const topHalf = 20 + size * 46;
  const botHalf = 58 + size * 300;
  // Apron of pale gravel so the strip reads against the valley floor.
  ctx.fillStyle = paletteName === 'dusk' ? '#7a5c4c' : '#c8a878';
  ctx.beginPath();
  ctx.moveTo(cx - topHalf - 10 - size * 8, topY - 6);
  ctx.lineTo(cx + topHalf + 10 + size * 8, topY - 6);
  ctx.lineTo(cx + botHalf + 18 + size * 26, botY);
  ctx.lineTo(cx - botHalf - 18 - size * 26, botY);
  ctx.closePath();
  ctx.fill();
  // Asphalt.
  ctx.fillStyle = '#33383e';
  ctx.beginPath();
  ctx.moveTo(cx - topHalf, topY);
  ctx.lineTo(cx + topHalf, topY);
  ctx.lineTo(cx + botHalf, botY);
  ctx.lineTo(cx - botHalf, botY);
  ctx.closePath();
  ctx.fill();
  // Edge lines and threshold piano keys.
  ctx.strokeStyle = '#f4ecd8';
  ctx.lineWidth = 2 + size * 4;
  ctx.beginPath();
  ctx.moveTo(cx - topHalf + 4, topY + 4); ctx.lineTo(cx - botHalf + 10, botY);
  ctx.moveTo(cx + topHalf - 4, topY + 4); ctx.lineTo(cx + botHalf - 10, botY);
  ctx.stroke();
  ctx.fillStyle = '#f4ecd8';
  const keyY = topY + 8 + size * 30;
  for (let i = -2; i <= 2; i++) {
    const x = cx + i * (topHalf * 0.36);
    ctx.fillRect(x - (3 + size * 5), keyY, 6 + size * 10, 12 + size * 34);
  }
  // Centreline dashes in perspective.
  for (let i = 0; i < 6; i++) {
    const t = i / 6;
    const y = topY + 34 + t * (botY - topY - 60);
    const w = 2 + t * (4 + size * 9);
    ctx.fillRect(cx - w / 2, y, w, 10 + t * (16 + size * 26));
  }
  // Touchdown target ring, lit teal like the slots.
  const ringY = topY + (botY - topY) * 0.42;
  const ringRx = topHalf + (botHalf - topHalf) * 0.42;
  ctx.save();
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 3 + size * 5;
  ctx.shadowColor = '#14b8a6';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(cx, ringY, ringRx * 0.62, 12 + size * 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Edge lights.
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const y = topY + t * (botY - topY);
    const half = topHalf + (botHalf - topHalf) * t + 12;
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#ffd76a';
      ctx.shadowColor = '#ffd76a';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx + s * half, y, 2.5 + t * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  if (size > 0.45) {
    ctx.fillStyle = 'rgba(244,236,216,0.92)';
    ctx.font = `800 ${Math.round(26 + size * 30)}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('09', cx, topY + 74 + size * 26);
  }
  void p;
}

// Crosswind dust: horizontal streaks that stay off the aircraft itself.
export function drawGustStreaks(ctx, time, direction, planeX, planeY) {
  const rand = seededRandom(4242);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const baseY = 70 + rand() * 540;
    const speed = 260 + rand() * 320;
    const len = 46 + rand() * 90;
    let x = (rand() * 1500 + time * speed * direction) % 1500;
    if (x < 0) x += 1500;
    x -= 110;
    if (Math.abs(baseY - planeY) < 120 && Math.abs(x - planeX) < 300) continue;
    ctx.strokeStyle = `rgba(255,226,180,${0.24 + rand() * 0.3})`;
    ctx.lineWidth = 2 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + len * direction, baseY + (rand() - 0.5) * 8);
    ctx.stroke();
  }
  ctx.restore();
}

// Foreground rock silhouettes in the bottom corners: the nearest layer,
// framing the slot without touching the subject or the HUD strip (drawn
// before both). Jagged crest with a warm rim, strata and scree at its foot.
export function drawForeground(ctx, paletteName) {
  for (const side of [-1, 1]) {
    const rand = seededRandom(side < 0 ? 913 : 517);
    const edge = side < 0 ? 0 : 1280;
    const crest = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      crest.push([edge - side * t * 262, 556 + t * 104 + (rand() - 0.5) * 22 - Math.sin(t * Math.PI) * 26]);
    }
    ctx.fillStyle = paletteName === 'dusk' ? '#33202a' : '#472818';
    ctx.beginPath();
    ctx.moveTo(edge, 720);
    for (const [x, y] of crest) ctx.lineTo(x, y);
    ctx.lineTo(edge - side * 292, 720);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Strata bands sloping with the crest.
    for (let i = 0; i < 5; i++) {
      const y = 540 + i * 38 + rand() * 14;
      ctx.strokeStyle = i % 2 ? 'rgba(0,0,0,0.35)' : 'rgba(255,190,130,0.13)';
      ctx.lineWidth = 7 + rand() * 8;
      ctx.beginPath();
      ctx.moveTo(edge, y);
      ctx.lineTo(edge - side * 292, y + 96);
      ctx.stroke();
    }
    // Facets and scree blocks.
    for (let i = 0; i < 12; i++) {
      const x = edge - side * rand() * 270;
      const y = 540 + rand() * 150;
      const s = 12 + rand() * 30;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,190,130,0.08)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - side * s, y + s * 0.7);
      ctx.lineTo(x - side * s * 0.3, y + s * 1.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Warm rim along the crest where it catches the light.
    ctx.strokeStyle = paletteName === 'dusk' ? 'rgba(255,170,110,0.4)' : 'rgba(255,205,150,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    crest.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
}

// The aircraft's cast shadow thrown onto the rock beside the slot (sun is
// camera-left by day, so the shadow falls right). Sheared and softened by
// distance; alpha is the caller's proximity fade.
export function drawPlaneShadow(ctx, x, y, rollDeg, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x + 205, y + 34);
  ctx.transform(1, 0.16, -0.10, 1, 0, 0); // skew onto the wall plane
  ctx.rotate((rollDeg * Math.PI) / 180);
  ctx.fillStyle = `rgba(26,13,6,${alpha})`;
  ctx.shadowColor = `rgba(26,13,6,${alpha})`;
  ctx.shadowBlur = 18;
  // Wing capsule, a touch shorter than the real wing.
  ctx.beginPath();
  ctx.roundRect(-232, -27, 464, 54, 27);
  ctx.fill();
  ctx.restore();
  // Fuselage shadow along the chase axis: short, steep, tail-heavy.
  ctx.save();
  ctx.translate(x + 194, y + 40);
  ctx.rotate(Math.atan2(-0.50, 0.24));
  ctx.fillStyle = `rgba(26,13,6,${alpha * 0.9})`;
  ctx.shadowColor = `rgba(26,13,6,${alpha})`;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.ellipse(0, 0, 105, 29, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Boost speed lines at the frame edges only.
export function drawSpeedLines(ctx, time, amount) {
  if (amount <= 0) return;
  const rand = seededRandom(99);
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * clamp(amount, 0, 1)})`;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 60 + rand() * 560;
    const x = side < 0 ? rand() * 190 : 1090 + rand() * 190;
    const len = 40 + rand() * 70 + (time * 900 + i * 137) % 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len, y);
    ctx.stroke();
  }
  ctx.restore();
}

// Soft corner vignette: canyon drama at the frame edges, the slot and
// aircraft untouched in the middle. Drawn under plane and HUD.
export function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 348, 330, 640, 360, 820);
  g.addColorStop(0, 'rgba(16,8,4,0)');
  g.addColorStop(0.72, 'rgba(16,8,4,0.14)');
  g.addColorStop(1, 'rgba(12,6,3,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
}

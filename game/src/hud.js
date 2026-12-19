// Instruments and screens: a flat HUD gauge strip (no cockpit dash — this
// is a chase camera), heading tape, big altitude and speed readouts, lit
// round gauges for fuel, hull and roll, plus title, pause, help and the
// win/loss debrief panels.
import { clamp, deg, CREAM, TEAL, AMBER, WARN, GATE_COUNT, HULL_MAX } from './config.js';

const PANEL = 'rgba(10,32,40,0.78)';
const FONT = '"Arial Narrow", Arial, sans-serif';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(20,184,166,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = CREAM, align = 'center', weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function headingTape(ctx, heading) {
  const cx = 640; const y = 34; const w = 360;
  panel(ctx, cx - w / 2, 10, w, 48, 12);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - w / 2 + 4, 12, w - 8, 44, 10);
  ctx.clip();
  const pxPerDeg = 4.4;
  const firstTick = Math.ceil((heading - 50) / 5) * 5;
  for (let value = firstTick; value <= heading + 50; value += 5) {
    const x = cx + (value - heading) * pxPerDeg;
    const major = ((value % 30) + 30) % 30 === 0;
    ctx.strokeStyle = major ? CREAM : 'rgba(253,243,216,0.55)';
    ctx.lineWidth = major ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, 50);
    ctx.lineTo(x, major ? 34 : 42);
    ctx.stroke();
    if (major && x > cx - w / 2 + 26 && x < cx + w / 2 - 26) {
      const label = String(((value % 360) + 360) % 360).padStart(3, '0');
      text(ctx, label, x, 24, 17, 'rgba(253,243,216,0.9)');
    }
  }
  ctx.restore();
  // Centre lubber mark and the exact heading.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 9, 58); ctx.lineTo(cx + 9, 58); ctx.lineTo(cx, 44);
  ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(Math.round(((heading % 360) + 360) % 360)).padStart(3, '0')}°`, cx, 76, 20, AMBER);
  void y;
}

function bigReadout(ctx, x, label, value, unit, warn) {
  panel(ctx, x, 10, 196, 74, 12);
  text(ctx, label, x + 18, 30, 19, TEAL, 'left');
  text(ctx, value, x + 18, 60, 38, warn ? WARN : CREAM, 'left');
  text(ctx, unit, x + 178, 62, 19, 'rgba(253,243,216,0.75)', 'right');
}

function roundGauge(ctx, cx, cy, r, fraction, colour, label, valueText) {
  ctx.fillStyle = 'rgba(6,24,30,0.92)';
  ctx.strokeStyle = 'rgba(253,243,216,0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Lit arc sweeping from 135 degrees.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, deg(135), deg(135 + clamp(fraction, 0, 1) * 270));
  ctx.stroke();
  text(ctx, valueText, cx, cy - 7, 20, CREAM);
  text(ctx, label, cx, cy + 13, 12, TEAL);
}

function rollGauge(ctx, cx, cy, r, roll) {
  ctx.fillStyle = 'rgba(6,24,30,0.92)';
  ctx.strokeStyle = 'rgba(253,243,216,0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(deg(roll));
  ctx.fillStyle = 'rgba(95,182,221,0.5)';
  ctx.fillRect(-r, -r, r * 2, r);
  ctx.fillStyle = 'rgba(138,82,51,0.65)';
  ctx.fillRect(-r, 0, r * 2, r);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r + 9, 0); ctx.lineTo(r - 9, 0); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - r + 3); ctx.lineTo(cx + 7, cy - r + 3); ctx.lineTo(cx, cy - r + 14);
  ctx.closePath(); ctx.fill();
    text(ctx, `${Math.round(Math.abs(((roll + 180) % 360) - 180))}°`, cx, cy + r - 13, 15, CREAM);
}

export function drawHud(ctx, s) {
  headingTape(ctx, s.heading);
  bigReadout(ctx, 16, 'ALTITUDE', s.alt.toLocaleString('en-US'), 'FT', s.alt < 110);
  bigReadout(ctx, 1068, 'AIRSPEED', String(Math.round(s.speedKt)), 'KT', s.speedKt > 150);

  // Bottom gauge strip.
  ctx.fillStyle = 'rgba(8,26,34,0.82)';
  ctx.fillRect(0, 634, 1280, 86);
  ctx.fillStyle = TEAL;
  ctx.fillRect(0, 634, 1280, 3);
  roundGauge(ctx, 74, 676, 34, s.fuel / 100, s.fuel < 25 ? WARN : AMBER, 'FUEL', `${Math.round(s.fuel)}`);
  roundGauge(ctx, 168, 676, 34, s.hull / HULL_MAX, s.hull <= 1 ? WARN : '#37e08a', 'HULL', `${s.hull}/${HULL_MAX}`);
  rollGauge(ctx, 262, 676, 34, s.roll);

  // Throttle bar.
  text(ctx, 'THR', 330, 652, 15, TEAL, 'left');
  ctx.fillStyle = 'rgba(253,243,216,0.18)';
  ctx.beginPath(); ctx.roundRect(330, 664, 128, 16, 8); ctx.fill();
  ctx.fillStyle = s.boost ? WARN : TEAL;
  ctx.beginPath(); ctx.roundRect(330, 664, 128 * clamp(s.throttle, 0, 1), 16, 8); ctx.fill();
  if (s.boost) text(ctx, 'BOOST', 330, 700, 16, WARN, 'left');

  // Slot progress pips, or the runway distance on the finale.
  if (s.phase === 'runway') {
    text(ctx, 'FINAL APPROACH', 640, 654, 21, AMBER);
    text(ctx, `${Math.max(0, Math.round(s.runwayDist))} m to threshold — align, level, descend`, 640, 686, 20, CREAM);
  } else {
    text(ctx, `SLOT ${Math.min(s.gateIndex + 1, GATE_COUNT)}/${GATE_COUNT}`, 640, 652, 21, AMBER);
    for (let i = 0; i < GATE_COUNT; i++) {
      const x = 640 + (i - (GATE_COUNT - 1) / 2) * 26;
      ctx.fillStyle = i < s.gateIndex ? TEAL : i === s.gateIndex ? AMBER : 'rgba(253,243,216,0.28)';
      ctx.beginPath();
      ctx.roundRect(x - 10, 672, 20, 12, 4);
      ctx.fill();
    }
    const gate = s.course[s.gateIndex];
    if (gate) {
      const need = Math.abs(gate.angle) === 90 ? 'KNIFE-EDGE 90°' : gate.angle === 0 ? 'LEVEL — STAY LOW' : `BANK ${gate.angle > 0 ? '' : '−'}${Math.abs(gate.angle)}°`;
      text(ctx, `${Math.max(0, Math.round(s.gateDist))} m · ${need}`, 640, 704, 18, 'rgba(253,243,216,0.9)');
    }
  }

  // Score block.
  text(ctx, 'SCORE', 1256, 650, 16, TEAL, 'right');
  text(ctx, s.score.toLocaleString('en-US'), 1256, 678, 36, CREAM, 'right');
  if (s.streak >= 2) text(ctx, `CLEAN ×${s.streak}`, 1256, 704, 17, AMBER, 'right');
  else text(ctx, `BEST ${Math.max(s.best, s.score).toLocaleString('en-US')}`, 1256, 704, 16, 'rgba(253,243,216,0.65)', 'right');

  // Transient banner under the heading tape.
  if (s.banner && s.bannerT > 0) {
    const w = Math.max(340, s.banner.length * 15 + 60);
    panel(ctx, 640 - w / 2, 96, w, 46, 12);
    text(ctx, s.banner, 640, 120, 26, s.bannerColour || AMBER);
  }
  // Floating score popups.
  for (const f of s.floaters) {
    ctx.globalAlpha = clamp(f.t, 0, 1);
    text(ctx, f.text, f.x, f.y, 30, f.colour || AMBER);
    ctx.globalAlpha = 1;
  }
  if (s.fuel < 25 && s.mode === 'play') text(ctx, 'LOW FUEL', 74, 622, 18, WARN);
  if (s.muted) text(ctx, 'MUTED (M)', 1210, 104, 16, 'rgba(253,243,216,0.7)', 'right');
}

export function drawTitle(ctx, s) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,32,40,0.55)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 5;
  text(ctx, 'WINGSPAN', 640, 96, 104, CREAM);
  ctx.shadowOffsetY = 0;
  text(ctx, 'roll sideways or clip the canyon', 640, 152, 34, '#0b4a52');
  ctx.restore();
  // Mission card, left; controls card, right; the plane owns the middle.
  panel(ctx, 28, 452, 392, 190);
  text(ctx, 'THE RUN', 52, 482, 24, AMBER, 'left');
  const lines = [
    '12 canyon slots, each narrower',
    'than your 11 m wingspan.',
    'Thread them knife-edge, mind',
    'the crosswind, then land on 09.',
  ];
  lines.forEach((l, i) => text(ctx, l, 52, 514 + i * 27, 22, CREAM, 'left', 600));
  panel(ctx, 860, 452, 392, 190);
  text(ctx, 'CONTROLS', 884, 482, 24, AMBER, 'left');
  const controls = [
    ['A / D or ← →', 'roll the wing'],
    ['Mouse', 'steer the centre'],
    ['W / S · Shift', 'throttle · boost'],
    ['P · H · M · R', 'pause·help·mute·restart'],
  ];
  controls.forEach(([k, v], i) => {
    text(ctx, k, 884, 514 + i * 27, 21, AMBER, 'left');
    // Shrink-to-fit: the value column must stay inside the card (inner
    // right edge 1228) whatever font the browser substitutes.
    let size = 20;
    ctx.font = `600 ${size}px ${FONT}`;
    while (size > 13 && ctx.measureText(v).width > 200) {
      size -= 1;
      ctx.font = `600 ${size}px ${FONT}`;
    }
    text(ctx, v, 1024, 514 + i * 27, size, CREAM, 'left', 600);
  });
  const pulse = 0.72 + Math.sin(s.time * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  panel(ctx, 470, 636, 340, 56, 14);
  text(ctx, 'PRESS ENTER OR CLICK TO FLY', 640, 665, 25, AMBER);
  ctx.globalAlpha = 1;
  if (s.best > 0) text(ctx, `BEST ${s.best.toLocaleString('en-US')}`, 52, 622, 20, AMBER, 'left');
}

export function drawEnd(ctx, s) {
  ctx.fillStyle = 'rgba(8,20,28,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 150, 600, 400, 20);
  if (s.mode === 'win') {
    text(ctx, 'TOUCHDOWN', 640, 212, 62, CREAM);
    text(ctx, s.rating || 'LANDED', 640, 262, 34, TEAL);
  } else {
    text(ctx, 'DOWN IN THE CANYON', 640, 212, 54, WARN);
    text(ctx, s.rating || 'The rock wins this round', 640, 262, 28, CREAM);
  }
  const rows = [
    ['Slots threaded clean', `${s.passed} / ${GATE_COUNT}`],
    ['Wingtip clips', String(s.clips)],
    ['Hull remaining', `${Math.max(0, s.hull)} / ${HULL_MAX}`],
    ['Fuel remaining', `${Math.max(0, Math.round(s.fuel))}%`],
    ['Score', s.score.toLocaleString('en-US')],
    ['Best', Math.max(s.best, s.score).toLocaleString('en-US')],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 420, 318 + i * 34, 23, 'rgba(253,243,216,0.85)', 'left', 600);
    text(ctx, v, 860, 318 + i * 34, 25, CREAM, 'right');
  });
  text(ctx, 'ENTER / CLICK — FLY AGAIN', 640, 516, 25, AMBER);
}

export function drawPauseHelp(ctx, s) {
  ctx.fillStyle = 'rgba(8,20,28,0.5)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 360, 120, 560, 470, 20);
  text(ctx, s.help ? 'HOW TO FLY' : 'PAUSED', 640, 172, 46, CREAM);
  const lines = [
    'Every slot is narrower than your wingspan.',
    'Roll with A/D or ←/→ until the wing matches',
    'the slot: vertical, banked 45°, or level-low.',
    'Steer the centre with the mouse (↑/↓ nudge).',
    'W/S throttle — slower is safer, faster scores.',
    'Shift boost burns fuel for speed and score.',
    'Crosswind gusts shove you sideways: lean in.',
    'Three clips and she goes down. After slot 12,',
    'line up on runway 09, level the wing, descend',
    'into the teal ring at a gentle speed.',
    '',
    s.help ? 'H or P — back to flying' : 'P — resume · H — help · R — restart',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 224 + i * 30, 23, CREAM, 'center', 600));
}

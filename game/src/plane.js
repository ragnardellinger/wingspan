// The aeroplane: a cream-and-teal bush plane seen from a rear three-quarter
// chase camera. The fuselage rides on a fixed diagonal; the main wing is
// the part that rolls, sweeping through knife-edge vertical as the pilot
// banks. Dark rims everywhere keep her readable against orange rock.
import { PX_PER_M, WING_HALF_M, deg, INK, CREAM, TEAL, TEAL_DARK, AMBER } from './config.js';

const FUSE_ANGLE = -31; // nose up-right, tail down-left

function wingShape(ctx, halfLen, rootChord, tipChord) {
  ctx.beginPath();
  ctx.moveTo(-halfLen, -tipChord / 2);
  ctx.quadraticCurveTo(-halfLen - 8, 0, -halfLen, tipChord / 2);
  ctx.lineTo(halfLen, tipChord / 2);
  ctx.quadraticCurveTo(halfLen + 8, 0, halfLen, -tipChord / 2);
  ctx.lineTo(0, -rootChord / 2);
  ctx.closePath();
}

function drawWing(ctx, rollDeg, damage) {
  const half = WING_HALF_M * PX_PER_M; // 236 px: wingspan is 65% of frame height
  ctx.save();
  ctx.rotate(deg(rollDeg));
  // Soft cast shadow of the wing onto the rock behind, offset down-right.
  ctx.save();
  ctx.translate(34, 26);
  wingShape(ctx, half, 60, 32);
  ctx.fillStyle = 'rgba(30,16,8,0.22)';
  ctx.fill();
  ctx.restore();
  // Wing body, cream with a teal leading edge.
  const grad = ctx.createLinearGradient(0, -34, 0, 34);
  grad.addColorStop(0, '#fff8e2');
  grad.addColorStop(0.55, CREAM);
  grad.addColorStop(1, '#e8d5a8');
  wingShape(ctx, half, 62, 34);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  wingShape(ctx, half, 62, 34);
  ctx.clip();
  // Teal tip bands and a cheatline, so each tip reads at thumbnail size.
  ctx.fillStyle = TEAL;
  ctx.fillRect(half - 52, -40, 52, 80);
  ctx.fillRect(-half, -40, 52, 80);
  ctx.fillStyle = TEAL_DARK;
  ctx.fillRect(half - 62, -40, 10, 80);
  ctx.fillRect(-half + 52, -40, 10, 80);
  ctx.fillStyle = 'rgba(20,184,166,0.30)';
  ctx.fillRect(-half, -34, half * 2, 12);
  // Aileron hinge line and panel ribs.
  ctx.strokeStyle = 'rgba(23,48,58,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-half + 14, 13); ctx.lineTo(half - 14, 13); ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(23,48,58,0.30)';
  for (let x = -half + 70; x < half - 40; x += 44) {
    ctx.beginPath(); ctx.moveTo(x, -30); ctx.lineTo(x, 30); ctx.stroke();
  }
  // Rivet rows along the spar.
  ctx.fillStyle = 'rgba(23,48,58,0.5)';
  for (let x = -half + 24; x < half - 10; x += 26) {
    ctx.beginPath(); ctx.arc(x, -8, 1.9, 0, Math.PI * 2); ctx.fill();
  }
  // Scorch where rock has bitten, once hull is lost.
  if (damage > 0) {
    ctx.fillStyle = 'rgba(40,30,26,0.55)';
    ctx.beginPath();
    ctx.ellipse(half - 30, 4, 30, 15, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Navigation lights: red left tip, green right tip, both lit.
  for (const [x, colour] of [[-half + 6, '#ff4a3c'], [half - 6, '#37e08a']]) {
    ctx.save();
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(x, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawFuselage(ctx, opts) {
  ctx.save();
  ctx.rotate(deg(FUSE_ANGLE));
  // Tailplane: small wing at the tail, rolling with the main wing's sense.
  ctx.save();
  ctx.translate(-108, 6);
  ctx.rotate(deg(opts.roll * 0.55));
  wingShape(ctx, 54, 26, 18);
  ctx.fillStyle = '#f3e3ba';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.fillRect(32, -12, 22, 24);
  ctx.fillRect(-54, -12, 22, 24);
  ctx.restore();
  // Fin rising from the tail.
  ctx.beginPath();
  ctx.moveTo(-136, 4);
  ctx.quadraticCurveTo(-134, -46, -106, -55);
  ctx.quadraticCurveTo(-86, -57, -82, -26);
  ctx.lineTo(-78, 2);
  ctx.closePath();
  ctx.fillStyle = TEAL;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = '800 21px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('W', -105, -22);
  // Boost flame from the exhaust stack.
  if (opts.boost) {
    const flick = 26 + Math.sin(opts.time * 47) * 9;
    const flame = ctx.createLinearGradient(-150, 16, -150 - flick - 44, 16);
    flame.addColorStop(0, 'rgba(255,240,190,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,50,0.85)');
    flame.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-148, 6);
    ctx.lineTo(-150 - flick - 46, 16);
    ctx.lineTo(-148, 27);
    ctx.closePath();
    ctx.fill();
  }
  // Body: tapered teardrop, cream over teal belly, hard dark rim.
  const body = new Path2D();
  body.moveTo(-140, 2);
  body.bezierCurveTo(-108, -28, -38, -40, 30, -36);
  body.bezierCurveTo(84, -32, 118, -16, 128, 0);
  body.bezierCurveTo(118, 18, 82, 32, 26, 36);
  body.bezierCurveTo(-42, 40, -110, 28, -140, 2);
  body.closePath();
  const grad = ctx.createLinearGradient(0, -42, 0, 42);
  grad.addColorStop(0, '#fff9e6');
  grad.addColorStop(0.52, CREAM);
  grad.addColorStop(0.78, '#bfe6da');
  grad.addColorStop(1, TEAL_DARK);
  ctx.fillStyle = grad;
  ctx.fill(body);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke(body);
  ctx.save();
  ctx.clip(body);
  // Cheatline sweeping nose to tail.
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-140, 12);
  ctx.bezierCurveTo(-56, 2, 54, 4, 130, -2);
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-140, 20);
  ctx.bezierCurveTo(-56, 10, 54, 12, 130, 6);
  ctx.stroke();
  // Panel lines and rivets.
  ctx.strokeStyle = 'rgba(23,48,58,0.35)';
  ctx.lineWidth = 1.8;
  for (const x of [-96, -44, 62, 104]) {
    ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x, 40); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(23,48,58,0.45)';
  for (let x = -130; x < 130; x += 18) {
    ctx.beginPath(); ctx.arc(x, 24, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Canopy with a sky glint, plus two cabin windows.
  ctx.beginPath();
  ctx.ellipse(34, -21, 35, 16, -0.06, 0, Math.PI * 2);
  const glass = ctx.createLinearGradient(0, -42, 0, -4);
  glass.addColorStop(0, '#bfeaf4');
  glass.addColorStop(0.5, '#3d7f96');
  glass.addColorStop(1, '#17303a');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(12, -30); ctx.lineTo(40, -34); ctx.stroke();
  ctx.fillStyle = '#2c5a6a';
  for (const x of [-14, -40]) {
    ctx.beginPath();
    ctx.roundRect(x - 9, -27, 18, 14, 5);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // Registration along the rear fuselage.
  ctx.fillStyle = INK;
  ctx.font = '800 17px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RYU-1', -70, 0);
  // Propeller blur disc and spinner at the nose.
  ctx.save();
  ctx.translate(132, 0);
  ctx.fillStyle = 'rgba(23,48,58,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 58, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(23,48,58,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 58, 0, 0, Math.PI * 2); ctx.stroke();
  const blade = Math.sin(opts.time * 39) * 52;
  ctx.strokeStyle = 'rgba(23,48,58,0.75)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -blade); ctx.lineTo(0, blade); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.ellipse(4, 0, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// Draw the whole aircraft centred at (x, y), banked to rollDeg.
export function drawPlane(ctx, x, y, opts) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.scale && opts.scale !== 1) ctx.scale(opts.scale, opts.scale);
  if (opts.shake) ctx.translate((Math.random() - 0.5) * opts.shake, (Math.random() - 0.5) * opts.shake);
  drawWing(ctx, opts.roll, opts.damage || 0);
  drawFuselage(ctx, opts);
  ctx.restore();
}

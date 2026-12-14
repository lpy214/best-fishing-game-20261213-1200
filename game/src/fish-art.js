// Procedural fish portraits: every species is drawn from its config colours and
// pattern, with a swimming bend, so a Sunperch never reads as a Lantern Pike.

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// Body outline in local space: nose at (+0.5, 0), tail root at (-0.42, 0), length 1.
function bodyPath(ctx, sp, bend) {
  const deep = sp.id === 'sunperch' ? 0.30 : sp.id === 'pike' || sp.id === 'eel' ? 0.13
    : sp.id === 'mossback' ? 0.24 : sp.id === 'catfish' ? 0.22 : 0.19;
  const snout = sp.id === 'pike' ? 0.62 : sp.id === 'mossback' ? 0.56 : 0.5;
  ctx.beginPath();
  ctx.moveTo(snout, bend * 0.1);
  ctx.bezierCurveTo(0.30, -deep, -0.05, -deep * 1.02 + bend * 0.35, -0.42, bend);
  ctx.bezierCurveTo(-0.05, deep * 0.95 + bend * 0.35, 0.30, deep * 0.92, snout, bend * 0.1);
  ctx.closePath();
  return deep;
}

function drawPattern(ctx, sp, deep, bend) {
  ctx.save();
  bodyPath(ctx, sp, bend);
  ctx.clip();
  ctx.fillStyle = sp.belly;
  ctx.fillRect(-0.5, deep * 0.25, 1.2, deep);
  const dark = shade(sp.body, -52);
  ctx.fillStyle = dark;
  if (sp.pattern === 'bands') {
    for (let i = 0; i < 5; i++) ctx.fillRect(0.28 - i * 0.16, -deep, 0.055, deep * 2);
  } else if (sp.pattern === 'bars') {
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(0.36 - i * 0.13, 0);
      ctx.rotate(0.35);
      ctx.fillRect(-0.02, -deep, 0.04, deep * 2);
      ctx.restore();
    }
  } else if (sp.pattern === 'stripe') {
    ctx.fillRect(-0.46, -deep * 0.16, 1.0, deep * 0.3);
    ctx.fillStyle = shade(sp.body, 30);
    ctx.fillRect(-0.46, -deep * 0.62, 1.0, deep * 0.22);
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = '#fff4e0';
    for (const [px, py, r] of [[0.18, -0.05, 0.13], [-0.12, 0.03, 0.16], [-0.3, -0.06, 0.1], [0.34, 0.05, 0.08]]) {
      ctx.beginPath(); ctx.ellipse(px, py + bend * 0.3, r, r * 0.62, 0.4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#8c2b12';
    ctx.beginPath(); ctx.ellipse(0.02, -deep * 0.5, 0.09, 0.05, 0, 0, 7); ctx.fill();
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = shade(sp.body, -70);
    for (let i = 0; i < 26; i++) {
      const px = 0.4 - (i % 9) * 0.1;
      const py = -deep * 0.75 + Math.floor(i / 9) * deep * 0.55 + ((i * 37) % 10) / 220;
      ctx.beginPath(); ctx.arc(px, py, 0.016, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(232,120,140,0.55)';
    ctx.fillRect(-0.44, -deep * 0.1, 0.92, deep * 0.24);
  } else if (sp.pattern === 'mottled') {
    ctx.fillStyle = shade(sp.body, -34);
    for (let i = 0; i < 14; i++) {
      const px = 0.38 - (i % 7) * 0.13;
      const py = (i % 2 ? -1 : 1) * deep * (0.25 + ((i * 29) % 10) / 28);
      ctx.beginPath(); ctx.ellipse(px, py, 0.07, 0.045, i, 0, 7); ctx.fill();
    }
  } else if (sp.pattern === 'ridges') {
    ctx.fillStyle = shade(sp.body, 26);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0.34 - i * 0.11, -deep * 0.72);
      ctx.lineTo(0.30 - i * 0.11, -deep * 1.0);
      ctx.lineTo(0.26 - i * 0.11, -deep * 0.72);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,120,60,0.7)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.ellipse(0.3 - i * 0.08, -deep * 0.8, 0.05, 0.03, i * 0.7, 0, 7);
      ctx.fill();
    }
  }
  // Scale sheen: two soft arcs of lighter colour along the flank.
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 0.018;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(0.32 - i * 0.13, bend * 0.2, deep * 0.72, -0.9, 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

// Draw one fish centred at (x, y), `len` pixels nose-to-tail-root, facing `dir`
// (+1 right, -1 left), swimming with phase `t`. `tilt` pitches the whole fish.
export function drawFish(ctx, sp, x, y, len, dir, t, tilt = 0, alpha = 1) {
  const bend = Math.sin(t * 6) * 0.055;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * dir);
  ctx.scale(dir * len, len);
  ctx.globalAlpha = alpha;

  // Tail fin, forked, wagging against the body bend.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  const wag = bend * 2.4;
  ctx.moveTo(-0.40, bend);
  ctx.quadraticCurveTo(-0.62, -0.20 + wag, -0.66, -0.24 + wag);
  ctx.quadraticCurveTo(-0.56, wag * 0.6, -0.66, 0.24 + wag);
  ctx.quadraticCurveTo(-0.62, 0.20 + wag, -0.40, bend);
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  const deep = sp.id === 'sunperch' ? 0.30 : 0.19;
  ctx.moveTo(0.16, -deep * 0.86);
  ctx.quadraticCurveTo(-0.02, -deep * 1.45, -0.24, -deep * 0.8 + bend * 0.4);
  ctx.quadraticCurveTo(-0.04, -deep * 0.95, 0.16, -deep * 0.86);
  ctx.fill();

  // Body with a top-lit gradient.
  const grad = ctx.createLinearGradient(0, -0.32, 0, 0.32);
  grad.addColorStop(0, shade(sp.body, 34));
  grad.addColorStop(0.45, sp.body);
  grad.addColorStop(1, shade(sp.body, -30));
  bodyPath(ctx, sp, bend);
  ctx.fillStyle = grad;
  ctx.fill();
  drawPattern(ctx, sp, deep, bend);

  // Pectoral fin, rowing.
  ctx.fillStyle = shade(sp.fin, 18);
  ctx.save();
  ctx.translate(0.22, deep * 0.35);
  ctx.rotate(0.7 + Math.sin(t * 6 + 1) * 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0.09, 0.045, 0.11, 0, 0, 7);
  ctx.fill();
  ctx.restore();

  // Gill curve and mouth.
  ctx.strokeStyle = 'rgba(20,30,35,0.35)';
  ctx.lineWidth = 0.016;
  ctx.beginPath();
  ctx.arc(0.30, 0, deep * 0.78, -1.1, 1.1);
  ctx.stroke();
  ctx.beginPath();
  const snoutX = sp.id === 'pike' ? 0.62 : sp.id === 'mossback' ? 0.56 : 0.5;
  ctx.moveTo(snoutX, bend * 0.1);
  ctx.quadraticCurveTo(snoutX - 0.09, 0.035, snoutX - 0.15, 0.02);
  ctx.stroke();

  // Catfish whiskers / mossback barbels.
  if (sp.id === 'catfish' || sp.id === 'mossback') {
    ctx.strokeStyle = shade(sp.body, -40);
    ctx.lineWidth = 0.014;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(snoutX - 0.04, 0.03 * s);
      ctx.quadraticCurveTo(snoutX + 0.16, 0.10 * s + Math.sin(t * 3) * 0.02, snoutX + 0.26, 0.20 * s);
      ctx.stroke();
    }
  }
  // Pike teeth hint: pale jaw line.
  if (sp.id === 'pike') {
    ctx.strokeStyle = 'rgba(255,255,240,0.8)';
    ctx.lineWidth = 0.012;
    ctx.beginPath();
    ctx.moveTo(0.62, 0.02);
    ctx.lineTo(0.40, 0.05);
    ctx.stroke();
  }

  // Eye with a highlight — the thing that makes it alive.
  ctx.fillStyle = '#10181d';
  ctx.beginPath(); ctx.arc(0.36, -deep * 0.34, 0.034, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(0.372, -deep * 0.34 - 0.012, 0.012, 0, 7); ctx.fill();

  ctx.restore();
}

// A small silhouette for the log's undiscovered rows.
export function drawFishSilhouette(ctx, x, y, len, dir = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * len, len);
  ctx.fillStyle = 'rgba(160,180,195,0.35)';
  ctx.beginPath();
  ctx.moveTo(0.5, 0);
  ctx.bezierCurveTo(0.3, -0.2, -0.05, -0.2, -0.42, 0);
  ctx.bezierCurveTo(-0.05, 0.2, 0.3, 0.2, 0.5, 0);
  ctx.moveTo(-0.4, 0);
  ctx.lineTo(-0.64, -0.22);
  ctx.lineTo(-0.58, 0);
  ctx.lineTo(-0.64, 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

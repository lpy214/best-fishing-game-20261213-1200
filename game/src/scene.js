// Painting the lake: sky by the hour, hills, the dock and angler, cutaway water
// with weeds and light shafts, the line under tension, ripples and splashes.

import { VIEW, SKY_STOPS, GEAR } from './config.js';
import { spotOf, hourOf, ROD_TIP } from './fishing.js';
import { drawFish } from './fish-art.js';

const W = VIEW.width;
const H = VIEW.height;
const SURF = VIEW.surfaceY;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

// The palette for the current hour, lerped between the day's sky stops.
export function paletteAt(hour) {
  const stops = SKY_STOPS;
  if (hour <= stops[0].hour) return stops[0];
  for (let i = 1; i < stops.length; i++) {
    if (hour <= stops[i].hour) {
      const a = stops[i - 1];
      const b = stops[i];
      const t = (hour - a.hour) / (b.hour - a.hour);
      const out = { glow: a.glow + (b.glow - a.glow) * t };
      for (const k of ['skyTop', 'skyLow', 'sun', 'water', 'deep']) out[k] = mix(a[k], b[k], t);
      return out;
    }
  }
  return stops[stops.length - 1];
}

// --- Particles: splashes, ripples, bubbles, spray off a running fish --------
export function createFx() {
  const list = [];
  return {
    spawn(kind, x, y, dir = 1) {
      if (kind === 'splash') {
        for (let i = 0; i < 26; i++) {
          list.push({ kind: 'drop', x, y, vx: (Math.random() - 0.5) * 190, vy: -Math.random() * 230 - 40, life: 0.7, age: 0 });
        }
        list.push({ kind: 'ring', x, y: SURF, r: 6, life: 1.6, age: 0 });
        list.push({ kind: 'ring', x, y: SURF, r: 2, life: 2.2, age: -0.25 });
      } else if (kind === 'ring') {
        list.push({ kind: 'ring', x, y: SURF, r: 4, life: 1.3, age: 0 });
      } else if (kind === 'spray') {
        for (let i = 0; i < 14; i++) {
          list.push({ kind: 'drop', x, y, vx: -dir * Math.random() * 160, vy: -Math.random() * 170 - 30, life: 0.55, age: 0 });
        }
      } else if (kind === 'bubbles') {
        for (let i = 0; i < 8; i++) {
          list.push({ kind: 'bubble', x: x + (Math.random() - 0.5) * 50, y, vx: 0, vy: -26 - Math.random() * 30, life: 1.6, age: 0 });
        }
      }
    },
    draw(ctx, dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age > p.life) { list.splice(i, 1); continue; }
        if (p.age < 0) continue;
        const k = 1 - p.age / p.life;
        if (p.kind === 'drop') {
          p.vy += 640 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.fillStyle = `rgba(230,246,255,${0.85 * k})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, 7); ctx.fill();
        } else if (p.kind === 'ring') {
          p.r += 62 * dt;
          ctx.strokeStyle = `rgba(235,250,255,${0.55 * k})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.16, 0, 0, 7); ctx.stroke();
        } else if (p.kind === 'bubble') {
          p.y += p.vy * dt;
          p.x += Math.sin(p.age * 9) * 12 * dt;
          if (p.y < SURF + 6) { list.splice(i, 1); continue; }
          ctx.strokeStyle = `rgba(220,242,255,${0.6 * k})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, 7); ctx.stroke();
        }
      }
    },
  };
}

// --- Sky, hills, shore --------------------------------------------------------
function drawSky(ctx, g, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, SURF);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURF + 2);

  const hour = hourOf(g);
  const dayT = Math.max(0, Math.min(1, (hour - 6) / 15.5));
  const sunX = 180 + dayT * 940;
  const sunY = SURF - 40 - Math.sin(dayT * Math.PI) * 190;
  const night = hour >= 20.4;
  // Sun / moon disc with a halo that fattens at dusk.
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130 + pal.glow * 120);
  halo.addColorStop(0, night ? 'rgba(232,228,255,0.5)' : 'rgba(255,190,110,0.55)');
  halo.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, night ? 21 : 27, 0, 7); ctx.fill();
  if (night) {
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath(); ctx.arc(sunX + 11, sunY - 6, 18, 0, 7); ctx.fill();
    // Stars fade in with the dark.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173) % W;
      const sy = (i * 97) % 190;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(g.time * 1.4 + i));
      ctx.globalAlpha = tw * Math.min(1, (hour - 20) / 1.4);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Drifting cloud bands.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 331 + g.time * (4 + i * 1.6)) % (W + 340)) - 170;
    const cy = 44 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 120, 13, 0, 0, 7);
    ctx.ellipse(cx + 60, cy + 7, 84, 10, 0, 0, 7);
    ctx.fill();
  }
  // Far hills and a pine ridge, darkening as the light goes.
  const hill = mix('#3d5a52', '#131c33', pal.glow * 0.85);
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, SURF);
  ctx.quadraticCurveTo(300, SURF - 118, 620, SURF - 62);
  ctx.quadraticCurveTo(920, SURF - 128, W, SURF - 70);
  ctx.lineTo(W, SURF);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix('#2c463e', '#0d1526', pal.glow * 0.85);
  for (let i = 0; i < 46; i++) {
    const tx = 330 + i * 21 + ((i * 53) % 13);
    const ty = SURF - 46 - Math.sin(i * 0.55) * 26 - ((i * 31) % 17);
    const th = 26 + ((i * 41) % 22);
    ctx.beginPath();
    ctx.moveTo(tx, ty - th);
    ctx.lineTo(tx - 8, ty);
    ctx.lineTo(tx + 8, ty);
    ctx.closePath();
    ctx.fill();
  }
  // Birds heading home at dusk.
  if (hour > 16.5 && hour < 20.6) {
    ctx.strokeStyle = 'rgba(30,34,52,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const bx = ((g.time * 26 + i * 54) % (W + 200)) - 100;
      const by = 84 + i * 17 + Math.sin(g.time * 2 + i) * 5;
      const flap = Math.sin(g.time * 7 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - flap);
      ctx.quadraticCurveTo(bx, by + 3, bx, by);
      ctx.quadraticCurveTo(bx, by + 3, bx + 9, by - flap);
      ctx.stroke();
    }
  }
}

// --- Water: the cutaway half of the world -------------------------------------
function drawWater(ctx, g, pal) {
  const spot = spotOf(g);
  const grad = ctx.createLinearGradient(0, SURF, 0, H);
  grad.addColorStop(0, pal.water);
  grad.addColorStop(0.55, mix(pal.water.startsWith('#') ? pal.water : '#2c6274', '#0e2c3e', 0.45));
  grad.addColorStop(1, pal.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURF, W, H - SURF);
  // Spot tint wash so each place feels like different water.
  ctx.fillStyle = spot.tint + '30';
  ctx.fillRect(0, SURF, W, H - SURF);

  // Light shafts slanting down, stronger in bright hours.
  const shaftAlpha = 0.10 * (1 - pal.glow * 0.75);
  if (shaftAlpha > 0.015) {
    ctx.fillStyle = `rgba(255,240,200,${shaftAlpha})`;
    for (let i = 0; i < 6; i++) {
      const sx = 430 + i * 150 + Math.sin(g.time * 0.24 + i * 1.9) * 22;
      ctx.beginPath();
      ctx.moveTo(sx, SURF);
      ctx.lineTo(sx + 54, SURF);
      ctx.lineTo(sx + 150, H);
      ctx.lineTo(sx + 40, H);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Sun glitter path on the surface.
  const hour = hourOf(g);
  const dayT = Math.max(0, Math.min(1, (hour - 6) / 15.5));
  const sunX = 180 + dayT * 940;
  ctx.fillStyle = `rgba(255,214,150,${0.10 + pal.glow * 0.16})`;
  for (let i = 0; i < 26; i++) {
    const gy = SURF + 4 + i * 5.5;
    const spread = 16 + i * 4.2;
    const gx = sunX + Math.sin(g.time * 2.6 + i * 2.3) * spread * 0.5;
    ctx.fillRect(gx - spread / 2, gy, spread, 2.2);
  }
  // Lake bed: sand shelf, rocks, sunken log.
  ctx.fillStyle = mix('#5d6b52', '#1c2a33', pal.glow * 0.8);
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, VIEW.bedY - 6);
  ctx.quadraticCurveTo(420, VIEW.bedY - 30, 800, VIEW.bedY - 12);
  ctx.quadraticCurveTo(1080, VIEW.bedY + 2, W, VIEW.bedY - 16);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix('#49565c', '#16222b', pal.glow * 0.8);
  const rockCount = Math.floor(spot.rocks * 12);
  for (let i = 0; i < rockCount; i++) {
    const rx = 380 + ((i * 211) % 860);
    const rr = 13 + ((i * 37) % 26);
    ctx.beginPath();
    ctx.ellipse(rx, VIEW.bedY - 4, rr, rr * 0.55, 0, Math.PI, 0);
    ctx.fill();
  }
  // Weed beds swaying with the current — where the shallows fish hide.
  const weedCount = Math.floor(spot.weed * 30);
  ctx.lineWidth = 4.6;
  for (let i = 0; i < weedCount; i++) {
    const wx = 400 + ((i * 173) % 850);
    const wh = 80 + ((i * 61) % 170);
    const sway = Math.sin(g.time * 0.9 + i * 1.3) * 13;
    ctx.strokeStyle = i % 3 ? 'rgba(64,138,92,0.75)' : 'rgba(96,164,96,0.7)';
    ctx.beginPath();
    ctx.moveTo(wx, VIEW.bedY - 2);
    ctx.quadraticCurveTo(wx + sway * 0.4, VIEW.bedY - wh * 0.6, wx + sway, VIEW.bedY - wh);
    ctx.stroke();
  }
  // Surface line with travelling ripples.
  ctx.strokeStyle = 'rgba(240,252,255,0.75)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURF + Math.sin(x * 0.035 + g.time * 2.4) * 2.1;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// --- Dock, angler, rod ---------------------------------------------------------
function drawDockAndAngler(ctx, g, pal) {
  const dark = pal.glow;
  const wood = mix('#7a5a3d', '#3a2c33', dark * 0.7);
  const woodDark = mix('#5d4430', '#2b2029', dark * 0.7);
  // Pilings into the water.
  ctx.fillStyle = woodDark;
  for (const px of [36, 150, 262, 322]) ctx.fillRect(px, SURF - 6, 15, 150);
  // Deck planks.
  ctx.fillStyle = wood;
  ctx.fillRect(0, SURF - 22, 356, 17);
  ctx.fillStyle = woodDark;
  for (let x = 8; x < 356; x += 34) ctx.fillRect(x, SURF - 22, 3, 17);
  ctx.fillRect(0, SURF - 8, 356, 3);
  // Grassy bank behind.
  ctx.fillStyle = mix('#4d7247', '#1d2c33', dark * 0.8);
  ctx.beginPath();
  ctx.moveTo(0, SURF - 20);
  ctx.quadraticCurveTo(90, SURF - 74, 210, SURF - 46);
  ctx.quadraticCurveTo(300, SURF - 30, 356, SURF - 20);
  ctx.lineTo(0, SURF - 20);
  ctx.fill();
  // Reeds at the dock edge.
  ctx.strokeStyle = mix('#5d8a4e', '#24383a', dark * 0.8);
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const rx = 352 + i * 7;
    const sway = Math.sin(g.time * 1.3 + i) * 4;
    ctx.beginPath();
    ctx.moveTo(rx, SURF + 26);
    ctx.quadraticCurveTo(rx + sway, SURF - 40, rx + sway * 1.6, SURF - 74 - (i % 4) * 9);
    ctx.stroke();
  }
  // Tackle box and creel basket on the deck.
  ctx.fillStyle = '#a63d2a';
  ctx.fillRect(96, SURF - 46, 52, 24);
  ctx.fillStyle = '#7e2d1e';
  ctx.fillRect(96, SURF - 46, 52, 6);
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(168, SURF - 22);
  ctx.lineTo(176, SURF - 52);
  ctx.lineTo(216, SURF - 52);
  ctx.lineTo(224, SURF - 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9a7c46';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(172 + i * 3, SURF - 30 - i * 6);
    ctx.lineTo(220 - i * 3, SURF - 30 - i * 6);
    ctx.stroke();
  }
  if (g.creel.length > 0) {
    // A tail flops out of the creel for every few fish inside.
    const flop = Math.sin(g.time * 5) * 0.5;
    ctx.save();
    ctx.translate(196, SURF - 52);
    ctx.rotate(-0.5 + flop * 0.3);
    ctx.fillStyle = '#8fb6c9';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-16, -13); ctx.lineTo(-13, 0); ctx.lineTo(-16, 13);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Lantern on its post once bought (or a candle jar before that, at dusk).
  const lanternTier = g.gear.lantern;
  if (lanternTier > 0 || dark > 0.55) {
    const lx = 58;
    const ly = SURF - 96;
    ctx.fillStyle = woodDark;
    ctx.fillRect(lx - 3, ly, 6, 76);
    const glowR = lanternTier === 2 ? 190 : lanternTier === 1 ? 130 : 70;
    const glow = ctx.createRadialGradient(lx, ly - 12, 2, lx, ly - 12, glowR);
    glow.addColorStop(0, `rgba(255,196,110,${0.5 * Math.max(dark, 0.35)})`);
    glow.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - glowR, ly - 12 - glowR, glowR * 2, glowR * 2);
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(lx - 10, ly - 26, 20, 26);
    ctx.fillStyle = '#ffd98a';
    const flicker = 0.85 + Math.sin(g.time * 11) * 0.15;
    ctx.globalAlpha = flicker;
    ctx.fillRect(lx - 6, ly - 21, 12, 16);
    ctx.globalAlpha = 1;
    // Moths around the good lantern.
    if (lanternTier === 2) {
      ctx.fillStyle = 'rgba(255,240,210,0.9)';
      for (let i = 0; i < 5; i++) {
        const a = g.time * (1.6 + i * 0.3) + i * 2.2;
        ctx.beginPath();
        ctx.ellipse(lx + Math.cos(a) * (22 + i * 5), ly - 14 + Math.sin(a * 1.7) * 12, 3.4, 2, a, 0, 7);
        ctx.fill();
      }
    }
  }

  drawAngler(ctx, g, dark);
}

function drawAngler(ctx, g, dark) {
  const baseX = 252;
  const baseY = SURF - 22;
  const lean = g.phase === 'reel' ? (g.inputLean || 0) * 7 : 0;
  const bob = Math.sin(g.time * 1.6) * 1.6;
  const coat = mix('#b5542c', '#5e3244', dark * 0.55);
  const trousers = mix('#3d4a5c', '#232a3d', dark * 0.55);
  const skin = mix('#e0aa7e', '#9a6a58', dark * 0.4);
  ctx.save();
  ctx.translate(baseX + lean, baseY + bob * 0.4);
  // Legs and boots.
  ctx.strokeStyle = trousers;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -52); ctx.lineTo(-12, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(20, -4); ctx.stroke();
  ctx.fillStyle = '#2e2a26';
  ctx.fillRect(-22, -7, 20, 7);
  ctx.fillRect(12, -7, 22, 7);
  // Coat body, leaning into the cast or the fight.
  const bodyLean = g.phase === 'charge' ? -0.16 - g.power * 0.14
    : g.phase === 'reel' ? 0.14 + Math.min(0.2, (g.fight?.tension ?? 0) / 500)
    : 0.05;
  ctx.save();
  ctx.translate(2, -52);
  ctx.rotate(bodyLean);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-15, 4);
  ctx.quadraticCurveTo(-17, -44, -6, -62);
  ctx.quadraticCurveTo(8, -70, 16, -58);
  ctx.quadraticCurveTo(19, -26, 14, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-15, -14, 31, 5);
  // Head, hat, scarf.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(8, -76, 13, 0, 7); ctx.fill();
  ctx.fillStyle = mix('#d9b45c', '#7a5c33', dark * 0.5);
  ctx.beginPath(); ctx.ellipse(8, -86, 21, 5.5, -0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, -90, 12, 8, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#31556e';
  ctx.fillRect(-3, -66, 24, 8);
  // Arms to the rod grip.
  ctx.strokeStyle = coat;
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, -52); ctx.lineTo(34, -38); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -44); ctx.lineTo(28, -28); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(35, -38, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(29, -28, 5.5, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();

  drawRod(ctx, g, dark);
}

// The rod bends with charge and with line tension; its tip is where line begins.
export function rodTipFor(g) {
  if (g.phase === 'charge') {
    return { x: ROD_TIP.x - 66 - g.power * 60, y: ROD_TIP.y - 34 + g.power * 26 };
  }
  if (g.phase === 'reel' && g.fight) {
    const bend = Math.min(1, g.fight.tension / 130);
    return { x: ROD_TIP.x + 14 + bend * 34, y: ROD_TIP.y + 16 + bend * 44 };
  }
  if (g.phase === 'cast') return { x: ROD_TIP.x + 26, y: ROD_TIP.y + 8 };
  return { ...ROD_TIP };
}

function drawRod(ctx, g, dark) {
  const grip = { x: 288, y: SURF - 62 };
  const tip = rodTipFor(g);
  const mid = {
    x: (grip.x + tip.x) / 2 + 6,
    y: (grip.y + tip.y) / 2 - 26 + (g.phase === 'reel' ? 22 : 0),
  };
  ctx.strokeStyle = mix('#6e4a2f', '#33262e', dark * 0.6);
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 12);
  ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(240,230,210,0.5)';
  for (const t of [0.35, 0.6, 0.85]) {
    const px = (1 - t) * (1 - t) * grip.x + 2 * (1 - t) * t * mid.x + t * t * tip.x;
    const py = (1 - t) * (1 - t) * grip.y + 2 * (1 - t) * t * mid.y + t * t * tip.y;
    ctx.beginPath(); ctx.arc(px, py + 4, 3.4, 0, 7); ctx.stroke();
  }
  // Reel spool.
  ctx.fillStyle = '#39424c';
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 9, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8d2da';
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 9, 3.4, 0, 7); ctx.fill();
}

// --- Line, bobber, fish ---------------------------------------------------------
function drawLineAndFish(ctx, g) {
  const tip = rodTipFor(g);
  // Ambient fish first, dimmer with depth.
  for (const f of g.ambient) {
    const depthK = (f.y - SURF) / (H - SURF);
    drawFish(ctx, f.sp, f.x, f.y, f.len, f.dir, g.time + f.phase, 0, 0.66 - depthK * 0.3);
  }

  const target = g.phase === 'reel' && g.fight
    ? { x: g.fight.x + g.fight.dir * (36 + g.fight.sp.length * 54), y: g.fight.y - 4 }
    : g.bobber
      ? { x: g.bobber.x, y: g.phase === 'cast' || g.phase === 'bite' ? g.bobber.y : SURF }
      : null;

  if (target) {
    const tensionK = g.phase === 'reel' && g.fight ? Math.min(1, g.fight.tension / 120) : 0.12;
    const sag = (1 - tensionK) * 46;
    ctx.strokeStyle = g.phase === 'reel' && g.fight && g.fight.tension > 92
      ? 'rgba(255,120,90,0.95)' : 'rgba(245,250,255,0.88)';
    ctx.lineWidth = g.phase === 'reel' ? 2.1 : 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag - 30, target.x, target.y);
    ctx.stroke();
    // Leader below the float to the bait.
    if (g.bobber && g.phase !== 'reel' && g.phase !== 'cast') {
      ctx.strokeStyle = 'rgba(245,250,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(g.bobber.x, SURF);
      ctx.quadraticCurveTo(g.bobber.x + 7, (SURF + g.bobber.y) / 2, g.bobber.x, g.bobber.y);
      ctx.stroke();
      // The bait itself: worm curl, corn, spinner flash, or a glowing grub.
      const bait = g.gear.bait;
      ctx.save();
      ctx.translate(g.bobber.x, g.bobber.y);
      if (bait === 'glow') {
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 42);
        glow.addColorStop(0, 'rgba(150,255,190,0.75)');
        glow.addColorStop(1, 'rgba(150,255,190,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-42, -42, 84, 84);
        ctx.fillStyle = '#b8ffd2';
        ctx.beginPath(); ctx.ellipse(0, 2, 4.5, 7, 0.4, 0, 7); ctx.fill();
      } else if (bait === 'spinner') {
        ctx.fillStyle = '#e0a458';
        ctx.save();
        ctx.rotate(g.time * 7);
        ctx.beginPath(); ctx.ellipse(0, 3, 3.4, 9, 0, 0, 7); ctx.fill();
        ctx.restore();
      } else if (bait === 'corn') {
        ctx.fillStyle = '#f7c948';
        for (const [cx, cy] of [[-3, 0], [3, 2], [0, 6]]) {
          ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, 7); ctx.fill();
        }
      } else {
        ctx.strokeStyle = '#c96f5a';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.quadraticCurveTo(7, 3, 0, 8);
        ctx.quadraticCurveTo(-6, 12, 1, 15);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // The visiting fish, nosing toward the bait.
  if (g.visitor && (g.phase === 'wait' || g.phase === 'bite')) {
    const v = g.visitor;
    const len = 46 + v.sp.length * 60 + Math.min(30, v.kg * 6);
    const tilt = g.phase === 'bite' ? -0.13 : Math.sin(g.time * 1.8) * 0.07;
    drawFish(ctx, v.sp, v.x, v.y, len, v.dir, g.time * 1.15, tilt, 0.96);
  }

  // The hooked fish, thrashing on the line.
  if (g.phase === 'reel' && g.fight) {
    const f = g.fight;
    const len = 62 + f.sp.length * 86 + Math.min(52, f.kg * 8);
    const thrash = Math.sin(g.time * 9) * (f.surge > 0 ? 0.34 : 0.16);
    const nearSurface = f.y < SURF + 92;
    drawFish(ctx, f.sp, f.x, f.y, len, f.dir, g.time * 1.7, thrash, 1);
    if (nearSurface && f.surge > 0) {
      ctx.strokeStyle = 'rgba(240,250,255,0.8)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(f.x, SURF, len * 0.42, 9, 0, 0, 7);
      ctx.stroke();
    }
  }

  // Bobber: red-and-white, dipping on nibbles, plunging on the bite.
  if (g.bobber && g.phase !== 'reel') {
    const b = g.bobber;
    let by = g.phase === 'cast' ? b.y : SURF + Math.sin(g.time * 2.4 + b.x * 0.02) * 2.4;
    if (g.nibbling > 0) by += Math.sin((0.55 - g.nibbling) / 0.55 * Math.PI) * 9;
    if (g.phase === 'bite') by += 25 + Math.sin(g.time * 26) * 3;
    ctx.save();
    ctx.translate(b.x, by);
    ctx.rotate(Math.sin(g.time * 2.1) * 0.14);
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath(); ctx.arc(0, 2, 9, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#d63c2a';
    ctx.beginPath(); ctx.arc(0, 2, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(-1.4, -17, 2.8, 9);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(0, -18, 3.6, 0, 7); ctx.fill();
    ctx.restore();
    if (g.phase === 'bite') {
      // The strike signal: a shout of rings and a bold mark.
      ctx.strokeStyle = 'rgba(255,210,62,0.95)';
      ctx.lineWidth = 3.4;
      const rr = 20 + Math.sin(g.time * 14) * 5;
      ctx.beginPath(); ctx.ellipse(b.x, SURF, rr, rr * 0.2, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = 'rgba(60,30,0,0.85)';
      ctx.lineWidth = 5;
      ctx.font = '900 54px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.strokeText('!', b.x, SURF - 44);
      ctx.fillText('!', b.x, SURF - 44);
    }
  }
}

// Aim guide while idle: a dotted arc to where this power would land, plus the
// depth marker, so spots/depth/power choices are readable before committing.
function drawAimGuide(ctx, g) {
  if (g.overlay || (g.phase !== 'aim' && g.phase !== 'charge')) return;
  const rod = GEAR.rod[g.gear.rod];
  const power = g.phase === 'charge' ? g.power : 0.55;
  const targetX = Math.min(1215, ROD_TIP.x + 260 + power * 560 * rod.cast);
  const [lo, hi] = spotOf(g).depthRange;
  const depthY = lo + g.aimDepth * (hi - lo);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 1; i < 22; i++) {
    const t = i / 22;
    const x = ROD_TIP.x + (targetX - ROD_TIP.x) * t;
    const y = ROD_TIP.y + (SURF - ROD_TIP.y) * t - Math.sin(t * Math.PI) * (120 + power * 90);
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,210,62,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(targetX, SURF);
  ctx.lineTo(targetX, depthY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(targetX, depthY, 7, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(255,226,150,0.95)';
  ctx.font = '600 15px Georgia, serif';
  ctx.textAlign = 'center';
  const depthM = ((depthY - SURF) / 52).toFixed(1);
  ctx.fillText(`bait ${depthM} m`, targetX, depthY + 26);
}

// The whole frame, back to front.
export function drawScene(ctx, g, fx, dt) {
  const pal = paletteAt(hourOf(g));
  drawSky(ctx, g, pal);
  drawWater(ctx, g, pal);
  drawLineAndFish(ctx, g);
  drawDockAndAngler(ctx, g, pal);
  drawAimGuide(ctx, g);
  fx.draw(ctx, dt);
  // Vignette to seat the mood.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,10,20,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

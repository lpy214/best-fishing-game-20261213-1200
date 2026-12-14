// Interface that stays out of the water: a top bar, spot tabs, meters at the
// frame's edge, and panels (shop, log, catch card) that open over the shore.

import { SPOTS, SPECIES, GEAR, RARITY_COLOR, VIEW, phaseName } from './config.js';
import { spotOf, hourOf, creelValue, dayValue } from './fishing.js';
import { drawFish, drawFishSilhouette } from './fish-art.js';

const W = VIEW.width;
const SERIF = 'Georgia, "Times New Roman", serif';

function panel(ctx, x, y, w, h, fill = 'rgba(16,26,36,0.92)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,210,140,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#f2ead8', align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${SERIF}`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
export function clockLabel(g) {
  const h = Math.floor(g.clock / 60);
  const m = Math.floor(g.clock % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function button(g, ctx, x, y, w, h, label, action, active = false) {
  ctx.fillStyle = active ? 'rgba(255,190,90,0.92)' : 'rgba(24,38,52,0.88)';
  ctx.strokeStyle = 'rgba(255,210,140,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, 16, active ? '#2a1c08' : '#f2ead8', 'center', 700);
  g.uiButtons.push({ x, y, w, h, action });
}

// Top bar: title, day/clock/phase, coins, creel, catch count, panel buttons.
function drawTopBar(ctx, g) {
  ctx.fillStyle = 'rgba(10,18,28,0.82)';
  ctx.fillRect(0, 0, W, 54);
  ctx.fillStyle = 'rgba(255,210,140,0.5)';
  ctx.fillRect(0, 54, W, 2);
  text(ctx, 'LAST LIGHT LAKE', 18, 36, 24, '#ffd98a', 'left', 900);
  text(ctx, `Day ${g.day} · ${clockLabel(g)} · ${phaseName(hourOf(g))}`, 292, 35, 19, '#dcebf2');
  // Coin purse.
  ctx.fillStyle = '#f7c948';
  ctx.beginPath(); ctx.arc(600, 27, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a5a10';
  ctx.font = `900 14px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('c', 600, 32);
  text(ctx, `${g.coins} coins`, 618, 35, 19, '#ffe9b0');
  text(ctx, `Creel ${g.creel.length} fish · ${creelValue(g)}c`, 756, 35, 19, '#dcebf2');
  text(ctx, `Caught today ${g.dayCatch.length}`, 980, 35, 19, '#b8e6c8');
  button(g, ctx, 1146, 9, 56, 36, 'Shop', 'shop', g.overlay === 'shop');
  button(g, ctx, 1208, 9, 56, 36, 'Log', 'log', g.overlay === 'log');
}

// Spot tabs under the bar on the shore side; the active water is lit.
function drawSpotTabs(ctx, g) {
  SPOTS.forEach((spot, i) => {
    const x = 16 + i * 196;
    const active = g.spot === i;
    ctx.fillStyle = active ? 'rgba(255,190,90,0.94)' : 'rgba(16,28,40,0.78)';
    ctx.strokeStyle = 'rgba(255,210,140,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, 64, 188, 40, 10);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${spot.key}  ${spot.name}`, x + 94, 90, 17, active ? '#2a1c08' : '#e8f0f2', 'center', 800);
    g.uiButtons.push({ x, y: 64, w: 188, h: 40, action: `spot:${i}` });
  });
  // Bait on the hook, beside the tabs.
  const bait = GEAR.bait.find((b) => b.id === g.gear.bait);
  text(ctx, `Bait: ${bait.name}  (Q to change)`, 616, 90, 16, 'rgba(240,248,255,0.92)');
}

// Compact day log card — what the day has been worth so far, always in frame
// once something is caught, so the tally is part of the scene.
function drawDayLogCard(ctx, g) {
  if (g.dayCatch.length === 0 || g.overlay) return;
  const rows = g.dayCatch.slice(-4).reverse();
  const x = W - 284;
  const y = 64;
  const h = 64 + rows.length * 24;
  panel(ctx, x, y, 268, h, 'rgba(12,22,34,0.84)');
  text(ctx, `DAY ${g.day} LOG`, x + 14, y + 26, 15, '#ffd98a', 'left', 900);
  text(ctx, `${dayValue(g)}c`, x + 254, y + 26, 17, '#ffe9b0', 'right', 900);
  rows.forEach((f, i) => {
    const sp = SPECIES.find((s) => s.id === f.spId);
    drawFish(ctx, sp, x + 30, y + 48 + i * 24, 34, 1, g.time + i, 0, 0.95);
    text(ctx, sp.name, x + 56, y + 53 + i * 24, 14.5, '#e8f0f2');
    text(ctx, `${f.kg.toFixed(2)} kg · ${f.value}c`, x + 254, y + 53 + i * 24, 13.5, '#b8d4e2', 'right');
  });
  text(ctx, `${g.dayCatch.length} caught · creel ${creelValue(g)}c unsold`, x + 14, y + h - 10, 13, '#9fb8c4');
}

// Bottom hint line: one sentence telling the hands what to do next.
function hintFor(g) {
  if (g.overlay === 'shop') return 'Click a row to buy or equip · B / Esc to close · sell the creel to fund the good rod';
  if (g.overlay === 'log') return 'Every species in the lake, and your best of each · L / Esc to close';
  if (g.overlay === 'help') return 'Esc to close';
  switch (g.phase) {
    case 'aim': return 'Hold SPACE / mouse to charge the cast, release to throw · W/S set bait depth · 1-3 change spot · B shop · L log';
    case 'charge': return 'Release to cast — further is deeper water and warier fish';
    case 'cast': return '…';
    case 'wait': return g.nibbling > 0
      ? 'A nibble — do NOT strike. Wait for the float to plunge.'
      : 'Watch the float. Nibbles lie; the plunge is the bite. SPACE reels in empty.';
    case 'bite': return 'STRIKE! SPACE / click — now!';
    case 'reel': return 'Hold SPACE to reel · release when it runs · lean A/D with the fish to unload the line';
    case 'caught': return 'SPACE to cast again · B to sell and upgrade';
    case 'dayend': return 'SPACE to start the next day';
    default: return '';
  }
}
function drawHint(ctx, g) {
  ctx.fillStyle = 'rgba(8,14,22,0.78)';
  ctx.fillRect(0, VIEW.height - 38, W, 38);
  text(ctx, hintFor(g), W / 2, VIEW.height - 14, 16.5, '#e8f0f2', 'center', 600);
  if (g.toast && g.time < g.toast.until) {
    const w = ctx.measureText(g.toast.text).width + 90;
    panel(ctx, W / 2 - w / 2, 116, w, 40, 'rgba(30,24,14,0.9)');
    text(ctx, g.toast.text, W / 2, 142, 17, '#ffe9b0', 'center', 700);
  }
}

// Cast power: a vertical gauge by the angler, green in the sweet water.
function drawPowerMeter(ctx, g) {
  if (g.overlay || (g.phase !== 'charge' && g.phase !== 'aim')) return;
  const x = 176;
  const y = 150;
  const h = 150;
  panel(ctx, x - 12, y - 34, 64, h + 62, 'rgba(12,22,34,0.8)');
  text(ctx, 'CAST', x + 20, y - 12, 14, '#ffd98a', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, 40, h);
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#7fd48a');
  grad.addColorStop(0.65, '#ffd23e');
  grad.addColorStop(1, '#e4572e');
  ctx.fillStyle = grad;
  const fill = (g.phase === 'charge' ? g.power : 0) * h;
  ctx.fillRect(x, y + h - fill, 40, fill);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(x, y, 40, h);
  text(ctx, g.phase === 'charge' ? `${Math.round(g.power * 100)}%` : 'hold', x + 20, y + h + 22, 14, '#e8f0f2', 'center', 700);
}

// Tension: the heart of the fight. Green holds, red snaps, empty shakes free.
function drawTensionMeter(ctx, g) {
  if (g.phase !== 'reel' || !g.fight) return;
  const f = g.fight;
  const snapAt = GEAR.line[g.gear.line].snap + GEAR.rod[g.gear.rod].forgive;
  const w = 560;
  const x = W / 2 - w / 2;
  const y = VIEW.height - 104;
  panel(ctx, x - 16, y - 48, w + 32, 94, 'rgba(12,22,34,0.88)');
  const running = f.surge > 0;
  const gathering = f.telegraph > 0;
  const label = running
    ? `IT RUNS ${f.dir > 0 ? '▶ lean D' : '◀ lean A'} — give it line!`
    : gathering
      ? 'It gathers itself… ease off'
      : 'Calm water — reel it in';
  text(ctx, label, W / 2, y - 24, 18, running ? '#ff9a7a' : gathering ? '#ffd23e' : '#b8e6c8', 'center', 900);
  // Zones: slack (left), sweet, strain, snap.
  const zones = [
    [0, 0.12, '#5a7a96'], [0.12, 0.62, '#58b368'], [0.62, 0.85, '#e8b93d'], [0.85, 1, '#d63c2a'],
  ];
  for (const [a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(x + a * w, y, (b - a) * w, 20);
  }
  ctx.globalAlpha = 1;
  const k = Math.min(1, f.tension / snapAt);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(x + k * w, y - 7);
  ctx.lineTo(x + k * w - 8, y - 19);
  ctx.lineTo(x + k * w + 8, y - 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + k * w - 2, y, 4, 20);
  text(ctx, 'slack', x + 4, y + 36, 12.5, '#9fb8c4');
  text(ctx, 'LINE TENSION', W / 2, y + 36, 13, '#dcebf2', 'center', 800);
  text(ctx, 'snap!', x + w - 4, y + 36, 12.5, '#ff9a7a', 'right');
  // Distance to the bank as a fish icon walking the bar's top edge.
  text(ctx, `to the bank ${Math.max(0, Math.round((1 - f.progress) * 38))} m`, x + w, y - 24, 14, '#9fb8c4', 'right');
}

// The catch card: the fish, its name, its weight, what it adds to the day.
function drawCatchCard(ctx, g) {
  if (g.phase !== 'caught' || !g.lastCatch || g.overlay) return;
  const c = g.lastCatch;
  const x = W / 2 - 300;
  const y = 118;
  panel(ctx, x, y, 600, 366, 'rgba(14,24,36,0.94)');
  ctx.fillStyle = RARITY_COLOR[c.sp.rarity];
  ctx.beginPath();
  ctx.roundRect(x + 24, y + 20, 196, 30, 8);
  ctx.fill();
  text(ctx, c.trophy ? `${c.sp.rarity.toUpperCase()} · TROPHY` : c.sp.rarity.toUpperCase(),
    x + 122, y + 41, 15, '#16202c', 'center', 900);
  text(ctx, `Catch #${c.count}`, x + 576, y + 41, 16, '#9fb8c4', 'right', 700);
  // Water tank backdrop for the portrait.
  const grad = ctx.createLinearGradient(0, y + 62, 0, y + 218);
  grad.addColorStop(0, 'rgba(70,150,170,0.5)');
  grad.addColorStop(1, 'rgba(18,52,72,0.65)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 24, y + 62, 552, 156, 12);
  ctx.fill();
  const len = Math.min(322, 190 + c.sp.length * 120 + Math.min(60, c.kg * 9));
  drawFish(ctx, c.sp, W / 2, y + 140 + Math.sin(g.time * 2.4) * 5, len, 1, g.time * 1.3, Math.sin(g.time * 2.4) * 0.05);
  text(ctx, c.sp.name, W / 2, y + 262, 38, '#fff6e0', 'center', 900);
  text(ctx, c.sp.latin, W / 2, y + 288, 17, '#9fb8c4', 'center', 500);
  const cm = Math.round(14 + c.sp.length * 30 + c.kg * 4.5);
  text(ctx, `${c.kg.toFixed(2)} kg · ${cm} cm · worth ${c.value} coins`,
    W / 2, y + 320, 21, '#ffe9b0', 'center', 800);
  text(ctx, `Into the creel — today: ${c.dayCount} fish, ${dayValue(g)}c of catch. SPACE to cast again.`,
    W / 2, y + 344, 15.5, '#b8d4e2', 'center');
}

// The tackle shop: gear tiers, baits, and the creel counter.
function drawShop(ctx, g) {
  if (g.overlay !== 'shop') return;
  const x = 190;
  const y = 72;
  const w = 900;
  const h = 592;
  panel(ctx, x, y, w, h, 'rgba(14,24,36,0.96)');
  text(ctx, 'THE TACKLE SHOP', x + 28, y + 42, 30, '#ffd98a', 'left', 900);
  text(ctx, 'Marta weighs your creel and sells you better ways to empty the lake.', x + 28, y + 68, 16, '#9fb8c4');
  text(ctx, `${g.coins} coins`, x + w - 28, y + 42, 24, '#ffe9b0', 'right', 900);
  // Creel counter.
  const cy = y + 88;
  ctx.fillStyle = 'rgba(255,190,90,0.13)';
  ctx.beginPath(); ctx.roundRect(x + 24, cy, w - 48, 58, 10); ctx.fill();
  text(ctx, `Creel: ${g.creel.length} fish worth ${creelValue(g)} coins`, x + 44, cy + 37, 19, '#f2ead8', 'left', 700);
  if (g.creel.length > 0) {
    const bySpecies = {};
    for (const f of g.creel) bySpecies[f.spId] = (bySpecies[f.spId] || 0) + 1;
    const summary = Object.entries(bySpecies)
      .map(([id, n]) => `${n}× ${SPECIES.find((s) => s.id === id).name}`).join(' · ');
    text(ctx, summary.slice(0, 74), x + 44, cy + 54, 13.5, '#9fb8c4');
  }
  button(g, ctx, x + w - 224, cy + 9, 180, 40, `Sell creel +${creelValue(g)}c`, 'sell', g.creel.length > 0);

  const categories = [
    ['rod', 'Rod — cast further, forgive more'],
    ['line', 'Line — where it snaps'],
    ['lantern', 'Lantern — the night bite'],
    ['bait', 'Bait — who comes looking'],
  ];
  let rowY = cy + 78;
  for (const [cat, title] of categories) {
    text(ctx, title, x + 28, rowY + 16, 16, '#ffd98a', 'left', 900);
    rowY += 24;
    const items = GEAR[cat];
    const colW = (w - 48) / items.length;
    items.forEach((item, i) => {
      const ix = x + 24 + i * colW;
      const owned = cat === 'bait' ? g.gear.baitOwned.includes(item.id) : i <= g.gear[cat];
      const equipped = cat === 'bait' ? g.gear.bait === item.id : i === g.gear[cat];
      const next = cat === 'bait' ? !owned : i === g.gear[cat] + 1;
      ctx.fillStyle = equipped ? 'rgba(88,179,104,0.30)' : next ? 'rgba(255,210,140,0.12)' : 'rgba(255,255,255,0.05)';
      ctx.strokeStyle = equipped ? '#58b368' : 'rgba(255,210,140,0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(ix + 3, rowY, colW - 6, 62, 9);
      ctx.fill();
      ctx.stroke();
      text(ctx, item.name, ix + colW / 2, rowY + 22, 14.5, '#f2ead8', 'center', 800);
      const detail = cat === 'rod' ? `reach ×${item.cast.toFixed(2)}`
        : cat === 'line' ? `snaps at ${item.snap}`
        : cat === 'lantern' ? `night bite ×${item.nightBite}`
        : item.note.split('.')[0];
      text(ctx, detail, ix + colW / 2, rowY + 40, 12.5, '#9fb8c4', 'center');
      text(ctx, equipped ? (cat === 'bait' ? 'ON THE HOOK' : 'EQUIPPED')
        : owned ? (cat === 'bait' ? 'owned — click to use' : 'owned')
        : `${item.price} coins`, ix + colW / 2, rowY + 56, 13,
        equipped ? '#8fe6a8' : g.coins >= item.price ? '#ffe9b0' : '#c47a6a', 'center', 800);
      g.uiButtons.push({ x: ix + 3, y: rowY, w: colW - 6, h: 62, action: `buy:${cat}:${i}` });
    });
    rowY += 74;
  }
  if (g.shopMessage) text(ctx, g.shopMessage, x + w / 2, y + h - 18, 16, '#ffe9b0', 'center', 700);
}

// The catch log: every species, found or still a rumour, plus the day's worth.
function drawLog(ctx, g) {
  if (g.overlay !== 'log') return;
  const x = 240;
  const y = 84;
  const w = 800;
  const h = 560;
  panel(ctx, x, y, w, h, 'rgba(14,24,36,0.96)');
  text(ctx, 'THE CATCH LOG', x + 28, y + 42, 30, '#ffd98a', 'left', 900);
  const found = SPECIES.filter((s) => g.log[s.id]).length;
  text(ctx, `${found} of ${SPECIES.length} species · ${g.totalCaught} fish all time`, x + w - 28, y + 42, 17, '#b8d4e2', 'right', 700);
  SPECIES.forEach((sp, i) => {
    const ry = y + 66 + i * 52;
    const rec = g.log[sp.id];
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(x + 20, ry, w - 40, 46, 9); ctx.fill();
    if (rec) drawFish(ctx, sp, x + 86, ry + 23, 92, 1, g.time + i * 1.7, 0, 0.98);
    else drawFishSilhouette(ctx, x + 86, ry + 23, 92, 1);
    text(ctx, rec ? sp.name : '??? — not yet caught', x + 150, ry + 21, 18, rec ? '#f2ead8' : '#7a8fa0', 'left', 800);
    text(ctx, rec ? sp.latin : `rumoured in ${sp.spots.map((id) => SPOTS.find((s) => s.id === id).name).join(' / ')}`,
      x + 150, ry + 39, 13, '#9fb8c4');
    ctx.fillStyle = RARITY_COLOR[sp.rarity];
    ctx.beginPath(); ctx.roundRect(x + 430, ry + 11, 104, 24, 7); ctx.fill();
    text(ctx, sp.rarity.toUpperCase(), x + 482, ry + 28, 12.5, '#16202c', 'center', 900);
    text(ctx, rec ? `${rec.count} caught · best ${rec.bestKg.toFixed(2)} kg` : '—',
      x + w - 36, ry + 29, 16, '#ffe9b0', 'right', 700);
  });
  const dy = y + h - 52;
  text(ctx, `Today (day ${g.day}): ${g.dayCatch.length} fish · ${dayValue(g)}c of catch · creel ${creelValue(g)}c unsold · purse ${g.coins}c`,
    x + w / 2, dy + 18, 17, '#b8e6c8', 'center', 800);
}

// Help: the whole game on one card.
function drawHelp(ctx, g) {
  if (g.overlay !== 'help') return;
  const x = 290;
  const y = 96;
  panel(ctx, x, y, 700, 520, 'rgba(14,24,36,0.97)');
  text(ctx, 'HOW TO FISH LAST LIGHT LAKE', x + 350, y + 46, 26, '#ffd98a', 'center', 900);
  const lines = [
    ['Cast', 'Hold SPACE / mouse to charge, release to throw. W/S (or wheel) sets how deep the bait sinks.'],
    ['Spots & hours', 'Keys 1-3 move along the bank. Species keep their own water and their own hours —'],
    ['', 'dawn trout, dusk koi, deep catfish after dark. The log hints where rumours live.'],
    ['The bite', 'The float dips for nibbles — striking then spooks the fish. When it PLUNGES with a !,'],
    ['', 'strike at once. Rarer fish give you less time.'],
    ['The fight', 'Hold to reel, but when the fish runs (watch it gather first) let go and lean A/D'],
    ['', 'with it. Tension in the red snaps the line; too much slack shakes the hook.'],
    ['The day', 'Fish go in the creel. Sell them at the shop (B) for rods, line, bait and a lantern.'],
    ['', 'At 22:00 the day is tallied. Tomorrow the lake resets — your gear and log remain.'],
    ['Keys', 'SPACE cast/strike/reel · A/D lean · W/S depth · Q bait · 1-3 spots · B shop · L log · M mute'],
  ];
  lines.forEach(([head, body], i) => {
    const ly = y + 92 + i * 38;
    if (head) text(ctx, head, x + 36, ly, 17, '#ffd98a', 'left', 900);
    text(ctx, body, x + 168, ly, 15.5, '#e8f0f2');
  });
}

// Day-end tally: what the day was worth, in full.
function drawDayEnd(ctx, g) {
  if (g.phase !== 'dayend') return;
  const x = W / 2 - 320;
  const y = 110;
  panel(ctx, x, y, 640, 430, 'rgba(12,18,34,0.96)');
  text(ctx, `DAY ${g.day} — LAST LIGHT`, W / 2, y + 52, 32, '#ffd98a', 'center', 900);
  const best = g.dayCatch.reduce((a, f) => (!a || f.kg > a.kg ? f : a), null);
  const rows = [
    ['Fish caught', `${g.dayCatch.length}`],
    ['Value of the catch', `${dayValue(g)} coins`],
    ['Sold at the counter', `${g.dayEarned} coins`],
    ['Purse for tomorrow', `${g.coins} coins`],
    ['Best fish', best ? `${SPECIES.find((s) => s.id === best.spId).name}, ${best.kg.toFixed(2)} kg` : 'the one that got away'],
    ['Species in the log', `${SPECIES.filter((s) => g.log[s.id]).length} of ${SPECIES.length}`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 104 + i * 42;
    text(ctx, k, x + 56, ry, 19, '#9fb8c4');
    text(ctx, v, x + 584, ry, 19, '#f2ead8', 'right', 800);
  });
  if (best) {
    const sp = SPECIES.find((s) => s.id === best.spId);
    drawFish(ctx, sp, W / 2, y + 372, 210, 1, g.time, 0, 0.95);
  }
  text(ctx, 'SPACE — dawn, day ' + (g.day + 1), W / 2, y + 412, 18, '#ffe9b0', 'center', 900);
}

// Title card for the first moments, gone once you cast.
function drawTitle(ctx, g) {
  if (!g.showTitle || g.overlay) return;
  const a = Math.min(1, g.titleAge / 0.8) * (g.titleAge > 5.4 ? Math.max(0, 1 - (g.titleAge - 5.4)) : 1);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,16,28,0.55)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 360, 128, 720, 150, 18); ctx.fill();
  text(ctx, 'Last Light Lake', W / 2, 196, 58, '#fff2d8', 'center', 900);
  text(ctx, 'One lake, three spots, eight species — and the light is going.', W / 2, 232, 19, '#dcebf2', 'center');
  text(ctx, 'Hold SPACE to cast · H for how to fish', W / 2, 260, 16, '#ffd98a', 'center', 700);
  ctx.restore();
}

export function drawHud(ctx, g) {
  g.uiButtons = [];
  drawTopBar(ctx, g);
  if (!g.overlay) { drawSpotTabs(ctx, g); drawDayLogCard(ctx, g); }
  drawPowerMeter(ctx, g);
  drawTensionMeter(ctx, g);
  drawCatchCard(ctx, g);
  drawDayEnd(ctx, g);
  drawTitle(ctx, g);
  drawShop(ctx, g);
  drawLog(ctx, g);
  drawHelp(ctx, g);
  drawHint(ctx, g);
}

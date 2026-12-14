// The fishing itself: cast, wait, read the bite, fight the fish, fill the creel.
// Pure game logic — no canvas, no DOM — so a headless bot can play a whole day.

import { SPOTS, SPECIES, GEAR, VIEW, DAY_START, DAY_END } from './config.js';
import { makeRandom } from './random.js';

export const ROD_TIP = { x: 428, y: 152 };
const RARITY_WEIGHT = { common: 10, uncommon: 4.6, rare: 1.9, legendary: 0.4 };

export function newGame(seed) {
  const g = {
    rng: makeRandom(seed),
    day: 1,
    clock: DAY_START + 30,
    coins: 25,
    spot: 0,
    gear: { rod: 0, line: 0, lantern: 0, baitOwned: ['worm'], bait: 'worm' },
    phase: 'aim',            // aim | charge | cast | wait | bite | reel | caught | dayend
    overlay: null,           // null | shop | log | help
    aimDepth: 0.45,          // 0 surface .. 1 bed, set with W/S or the wheel
    power: 0,
    bobber: null,            // {x, y, vx, vy, depthY, splashed}
    visitor: null,           // the fish eyeing the bait {sp, x, y, dir, kg, mood}
    waitTimer: 0,
    nibbleAt: [],
    nibbling: 0,             // seconds left of a fake dip
    biteTimer: 0,
    fight: null,             // {sp, kg, x, y, dir, tension, progress, surge, surgeTimer, slack}
    lastCatch: null,
    creel: [],               // today's unsold fish {spId, kg, value}
    dayCatch: [],            // everything caught today, sold or not
    log: {},                 // speciesId -> {count, bestKg}
    totalCaught: 0,
    toast: null,             // {text, until}
    events: [],              // sound / particle cues for the renderer to consume
    ambient: [],
    time: 0,
    dayEarned: 0,
  };
  seedAmbient(g);
  return g;
}

export function spotOf(g) { return SPOTS[g.spot]; }
export function hourOf(g) { return g.clock / 60; }
export function creelValue(g) { return g.creel.reduce((s, f) => s + f.value, 0); }
export function dayValue(g) { return g.dayCatch.reduce((s, f) => s + f.value, 0); }

function emit(g, type, data = {}) { g.events.push({ type, ...data }); }
export function toast(g, text, seconds = 2.6) { g.toast = { text, until: g.time + seconds }; }

// Ambient fish drifting through the frame — the lake is alive before you cast.
function seedAmbient(g) {
  g.ambient = [];
  for (let i = 0; i < 7; i++) spawnAmbient(g, true);
}
function spawnAmbient(g, anywhere = false) {
  const sp = g.rng.weighted(SPECIES.map((s) => ({
    sp: s,
    weight: RARITY_WEIGHT[s.rarity] * (s.spots.includes(spotOf(g).id) ? 2.4 : 0.3),
  }))).sp;
  const dir = g.rng.chance(0.5) ? 1 : -1;
  const depthY = VIEW.surfaceY + 40 + sp.depth * (VIEW.bedY - VIEW.surfaceY - 90);
  g.ambient.push({
    sp, dir,
    x: anywhere ? g.rng.range(360, 1240) : (dir > 0 ? 330 : 1290),
    y: depthY + g.rng.range(-52, 52),
    speed: g.rng.range(14, 34) * (1.3 - sp.length * 0.35),
    len: 30 + sp.length * 40,
    phase: g.rng.range(0, 9),
  });
}

// How much each species wants this bait, in this spot, at this hour and depth.
export function speciesWeights(g) {
  const spot = spotOf(g);
  const hour = hourOf(g);
  const night = hour >= 19.5 || hour < 6.5;
  return SPECIES.map((sp) => {
    let w = RARITY_WEIGHT[sp.rarity];
    w *= sp.spots.includes(spot.id) ? 3.0 : 0.22;
    const feeding = hour >= sp.hours[0] && hour <= sp.hours[1];
    w *= feeding ? 2.3 : 0.32;
    const depthGap = Math.abs(sp.depth - g.aimDepth);
    w *= Math.exp(-depthGap * depthGap * 7);
    w *= sp.bait.includes(g.gear.bait) ? 2.5 : 0.55;
    if (night) w *= (sp.depth > 0.55 ? 1.5 : 0.6) * GEAR.lantern[g.gear.lantern].nightBite * 1.6;
    return { sp, weight: Math.max(w, 0.001) };
  });
}

function rollFish(g) {
  const sp = g.rng.weighted(speciesWeights(g)).sp;
  // Weight skews small; the top of the range is the one you tell stories about.
  const t = Math.pow(g.rng.next(), 1.6);
  const kg = sp.kg[0] + t * (sp.kg[1] - sp.kg[0]);
  const value = Math.max(1, Math.round(kg * sp.value * (0.9 + t * 0.5)));
  return { sp, kg, value, trophy: t > 0.82 };
}

// --- Casting ---------------------------------------------------------------

export function beginCharge(g) {
  if (g.phase !== 'aim' || g.overlay) return;
  g.phase = 'charge';
  g.power = 0;
  emit(g, 'charge');
}

export function releaseCast(g) {
  if (g.phase !== 'charge') return;
  const rod = GEAR.rod[g.gear.rod];
  const reach = 260 + g.power * 560 * rod.cast;
  const targetX = Math.min(1215, ROD_TIP.x + reach);
  const [lo, hi] = spotOf(g).depthRange;
  const depthY = lo + g.aimDepth * (hi - lo);
  const flight = 0.85 + g.power * 0.5;
  g.bobber = {
    x: ROD_TIP.x, y: ROD_TIP.y,
    vx: (targetX - ROD_TIP.x) / flight,
    vy: (VIEW.surfaceY - ROD_TIP.y) / flight - 0.5 * 620 * flight,
    depthY, splashed: false, targetX,
  };
  g.phase = 'cast';
  g.clock += 2;
  emit(g, 'whoosh');
}

function landBobber(g) {
  g.bobber.splashed = true;
  g.bobber.y = VIEW.surfaceY;
  g.phase = 'wait';
  scheduleVisitor(g);
  emit(g, 'splash', { x: g.bobber.x, y: VIEW.surfaceY });
}

function scheduleVisitor(g) {
  const spot = spotOf(g);
  const hour = hourOf(g);
  const nightFactor = hour >= 19.5 ? 1 / (GEAR.lantern[g.gear.lantern].nightBite + 0.25) : 1;
  const base = g.rng.range(4.5, 11.5) / spot.biteSpeed * nightFactor;
  g.waitTimer = base;
  g.visitor = null;
  g.nibbleAt = [];
  const nibbles = g.rng.int(0, 3);
  for (let i = 0; i < nibbles; i++) g.nibbleAt.push(base * g.rng.range(0.3, 0.92));
  g.nibbleAt.sort((a, b) => a - b);
}

// --- The bite: nibbles lie, the plunge tells the truth ----------------------

export function pressAction(g) {
  if (g.overlay) return;
  if (g.phase === 'bite') return hookFish(g);
  if (g.phase === 'wait') {
    if (g.nibbling > 0) {
      // Struck at a nibble: the fish bolts and the swim goes quiet a while.
      emit(g, 'spook', { x: g.bobber.x });
      toast(g, 'Too eager — that was only a nibble. It bolted.');
      g.visitor = null;
      g.nibbling = 0;
      g.waitTimer = g.rng.range(5, 9);
      g.nibbleAt = [g.waitTimer * 0.55];
      return;
    }
    // Reel in empty and cast again.
    g.phase = 'aim';
    g.bobber = null;
    g.visitor = null;
    emit(g, 'retrieve');
    return;
  }
  if (g.phase === 'caught') {
    g.phase = 'aim';
    g.lastCatch = null;
    return;
  }
  if (g.phase === 'dayend') return nextDay(g);
}

function startBite(g) {
  const fish = rollFish(g);
  const dir = g.bobber.x > 760 ? -1 : 1;
  g.visitor = {
    ...fish, dir,
    x: g.bobber.x - dir * 150,
    y: g.bobber.depthY,
    mood: 'bite',
  };
  g.phase = 'bite';
  // Warier, rarer fish give you less time to strike.
  g.biteTimer = Math.max(0.55, 1.15 - fish.sp.fight * 0.28);
  emit(g, 'bite', { x: g.bobber.x, y: VIEW.surfaceY });
}

function hookFish(g) {
  const v = g.visitor;
  const dist = Math.max(0.25, (g.bobber.x - 330) / 850);
  g.fight = {
    sp: v.sp, kg: v.kg, value: v.value, trophy: v.trophy,
    x: g.bobber.x, y: g.bobber.depthY, dir: v.dir,
    tension: 34, progress: 1 - dist, slack: 0,
    surge: 0, surgeTimer: g.rng.range(1.2, 2.4), telegraph: 0,
    strength: v.sp.fight * (0.65 + Math.min(1.1, v.kg / 4)),
    reelClicks: 0,
  };
  g.visitor = null;
  g.phase = 'reel';
  emit(g, 'hook', { x: g.bobber.x });
  toast(g, `Hooked! Something ${v.kg > 2 ? 'heavy' : 'lively'} — mind the tension.`, 2.2);
}

function landFish(g) {
  const f = g.fight;
  const entry = { spId: f.sp.id, kg: f.kg, value: f.value, trophy: f.trophy };
  g.creel.push(entry);
  g.dayCatch.push(entry);
  g.totalCaught++;
  const rec = g.log[f.sp.id] || { count: 0, bestKg: 0 };
  rec.count++;
  rec.bestKg = Math.max(rec.bestKg, f.kg);
  g.log[f.sp.id] = rec;
  g.lastCatch = { ...entry, sp: f.sp, count: g.totalCaught, dayCount: g.dayCatch.length };
  g.fight = null;
  g.bobber = null;
  g.phase = 'caught';
  emit(g, 'caught', { rare: f.sp.rarity === 'rare' || f.sp.rarity === 'legendary' });
}

function loseFish(g, why) {
  emit(g, why === 'snap' ? 'snap' : 'escape', { x: g.fight?.x ?? 700 });
  toast(g, why === 'snap'
    ? 'The line sang, then snapped. Ease off when it runs!'
    : 'It shook the hook in the slack. Keep some tension on.');
  g.fight = null;
  g.bobber = null;
  g.phase = 'aim';
}

// --- Shop and the day's tally ------------------------------------------------

export function sellCreel(g) {
  const value = creelValue(g);
  if (value <= 0) return 0;
  g.coins += value;
  g.dayEarned += value;
  g.creel = [];
  emit(g, 'coin');
  return value;
}

// Returns a message for the shop footer; buys only when the coins are there.
export function buyGear(g, category, index) {
  const item = GEAR[category][index];
  if (!item) return '';
  if (category === 'bait') {
    if (g.gear.baitOwned.includes(item.id)) {
      g.gear.bait = item.id;
      emit(g, 'ui');
      return `${item.name} on the hook.`;
    }
    if (g.coins < item.price) { emit(g, 'denied'); return 'Not enough coins yet — sell the creel first.'; }
    g.coins -= item.price;
    g.gear.baitOwned.push(item.id);
    g.gear.bait = item.id;
    emit(g, 'buy');
    return `Bought ${item.name}. ${item.note}`;
  }
  const owned = g.gear[category];
  if (index <= owned) { emit(g, 'ui'); return `You already own the ${GEAR[category][owned].name}.`; }
  if (index > owned + 1) { emit(g, 'denied'); return 'One step at a time — buy the next tier first.'; }
  if (g.coins < item.price) { emit(g, 'denied'); return `The ${item.name} is ${item.price} coins. The creel holds ${creelValue(g)}.`; }
  g.coins -= item.price;
  g.gear[category] = index;
  emit(g, 'buy');
  return `Bought the ${item.name}.`;
}

export function endDay(g) {
  const sold = sellCreel(g);
  g.phase = 'dayend';
  g.overlay = null;
  g.bobber = null;
  g.fight = null;
  g.visitor = null;
  emit(g, 'dayEnd');
  return sold;
}

export function nextDay(g) {
  g.day++;
  g.clock = DAY_START + 30;
  g.dayCatch = [];
  g.dayEarned = 0;
  g.phase = 'aim';
  seedAmbient(g);
  toast(g, `Day ${g.day} on Last Light Lake. The water is glass.`);
}

export function setSpot(g, index) {
  if (index === g.spot || index < 0 || index >= SPOTS.length) return;
  if (!['aim', 'caught'].includes(g.phase)) {
    toast(g, 'Reel in first — you cannot walk the bank mid-cast.');
    return;
  }
  g.spot = index;
  g.phase = 'aim';
  g.lastCatch = null;
  seedAmbient(g);
  toast(g, `${SPOTS[index].name}. ${SPOTS[index].blurb}`);
  emit(g, 'ui');
}

// --- Per-frame update ---------------------------------------------------------

export function update(g, dt, input) {
  g.time += dt;
  if (g.overlay) return;
  // The clock: a day on the lake runs about half an hour of real time.
  if (g.phase !== 'dayend') g.clock = Math.min(DAY_END + 20, g.clock + dt * 0.75);
  if (g.clock >= DAY_END && !['reel', 'bite', 'caught', 'dayend'].includes(g.phase)) {
    toast(g, 'Last light is gone. Time to tally the day.');
    endDay(g);
    return;
  }

  for (const f of g.ambient) {
    f.x += f.dir * f.speed * dt;
    f.y += Math.sin(g.time * 0.7 + f.phase) * 4 * dt;
  }
  g.ambient = g.ambient.filter((f) => f.x > 290 && f.x < 1330);
  while (g.ambient.length < 7) spawnAmbient(g);

  if (g.phase === 'charge') {
    g.power = Math.min(1, g.power + dt * 0.85);
  } else if (g.phase === 'cast' && g.bobber) {
    const b = g.bobber;
    b.vy += 620 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y >= VIEW.surfaceY && b.vy > 0) landBobber(g);
  } else if (g.phase === 'wait' && g.bobber) {
    updateWait(g, dt);
  } else if (g.phase === 'bite') {
    g.biteTimer -= dt;
    if (g.visitor) {
      g.visitor.x += (g.bobber.x - g.visitor.x) * Math.min(1, dt * 7);
      g.visitor.y += (g.bobber.depthY - g.visitor.y) * Math.min(1, dt * 7);
    }
    if (g.biteTimer <= 0) {
      toast(g, 'It took the bait and left. Strike on the plunge!');
      emit(g, 'escape', { x: g.bobber.x });
      g.visitor = null;
      g.phase = 'wait';
      scheduleVisitor(g);
    }
  } else if (g.phase === 'reel' && g.fight) {
    updateFight(g, dt, input);
  }
}

function updateWait(g, dt) {
  const b = g.bobber;
  // The float sinks to the chosen depth, then rides the ripple.
  b.y += (b.depthY - b.y) * Math.min(1, dt * 1.6);
  if (g.nibbling > 0) g.nibbling -= dt;
  g.waitTimer -= dt;
  const elapsed = g.nibbleAt.length && g.waitTimer <= g.nibbleAt[0];
  if (elapsed) {
    g.nibbleAt.shift();
    g.nibbling = 0.55;
    emit(g, 'nibble', { x: b.x, y: VIEW.surfaceY });
  }
  // A shadow slides in as the bite approaches — reading it is half the game.
  if (g.waitTimer < 2.6 && !g.visitor) {
    const fish = rollFish(g);
    const dir = b.x > 760 ? -1 : 1;
    g.visitor = { ...fish, dir, x: b.x - dir * 260, y: b.depthY + 30, mood: 'curious' };
  }
  if (g.visitor) {
    const v = g.visitor;
    const hoverX = b.x - v.dir * (g.nibbling > 0 ? 34 : 62);
    v.x += (hoverX - v.x) * Math.min(1, dt * 1.8);
    v.y += (b.depthY + Math.sin(g.time * 2.2) * 7 - v.y) * Math.min(1, dt * 2.4);
  }
  if (g.waitTimer <= 0) startBite(g);
}

function updateFight(g, dt, input) {
  const f = g.fight;
  const rod = GEAR.rod[g.gear.rod];
  const snapAt = GEAR.line[g.gear.line].snap + rod.forgive;

  // Surge cycle: a telegraphed gather, then the run. Reel through the gather
  // and you will pay for it; give line on the run and take it back in the calm.
  f.surgeTimer -= dt;
  if (f.telegraph > 0) {
    f.telegraph -= dt;
    if (f.telegraph <= 0) {
      f.surge = g.rng.range(0.9, 1.7);
      f.dir = g.rng.chance(0.72) ? 1 : -1;   // mostly away from the bank
      emit(g, 'surge', { x: f.x, y: f.y, dir: f.dir });
    }
  } else if (f.surge > 0) {
    f.surge -= dt;
    if (f.surge <= 0) f.surgeTimer = g.rng.range(1.4, 3.0) / f.strength;
  } else if (f.surgeTimer <= 0) {
    f.telegraph = 0.55;
    f.dir = g.rng.chance(0.72) ? 1 : -1;
  }

  const running = f.surge > 0;
  const leanMatch = input.lean === f.dir;      // leaning with the fish unloads the line
  const leanWrong = input.lean !== 0 && input.lean !== f.dir;

  if (input.hold) {
    const gain = 0.048 * (running ? 0.25 : 1) * (1.15 - f.strength * 0.22);
    f.progress += gain * dt * 3.2;
    let load = running ? 46 * f.strength : 17 * f.strength;
    if (leanMatch) load *= 0.55;
    if (leanWrong) load *= 1.45;
    f.tension += load * dt;
    f.reelClicks += dt;
    if (f.reelClicks > 0.09) { f.reelClicks = 0; emit(g, 'reel'); }
    f.slack = Math.max(0, f.slack - dt * 2);
  } else {
    f.tension -= (running ? 26 : 38) * dt;
    if (running) f.progress -= 0.028 * f.strength * dt * 3.2;
    if (f.tension < 14) f.slack += dt;
    else f.slack = Math.max(0, f.slack - dt);
  }
  if (running && !input.hold) f.tension += 7 * f.strength * dt;  // it still pulls
  f.tension = Math.max(0, Math.min(snapAt + 30, f.tension));
  f.progress = Math.max(0, Math.min(1.02, f.progress));

  // Where the fish is: progress pulls it to the bank, surges drag it deep/far.
  const bankX = 392;
  const farX = Math.max(620, g.bobber ? g.bobber.x : 900);
  const targetX = bankX + (1 - f.progress) * (farX - bankX);
  f.x += (targetX - f.x) * Math.min(1, dt * 2.6) + (running ? f.dir * 46 * dt : 0);
  f.x = Math.max(360, Math.min(1225, f.x));
  const depthTarget = VIEW.surfaceY + 60 + (1 - f.progress) * 250 + (running ? 46 : 0);
  f.y += (depthTarget - f.y) * Math.min(1, dt * 2.2);
  if (f.tension > snapAt * 0.82) emit(g, 'strain');

  if (f.tension >= snapAt) return loseFish(g, 'snap');
  if (f.slack > 2.6) return loseFish(g, 'slack');
  if (f.progress >= 1) return landFish(g);
}

// Save / restore the durable parts (coins, gear, log, day) for returning anglers.
export function saveGame(g) {
  return JSON.stringify({
    day: g.day, coins: g.coins, gear: g.gear, log: g.log,
    totalCaught: g.totalCaught, spot: g.spot,
  });
}
export function restoreGame(g, json) {
  try {
    const s = JSON.parse(json);
    g.day = s.day ?? 1;
    g.coins = s.coins ?? 25;
    g.gear = { ...g.gear, ...s.gear };
    g.log = s.log ?? {};
    g.totalCaught = s.totalCaught ?? 0;
    g.spot = s.spot ?? 0;
    seedAmbient(g);
  } catch { /* a fresh lake is fine */ }
}

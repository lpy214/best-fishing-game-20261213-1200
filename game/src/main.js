// Boot, input, the frame loop, screenshot staging and a self-playing bot.
// The lake logic lives in fishing.js; this file only wires hands to it.

import { SPECIES, GEAR, VIEW } from './config.js';
import {
  newGame, update, beginCharge, releaseCast, pressAction, setSpot,
  buyGear, sellCreel, saveGame, restoreGame, toast,
} from './fishing.js';
import { drawScene, createFx } from './scene.js';
import { drawHud } from './hud.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { seedFromUrl } from './random.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const seeded = params.has('seed') || params.has('shot') || params.has('bot');
const g = newGame(seedFromUrl());
g.showTitle = true;
g.titleAge = 0;
g.shopMessage = '';
if (!seeded) {
  const saved = localStorage.getItem('last-light-lake');
  if (saved) { restoreGame(g, saved); g.showTitle = false; }
}

const fx = createFx();
const input = { hold: false, lean: 0 };
const keys = new Set();

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

function handleAction(action) {
  ensureAudio();
  if (action === 'shop' || action === 'log') {
    const want = action;
    if (g.overlay === want) g.overlay = null;
    else if (['aim', 'caught', 'dayend', 'wait'].includes(g.phase)) {
      g.overlay = want;
      g.showTitle = false;
    } else toast(g, 'Not mid-fight — land it first!');
    sfx.uiClick();
  } else if (action.startsWith('spot:')) {
    setSpot(g, Number(action.slice(5)));
  } else if (action === 'sell') {
    const sold = sellCreel(g);
    g.shopMessage = sold > 0 ? `Marta counts out ${sold} coins. "Fine fish."` : 'The creel is empty.';
  } else if (action.startsWith('buy:')) {
    const [, cat, idx] = action.split(':');
    g.shopMessage = buyGear(g, cat, Number(idx));
  }
  persist();
}

function pressDown() {
  ensureAudio();
  g.showTitle = false;
  if (g.overlay) return;
  if (g.phase === 'aim') beginCharge(g);
  else if (['wait', 'bite', 'caught', 'dayend'].includes(g.phase)) pressAction(g);
  input.hold = true;
}
function pressUp() {
  input.hold = false;
  if (g.phase === 'charge') releaseCast(g);
}

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = toGameCoords(event);
  const hit = [...(g.uiButtons || [])].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (hit) { handleAction(hit.action); return; }
  if (g.overlay) return;
  pressDown();
});
addEventListener('pointerup', pressUp);
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  g.aimDepth = Math.max(0.05, Math.min(0.98, g.aimDepth + Math.sign(event.deltaY) * 0.06));
}, { passive: false });

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);
  ensureAudio();
  if (key === ' ') pressDown();
  else if (key === '1' || key === '2' || key === '3') setSpot(g, Number(key) - 1);
  else if (key === 'b') handleAction('shop');
  else if (key === 'l') handleAction('log');
  else if (key === 'h') { g.overlay = g.overlay === 'help' ? null : 'help'; g.showTitle = false; }
  else if (key === 'm') toast(g, toggleMute() ? 'Sound off.' : 'Sound on.');
  else if (key === 'escape') g.overlay = null;
  else if (key === 'q') cycleBait();
  else if (key === 'e' && g.overlay === 'shop') handleAction('sell');
});
addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') pressUp();
});

function cycleBait() {
  const owned = GEAR.bait.filter((b) => g.gear.baitOwned.includes(b.id));
  const i = owned.findIndex((b) => b.id === g.gear.bait);
  g.gear.bait = owned[(i + 1) % owned.length].id;
  toast(g, `Bait: ${owned[(i + 1) % owned.length].name}`);
  sfx.uiClick();
}

function persist() {
  if (!seeded) localStorage.setItem('last-light-lake', saveGame(g));
}

// Sound and particle cues queued by the logic layer.
function drainEvents() {
  for (const e of g.events.splice(0)) {
    switch (e.type) {
      case 'charge': sfx.castCharge(); break;
      case 'whoosh': sfx.castWhoosh(); break;
      case 'splash': sfx.splash(); fx.spawn('splash', e.x, VIEW.surfaceY); break;
      case 'nibble': sfx.nibble(); fx.spawn('ring', e.x, VIEW.surfaceY); break;
      case 'bite': sfx.bite(); fx.spawn('splash', e.x, VIEW.surfaceY); break;
      case 'spook': sfx.escape(); fx.spawn('bubbles', g.bobber?.x ?? 700, VIEW.surfaceY + 90); break;
      case 'hook': sfx.hook(); fx.spawn('splash', e.x, VIEW.surfaceY); break;
      case 'reel': sfx.reelClick(); break;
      case 'strain': sfx.strain(); break;
      case 'surge': fx.spawn('spray', e.x, VIEW.surfaceY, e.dir); fx.spawn('bubbles', e.x, e.y); break;
      case 'snap': sfx.snap(); break;
      case 'escape': sfx.escape(); break;
      case 'caught': sfx.caught(e.rare); fx.spawn('splash', 400, VIEW.surfaceY); persist(); break;
      case 'coin': sfx.coin(); persist(); break;
      case 'buy': sfx.buy(); persist(); break;
      case 'denied': sfx.denied(); break;
      case 'ui': sfx.uiClick(); break;
      case 'dayEnd': sfx.dayEnd(); persist(); break;
      default: break;
    }
  }
}

// --- Screenshot staging: real states of the real game, posed via ?shot= -----
function stageCatch(spId, kg, value) {
  return { spId, kg, value, trophy: kg > 2.4 };
}
function stageShot(name) {
  g.showTitle = false;
  const byId = (id) => SPECIES.find((s) => s.id === id);
  if (name === 'cover') {
    // Dusk in the cove, a big Ember Koi on a singing line, the day log in frame.
    g.clock = 19 * 60 + 24;
    g.spot = 2;
    g.coins = 342;
    g.gear = { rod: 2, line: 1, lantern: 2, baitOwned: ['worm', 'corn', 'glow'], bait: 'glow' };
    g.dayCatch = [
      stageCatch('sunperch', 0.62, 15), stageCatch('dace', 0.41, 9),
      stageCatch('koi', 1.84, 96), stageCatch('minnow', 0.14, 3),
      stageCatch('trout', 1.27, 88), stageCatch('sunperch', 0.78, 19),
      stageCatch('catfish', 2.95, 124),
    ];
    g.creel = g.dayCatch.slice(2);
    g.totalCaught = 23;
    g.phase = 'reel';
    g.bobber = { x: 905, y: 470, depthY: 470, splashed: true };
    g.fight = {
      sp: byId('koi'), kg: 2.84, value: 158, trophy: true,
      x: 838, y: 392, dir: 1, tension: 81, progress: 0.46, slack: 0,
      surge: 1.1, surgeTimer: 2, telegraph: 0, strength: 1.05, reelClicks: 0,
    };
    g.aimDepth = 0.55;
    toast(g, 'An Ember Koi — and it is running for the reeds!', 99);
  } else if (name === 'bite') {
    g.clock = 18 * 60 + 38;
    g.spot = 1;
    g.coins = 128;
    g.gear = { rod: 1, line: 1, lantern: 1, baitOwned: ['worm', 'corn'], bait: 'corn' };
    g.dayCatch = [stageCatch('dace', 0.44, 10), stageCatch('sunperch', 0.71, 17), stageCatch('koi', 1.52, 78)];
    g.creel = [...g.dayCatch];
    g.totalCaught = 9;
    g.phase = 'bite';
    g.biteTimer = 0.9;
    g.bobber = { x: 884, y: 468, depthY: 468, splashed: true };
    g.visitor = { sp: byId('koi'), kg: 2.1, value: 112, trophy: false, dir: -1, x: 952, y: 468, mood: 'bite' };
    g.aimDepth = 0.5;
  } else if (name === 'catch') {
    g.clock = 19 * 60 + 2;
    g.spot = 2;
    g.coins = 342;
    g.gear = { rod: 2, line: 1, lantern: 2, baitOwned: ['worm', 'corn', 'glow'], bait: 'glow' };
    g.dayCatch = [
      stageCatch('sunperch', 0.62, 15), stageCatch('trout', 1.27, 88),
      stageCatch('catfish', 2.95, 124), stageCatch('koi', 2.84, 158),
    ];
    g.creel = [...g.dayCatch];
    g.totalCaught = 24;
    g.log = { sunperch: { count: 6, bestKg: 0.81 }, trout: { count: 2, bestKg: 1.27 }, koi: { count: 3, bestKg: 2.84 }, catfish: { count: 2, bestKg: 2.95 } };
    g.phase = 'caught';
    g.lastCatch = { ...stageCatch('koi', 2.84, 158), sp: byId('koi'), count: 24, dayCount: 4 };
  } else if (name === 'shop') {
    g.clock = 20 * 60 + 47;
    g.spot = 2;
    g.coins = 486;
    g.gear = { rod: 1, line: 1, lantern: 1, baitOwned: ['worm', 'corn', 'spinner'], bait: 'spinner' };
    g.dayCatch = [
      stageCatch('pike', 3.9, 296), stageCatch('catfish', 3.4, 142),
      stageCatch('koi', 1.9, 98), stageCatch('dace', 0.5, 11),
    ];
    g.creel = [...g.dayCatch];
    g.totalCaught = 31;
    g.phase = 'aim';
    g.overlay = 'shop';
    g.shopMessage = 'Marta: "That pike alone pays for the graphite rod, love."';
  } else if (name === 'log') {
    g.clock = 17 * 60 + 20;
    g.log = {
      minnow: { count: 9, bestKg: 0.19 }, sunperch: { count: 7, bestKg: 0.81 },
      dace: { count: 5, bestKg: 0.58 }, koi: { count: 3, bestKg: 2.84 },
      trout: { count: 2, bestKg: 1.27 },
    };
    g.dayCatch = [stageCatch('koi', 2.84, 158), stageCatch('sunperch', 0.62, 15)];
    g.creel = [...g.dayCatch];
    g.totalCaught = 26;
    g.overlay = 'log';
  }
}
if (params.has('shot')) stageShot(params.get('shot'));

// --- Bot: plays the whole loop hands-free (?bot=1) for headless testing -----
const botOn = params.has('bot');
let botHold = false;
function botStep() {
  if (!botOn) return;
  if (g.phase === 'aim' && !g.overlay) {
    if (g.dayCatch.length >= 3 && g.creel.length > 0) {
      g.overlay = 'shop';
      handleAction('sell');
      g.overlay = null;
    }
    g.aimDepth = 0.35 + (g.totalCaught % 4) * 0.16;
    beginCharge(g);
    botHold = true;
  } else if (g.phase === 'charge' && g.power > 0.72) {
    releaseCast(g);
    botHold = false;
  } else if (g.phase === 'bite') {
    pressAction(g);
  } else if (g.phase === 'reel' && g.fight) {
    const f = g.fight;
    botHold = f.surge <= 0 && f.telegraph <= 0 && f.tension < 78;
    input.lean = f.dir;
  } else if (g.phase === 'caught' || g.phase === 'dayend') {
    pressAction(g);
  }
  input.hold = botHold;
  statusEl.textContent =
    `BOT phase=${g.phase} caught=${g.totalCaught} today=${g.dayCatch.length} ` +
    `coins=${g.coins} creel=${g.creel.length} day=${g.day} clock=${Math.floor(g.clock)}`;
  document.title = statusEl.textContent;
}

// --- Frame loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const speed = botOn ? 7 : 1;
  let dt = Math.min(0.05, (now - last) / 1000) * speed;
  last = now;
  if (g.showTitle) g.titleAge += dt;
  if (!botOn) {
    input.lean = (keys.has('d') || keys.has('arrowright') ? 1 : 0)
      - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    if (keys.has('w') || keys.has('arrowup')) g.aimDepth = Math.max(0.05, g.aimDepth - dt * 0.5);
    if (keys.has('s') || keys.has('arrowdown')) g.aimDepth = Math.min(0.98, g.aimDepth + dt * 0.5);
  }
  g.inputLean = input.lean;
  // Sub-step so fast bot time still fights fairly.
  const steps = Math.max(1, Math.ceil(dt / 0.033));
  for (let i = 0; i < steps; i++) {
    botStep();
    update(g, dt / steps, input);
  }
  drainEvents();
  drawScene(ctx, g, fx, Math.min(dt, 0.05));
  drawHud(ctx, g);
  if (!botOn) requestAnimationFrame(frame);
}
// The bot runs on a timer so headless virtual time can play whole days.
if (botOn) setInterval(() => frame(performance.now()), 16);
else requestAnimationFrame(frame);

// A small handle for headless tests and curious consoles.
window.__lake = { game: g, pressAction, beginCharge, releaseCast };

// Last Light Lake — data tables: the lake's spots, its fish, and the tackle shop.
// Everything the rules read lives here so balance changes never touch the engine.

export const VIEW = { width: 1280, height: 720, surfaceY: 302, bedY: 692 };
export const DAY_START = 6 * 60;          // minutes after midnight: first light
export const DAY_END = 22 * 60;           // lanterns out, shop shuts, day is tallied

// Three places to stand. Each favours different water: depth, cover and species.
export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', key: '1',
    blurb: 'Warm, weedy, forgiving. Small fish, quick bites.',
    depthRange: [330, 540], tint: '#2e7d6b', weed: 0.9, rocks: 0.2,
    biteSpeed: 1.25,
  },
  {
    id: 'pier', name: 'Old Pier Deep', key: '2',
    blurb: 'The drop-off under the pilings. Bigger, warier fish.',
    depthRange: [380, 668], tint: '#1d5f7a', weed: 0.35, rocks: 0.6,
    biteSpeed: 0.95,
  },
  {
    id: 'cove', name: 'Mothlight Cove', key: '3',
    blurb: 'Still black water. Slow — until the light goes.',
    depthRange: [350, 640], tint: '#274b73', weed: 0.5, rocks: 0.45,
    biteSpeed: 0.8,
  },
];

// Fish of the lake. `depth` is where they cruise (0 surface .. 1 bed), `hours` the
// time-of-day they feed hardest, `spots` their home water, `bait` what tempts them.
// fight: how hard they run. value: coins per kilogram at the shop counter.
export const SPECIES = [
  { id: 'minnow', name: 'Reed Minnow', latin: 'Phoxinus ripae', rarity: 'common',
    body: '#c8d6a0', belly: '#eef3d8', fin: '#9db877', pattern: 'stripe',
    depth: 0.18, hours: [6, 20], spots: ['reeds', 'pier'], bait: ['worm', 'corn'],
    kg: [0.04, 0.22], fight: 0.25, value: 9, length: 0.35 },
  { id: 'sunperch', name: 'Sunperch', latin: 'Lepomis solis', rarity: 'common',
    body: '#e8a33d', belly: '#f7dc9a', fin: '#c96f2a', pattern: 'bands',
    depth: 0.32, hours: [8, 18], spots: ['reeds', 'cove'], bait: ['worm', 'spinner'],
    kg: [0.2, 0.9], fight: 0.45, value: 14, length: 0.55 },
  { id: 'dace', name: 'Silver Dace', latin: 'Leuciscus argenteus', rarity: 'common',
    body: '#b9c9d4', belly: '#f2f6f8', fin: '#7e97a6', pattern: 'plain',
    depth: 0.45, hours: [6, 21], spots: ['pier', 'reeds', 'cove'], bait: ['corn', 'worm'],
    kg: [0.15, 0.7], fight: 0.5, value: 12, length: 0.6 },
  { id: 'koi', name: 'Ember Koi', latin: 'Cyprinus ignis', rarity: 'uncommon',
    body: '#e4572e', belly: '#f6c177', fin: '#b93a1c', pattern: 'patches',
    depth: 0.5, hours: [16, 21], spots: ['cove', 'reeds'], bait: ['corn', 'glow'],
    kg: [0.8, 3.4], fight: 0.8, value: 30, length: 0.95 },
  { id: 'catfish', name: 'Stone Catfish', latin: 'Silurus lapidis', rarity: 'uncommon',
    body: '#5d6b73', belly: '#a9b4b8', fin: '#3f4a50', pattern: 'mottled',
    depth: 0.88, hours: [18, 22], spots: ['pier', 'cove'], bait: ['worm', 'glow'],
    kg: [1.2, 6.5], fight: 1.0, value: 24, length: 1.1 },
  { id: 'trout', name: 'Moon Trout', latin: 'Salmo lunae', rarity: 'rare',
    body: '#7fa8c9', belly: '#e8f1f8', fin: '#4a7196', pattern: 'spots',
    depth: 0.4, hours: [5, 9], spots: ['pier', 'cove'], bait: ['spinner', 'glow'],
    kg: [0.6, 2.8], fight: 1.05, value: 42, length: 0.9 },
  { id: 'pike', name: 'Lantern Pike', latin: 'Esox lucerna', rarity: 'rare',
    body: '#4e7d4a', belly: '#d8e6b8', fin: '#33542f', pattern: 'bars',
    depth: 0.62, hours: [17, 22], spots: ['cove', 'pier'], bait: ['spinner'],
    kg: [1.5, 7.5], fight: 1.3, value: 46, length: 1.35 },
  { id: 'mossback', name: 'Old Mossback', latin: 'Acipenser musci', rarity: 'legendary',
    body: '#6b7a52', belly: '#c9cfa8', fin: '#47543a', pattern: 'ridges',
    depth: 0.8, hours: [19, 22], spots: ['cove'], bait: ['glow'],
    kg: [6, 16], fight: 1.7, value: 80, length: 1.7 },
];

export const RARITY_COLOR = {
  common: '#b9c9a8', uncommon: '#7fd4c1', rare: '#8ab8ff', legendary: '#ffc857',
};

// The tackle shop. Rods throw further and forgive more tension; line raises the
// snap point; baits bias which species come looking; the lantern opens the night.
export const GEAR = {
  rod: [
    { name: 'Willow Wand', price: 0, cast: 0.72, forgive: 0 },
    { name: 'Split-Cane Rod', price: 140, cast: 0.88, forgive: 8 },
    { name: 'Graphite Long Rod', price: 380, cast: 1.0, forgive: 16 },
    { name: 'Mothlight Tournament Rod', price: 850, cast: 1.12, forgive: 26 },
  ],
  line: [
    { name: 'Twine Line', price: 0, snap: 100 },
    { name: 'Braided Line', price: 110, snap: 118 },
    { name: 'Silk-Core Line', price: 300, snap: 138 },
    { name: 'Spider-Silk Line', price: 650, snap: 162 },
  ],
  bait: [
    { id: 'worm', name: 'Garden Worms', price: 0, note: 'Everything nibbles. Nothing commits.' },
    { id: 'corn', name: 'Sweet Corn', price: 70, note: 'Koi and dace cannot walk past it.' },
    { id: 'spinner', name: 'Copper Spinner', price: 200, note: 'Flash for trout and pike.' },
    { id: 'glow', name: 'Glow Grubs', price: 400, note: 'They shine. The deep ones notice.' },
  ],
  lantern: [
    { name: 'No Lantern', price: 0, nightBite: 0.45 },
    { name: 'Tin Lantern', price: 170, nightBite: 0.85 },
    { name: 'Mothlight Lantern', price: 460, nightBite: 1.25 },
  ],
};

// Sky and water palettes keyed by hour; the scene lerps between neighbouring rows.
export const SKY_STOPS = [
  { hour: 6,  skyTop: '#5b7fa6', skyLow: '#f2c48d', sun: '#ffd9a0', water: '#2a6b74', deep: '#123c46', glow: 0.5 },
  { hour: 9,  skyTop: '#4a90c4', skyLow: '#cfe8f2', sun: '#fff3c4', water: '#2e8291', deep: '#14424f', glow: 0.25 },
  { hour: 15, skyTop: '#3f83b8', skyLow: '#d9ecf0', sun: '#fff0b8', water: '#2b7a8c', deep: '#123e4d', glow: 0.25 },
  { hour: 18, skyTop: '#4a5f9e', skyLow: '#f7a56b', sun: '#ffb26b', water: '#2c6274', deep: '#102f42', glow: 0.65 },
  { hour: 20, skyTop: '#2c3566', skyLow: '#e2703a', sun: '#ff8c4a', water: '#234e63', deep: '#0c2438', glow: 0.9 },
  { hour: 21, skyTop: '#141c3d', skyLow: '#5a4a7a', sun: '#e8e4ff', water: '#1a3a52', deep: '#081a2c', glow: 1.0 },
  { hour: 22, skyTop: '#0c1229', skyLow: '#33355e', sun: '#e8e4ff', water: '#142f47', deep: '#061524', glow: 1.0 },
];

export function phaseName(hour) {
  if (hour < 8) return 'Dawn';
  if (hour < 12) return 'Morning';
  if (hour < 16) return 'Afternoon';
  if (hour < 19) return 'Golden hour';
  if (hour < 20.5) return 'Dusk';
  return 'Night';
}

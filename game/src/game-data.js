// Emberfall Banner data: unit classes, abilities, terrain and the three campaign maps.
export const COLS = 12;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Embergrass', cost: 1, cover: 0, def: 0, pass: true },
  F: { name: 'Lanternwood', cost: 2, cover: 20, def: 1, pass: true },
  H: { name: 'High Ground', cost: 2, cover: 10, def: 1, pass: true, high: true },
  R: { name: 'Old Ruins', cost: 2, cover: 25, def: 2, pass: true },
  '=': { name: 'Stone Bridge', cost: 1, cover: 0, def: 0, pass: true },
  '~': { name: 'River Sarn', cost: 99, cover: 0, def: 0, pass: false },
  W: { name: 'Broken Wall', cost: 99, cover: 0, def: 0, pass: false },
  S: { name: 'Wayshrine', cost: 1, cover: 10, def: 1, pass: true, shrine: true },
  B: { name: 'Banner Stone', cost: 1, cover: 10, def: 1, pass: true },
};

export const CLASSES = {
  knight: { label: 'Lantern Knight', hp: 34, atk: 11, def: 6, move: 4, minR: 1, maxR: 1, hit: 92, crit: 8,
    weapon: 'Dawnbrand Sword', ability: 'shieldwall', color: '#f2b04e', dark: '#8a4b1d', plume: '#e4572e' },
  archer: { label: 'Thorn Archer', hp: 24, atk: 10, def: 3, move: 5, minR: 2, maxR: 3, hit: 90, crit: 16,
    weapon: 'Yew Longbow', ability: 'volley', color: '#7fc46a', dark: '#33582a', plume: '#d9e021' },
  mage: { label: 'Ember Mage', hp: 22, atk: 13, def: 2, move: 4, minR: 1, maxR: 2, hit: 88, crit: 12,
    weapon: 'Cinder Staff', ability: 'nova', color: '#e4572e', dark: '#6e2413', plume: '#ffb347' },
  cleric: { label: 'Dawn Cleric', hp: 26, atk: 8, def: 4, move: 4, minR: 1, maxR: 2, hit: 90, crit: 5,
    weapon: 'Sunmace', ability: 'mend', color: '#f6e3b4', dark: '#9a7b2d', plume: '#ffffff' },
  lancer: { label: 'Banner Lancer', hp: 30, atk: 11, def: 4, move: 6, minR: 1, maxR: 2, hit: 90, crit: 14,
    weapon: 'Banner Lance', ability: 'dash', color: '#5aa9e6', dark: '#274b73', plume: '#bfe3ff' },
  wraith: { label: 'Ash Wraith', hp: 22, atk: 10, def: 2, move: 5, minR: 1, maxR: 1, hit: 88, crit: 12,
    weapon: 'Grave Claws', ability: 'none', color: '#9b8fd4', dark: '#3b3468', plume: '#cfc6ff' },
  brute: { label: 'Cinder Brute', hp: 42, atk: 13, def: 5, move: 3, minR: 1, maxR: 1, hit: 84, crit: 8,
    weapon: 'Slag Maul', ability: 'none', color: '#c65b4e', dark: '#5c241c', plume: '#ff9d7a' },
  hexer: { label: 'Pale Hexer', hp: 21, atk: 12, def: 2, move: 4, minR: 1, maxR: 3, hit: 86, crit: 10,
    weapon: 'Hexbone Rod', ability: 'none', color: '#6fd3c9', dark: '#1f4a4d', plume: '#d2fff7' },
  stinger: { label: 'Gloom Stinger', hp: 20, atk: 11, def: 2, move: 6, minR: 1, maxR: 1, hit: 92, crit: 20,
    weapon: 'Night Sting', ability: 'none', color: '#b06fc9', dark: '#46245c', plume: '#f0c6ff' },
  herald: { label: 'Ashen Herald', hp: 58, atk: 15, def: 6, move: 4, minR: 1, maxR: 2, hit: 90, crit: 14,
    weapon: 'Banner of Ash', ability: 'nova', color: '#e8e3d9', dark: '#4a4238', plume: '#ff5a3c', boss: true },
};

export const ABILITIES = {
  shieldwall: { name: 'Shieldwall', cd: 3, range: 0, desc: '+6 DEF to self & adjacent allies for 1 turn' },
  volley: { name: 'Thorn Volley', cd: 3, range: 3, desc: 'Hit a cross of tiles at range 2-3' },
  nova: { name: 'Ember Nova', cd: 3, range: 2, desc: 'Blast a 3x3 area, heavy fire damage' },
  mend: { name: 'Dawn Mend', cd: 2, range: 3, desc: 'Restore 16 HP to an ally' },
  dash: { name: 'Piercing Dash', cd: 3, range: 4, desc: 'Charge in a line, striking all passed' },
  none: { name: '—', cd: 0, range: 0, desc: '' },
};

export const HERO_NAMES = { knight: 'Ser Branna', archer: 'Wren', mage: 'Cinder', cleric: 'Sister Vale', lancer: 'Tomas' };

export const MAPS = [
  {
    id: 'ford', name: 'I · The Ember Ford', objective: 'Rout the ash wraiths at the ford',
    intro: 'Hold the bridge. Forest and ruins blunt enemy blows; high ground extends bow and spell.',
    rows: [
      '..FF...~..R.',
      '.F..H..~.FF.',
      '....H..~....',
      '..R....=..F.',
      '....S..=....',
      '.FF....~..H.',
      '....R..~.FF.',
      '..H....~..R.',
    ],
    heroes: [['knight', 3, 3], ['archer', 2, 2], ['mage', 2, 5], ['cleric', 1, 4], ['lancer', 3, 6]],
    enemies: [['wraith', 8, 3], ['wraith', 9, 5], ['brute', 10, 4], ['hexer', 10, 2], ['stinger', 8, 6], ['wraith', 10, 6]],
  },
  {
    id: 'chapel', name: 'II · The Ashen Chapel', objective: 'Clear the chapel ruins — mind the hexers',
    intro: 'Walls split the nave. Shieldwall in the doorway, volley over the pews, mend before you push.',
    rows: [
      '..R.WW...FF.',
      '.FF.W..R....',
      '....W..WW.H.',
      '.H....S...R.',
      '....WW....F.',
      '.R..W..FF...',
      '....W....H..',
      '..FF...R....',
    ],
    heroes: [['knight', 2, 3], ['archer', 1, 2], ['mage', 1, 5], ['cleric', 0, 4], ['lancer', 2, 6]],
    enemies: [['wraith', 7, 3], ['brute', 8, 4], ['hexer', 10, 2], ['hexer', 10, 6], ['stinger', 6, 6], ['wraith', 9, 1], ['brute', 10, 4]],
  },
  {
    id: 'bannerfall', name: 'III · Bannerfall', objective: 'Defeat the Ashen Herald beneath his banner',
    intro: 'The Herald blasts 3x3 ember novas and rages below half health. Spread out, strike together.',
    rows: [
      '.FF..H....R.',
      '....R..FF...',
      '.H....B...F.',
      '...FF....H..',
      '..R....S....',
      '....H...FF..',
      '.FF....R....',
      '...H..FF..R.',
    ],
    heroes: [['knight', 2, 3], ['archer', 1, 2], ['mage', 1, 5], ['cleric', 0, 4], ['lancer', 2, 6]],
    enemies: [['herald', 9, 3], ['brute', 8, 4], ['hexer', 10, 1], ['wraith', 7, 2], ['wraith', 7, 5], ['stinger', 8, 6], ['hexer', 10, 6]],
  },
];

export const DIFFICULTIES = [
  { id: 'story', label: 'Story', enemyAtk: -2, enemyHp: 0.85, enemyHit: -8 },
  { id: 'normal', label: 'Banner', enemyAtk: 0, enemyHp: 1, enemyHit: 0 },
  { id: 'hard', label: 'Ashen', enemyAtk: 2, enemyHp: 1.2, enemyHit: 6 },
];

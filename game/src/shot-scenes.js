// Screenshot scenes (?shot=cover|battle|ability|victory): real battles staged mid-action
// through the same rules, so each frame is a moment the game itself can reach.
import { abilityArea, abilityTiles, attackTiles, createBattle, movementRange } from './tactics-logic.js';
import { tileCX, tileCY } from './board-render.js';

function place(battle, cls, x, y, hp, level) {
  const u = battle.units.find((v) => v.cls === cls && v.alive && !v._placed);
  u._placed = true; u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  if (level) { u.level = level; u.maxHp += (level - 1) * 4; u.atk += level - 1; }
  return u;
}
function floater(state, x, y, text, color, big = false) {
  state.floaters.push({ x: tileCX(x), y: tileCY(y) - 58, text, color, big, life: 1.4 });
}
function sparks(state, x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    state.particles.push({
      x: tileCX(x), y: tileCY(y) - 18, vx: Math.cos(a) * (36 + (i % 5) * 14),
      vy: Math.sin(a) * 42 - 26, r: 2.6 + (i % 3), color, life: 0.9, maxLife: 0.9,
    });
  }
}

export function stageShot(name, state, seed) {
  state.floaters = []; state.particles = []; state.projectiles = [];
  if (name === 'battle') {
    const b = createBattle(0, 1, seed);
    state.battle = b; b.turn = 3;
    place(b, 'archer', 5, 3, 19, 2); place(b, 'knight', 6, 4, 27, 2);
    place(b, 'mage', 4, 5, 22); place(b, 'cleric', 4, 4, 24); place(b, 'lancer', 5, 6, 30);
    const wraith = place(b, 'wraith', 8, 3, 14); place(b, 'brute', 9, 4, 35);
    place(b, 'hexer', 10, 2, 21); place(b, 'stinger', 8, 6, 20);
    place(b, 'wraith', 9, 5, 18); place(b, 'wraith', 10, 6, 22);
    const archer = b.units.find((u) => u.cls === 'archer');
    archer.xp = 65;
    state.screen = 'battle'; state.selected = archer; state.mode = 'move';
    state.range = movementRange(b, archer);
    state.moveTiles = [...state.range.dist.keys()].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
    state.attackTiles = attackTiles(b, archer);
    state.path = [{ x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }];
    state.hover = { x: 7, y: 3 }; state.cursor = { x: 8, y: 3 };
    state.forecastTarget = wraith;
    state.log = ['Ser Branna holds the bridge — GUARD +6', 'Wren looses an arrow: Ash Wraith -8', 'Enemy phase next: 3 foes can reach you'];
    floater(state, 8, 3, '-9', '#ffd94d');
    sparks(state, 8, 3, '#ffb347', 10);
    return;
  }
  if (name === 'ability') {
    const b = createBattle(2, 1, seed);
    state.battle = b; b.turn = 4;
    const mage = place(b, 'mage', 7, 4, 18, 3);
    place(b, 'knight', 6, 3, 31, 3); place(b, 'lancer', 6, 5, 26, 2);
    place(b, 'cleric', 5, 4, 24, 2); place(b, 'archer', 5, 2, 20, 2);
    place(b, 'herald', 9, 3, 41); place(b, 'brute', 8, 4, 29);
    place(b, 'wraith', 7, 2, 13); place(b, 'hexer', 10, 1, 21);
    place(b, 'wraith', 10, 5, 22); place(b, 'stinger', 8, 6, 16); place(b, 'hexer', 10, 6, 21);
    mage.xp = 40;
    state.screen = 'battle'; state.selected = mage; state.mode = 'ability';
    state.abilityTiles = abilityTiles(b, mage);
    state.areaTiles = abilityArea(b, mage, 8, 3);
    state.hover = { x: 8, y: 3 }; state.cursor = { x: 8, y: 3 };
    state.log = ['The Ashen Herald rages below half health', 'Cinder gathers ember — aim the nova!', 'Spread out: his nova answers in kind'];
    floater(state, 10, 3, '-12', '#ff9d5c', true);
    floater(state, 8, 4, '-9', '#ffd94d');
    floater(state, 7, 2, 'CRIT -14', '#ffe27a');
    sparks(state, 8, 3, '#ff8a3c', 26); sparks(state, 9, 3, '#ffb347', 14);
    return;
  }
  if (name === 'victory') {
    const b = createBattle(2, 1, seed);
    state.battle = b; b.turn = 7; b.over = 'victory';
    place(b, 'knight', 7, 3, 24, 4); place(b, 'archer', 6, 2, 17, 3);
    place(b, 'mage', 6, 5, 15, 4); place(b, 'cleric', 5, 4, 26, 3); place(b, 'lancer', 8, 4, 21, 3);
    for (const u of b.units) if (u.team === 'enemy') { u.alive = false; u.hp = 0; }
    b.stats = { dealt: 214, taken: 96, kills: 7, heals: 32 };
    state.unlocked = 2;
    state.screen = 'battle'; state.selected = b.units.find((u) => u.cls === 'knight');
    state.mode = 'idle';
    state.log = ['The Ashen Herald falls — the banner rises again'];
    sparks(state, 8, 3, '#ffd98a', 22); sparks(state, 7, 3, '#ffb347', 14);
    return;
  }
  // cover: title over the opening battlefield, company already advancing
  const b = createBattle(0, 1, seed);
  state.battle = b;
  place(b, 'knight', 5, 3, 34, 2); place(b, 'archer', 4, 2, 24);
  place(b, 'mage', 4, 5, 22); place(b, 'cleric', 3, 4, 26); place(b, 'lancer', 5, 6, 30);
  place(b, 'wraith', 8, 3, 22); place(b, 'brute', 9, 4, 42);
  place(b, 'hexer', 10, 2, 21); place(b, 'stinger', 8, 6, 20);
  place(b, 'wraith', 9, 5, 22); place(b, 'wraith', 10, 6, 22);
  state.screen = 'title'; state.unlocked = Math.max(state.unlocked, 0);
  state.selected = b.units.find((u) => u.cls === 'knight');
  state.mode = 'idle';
  state.log = ['Hold the Ember Ford — rout the ash wraiths'];
}

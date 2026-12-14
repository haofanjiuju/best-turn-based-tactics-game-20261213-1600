// Pure tactics rules for Emberfall Banner: seeded RNG, movement, combat, abilities, AI.
// No DOM here, so node tests exercise exactly the rules the browser game plays.
import { ABILITIES, CLASSES, COLS, DIFFICULTIES, HERO_NAMES, MAPS, ROWS, TERRAIN } from './game-data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
export function makeUnit(cls, team, x, y, opts = {}) {
  const c = CLASSES[cls];
  const level = opts.level || 1;
  const hp = Math.round((c.hp + (level - 1) * 4) * (opts.hpScale || 1));
  return {
    id: nextId++, cls, team, x, y, level, xp: opts.xp || 0,
    name: opts.name || (team === 'hero' ? HERO_NAMES[cls] : c.label),
    maxHp: hp, hp: opts.hp != null ? opts.hp : hp,
    atk: c.atk + (level - 1) + (opts.atkBonus || 0),
    def: c.def + Math.floor((level - 1) / 2),
    move: c.move, minR: c.minR, maxR: c.maxR, hit: c.hit + (opts.hitBonus || 0), crit: c.crit,
    ability: c.ability, cd: 0, moved: false, acted: false, guard: 0, alive: true,
    kills: 0, dealt: 0, taken: 0,
  };
}

export function createBattle(mapIndex, difficultyIndex, seed, heroLevels = {}) {
  const map = MAPS[mapIndex];
  const diff = DIFFICULTIES[difficultyIndex] || DIFFICULTIES[1];
  const units = [];
  for (const [cls, x, y] of map.heroes) {
    const saved = heroLevels[cls] || {};
    units.push(makeUnit(cls, 'hero', x, y, { level: saved.level || 1, xp: saved.xp || 0 }));
  }
  for (const [cls, x, y] of map.enemies) {
    units.push(makeUnit(cls, 'enemy', x, y, {
      hpScale: diff.enemyHp, atkBonus: diff.enemyAtk, hitBonus: diff.enemyHit,
      level: mapIndex + 1,
    }));
  }
  return {
    mapIndex, map, diff, seed, rng: makeRng(seed), units,
    turn: 1, phase: 'player', over: null, log: [], stats: { dealt: 0, taken: 0, kills: 0, heals: 0 },
  };
}

export function terrainAt(battle, x, y) { return TERRAIN[battle.map.rows[y][x]]; }
export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function living(battle, team) { return battle.units.filter((u) => u.alive && u.team === team); }

/** Dijkstra movement range honouring terrain cost; enemies block, allies may be passed. */
export function movementRange(battle, unit) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d !== dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(battle, nx, ny);
      if (!t.pass) continue;
      const occ = unitAt(battle, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      const nd = d + t.cost;
      if (nd > unit.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  // Cannot stop on an occupied tile (except own start).
  for (const k of [...dist.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(battle, x, y);
    if (occ && occ !== unit) dist.delete(k);
  }
  return { dist, prev };
}

export function pathTo(range, unit, x, y) {
  if (!range.dist.has(key(x, y))) return null;
  const path = [];
  let k = key(x, y);
  while (k) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    if (px === unit.x && py === unit.y) break;
    k = range.prev.get(k);
  }
  return path;
}

/** Attack tiles from a position; high ground stretches ranged weapons by one. */
export function attackTiles(battle, unit, fromX = unit.x, fromY = unit.y) {
  const high = terrainAt(battle, fromX, fromY).high && unit.maxR > 1;
  const maxR = unit.maxR + (high ? 1 : 0);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= unit.minR && d <= maxR) tiles.push({ x, y });
  }
  return tiles;
}
export function canHitFrom(battle, unit, fx, fy, target) {
  return attackTiles(battle, unit, fx, fy).some((t) => t.x === target.x && t.y === target.y);
}

export function forecast(battle, attacker, defender) {
  const t = terrainAt(battle, defender.x, defender.y);
  const dmg = Math.max(1, attacker.atk - defender.def - t.def - (defender.guard || 0));
  const hit = Math.max(35, Math.min(100, attacker.hit - t.cover));
  const counter = defender.alive && canHitFrom(battle, defender, defender.x, defender.y, attacker)
    ? Math.max(1, defender.atk - attacker.def - terrainAt(battle, attacker.x, attacker.y).def - (attacker.guard || 0))
    : 0;
  return { dmg, hit, crit: attacker.crit, counter, cover: t.cover, terrain: t.name };
}

export function gainXp(battle, unit, amount, events) {
  if (unit.team !== 'hero' || !unit.alive) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100; unit.level++;
    unit.maxHp += 4; unit.hp = Math.min(unit.maxHp, unit.hp + 8);
    unit.atk += 1; if (unit.level % 2 === 0) unit.def += 1;
    events.push({ type: 'levelup', unit, text: 'LEVEL ' + unit.level + '!' });
  }
}

/** Resolve one strike (and counterattack). Returns event list for animation/log. */
export function resolveAttack(battle, attacker, defender) {
  const events = [];
  const strike = (a, d, isCounter) => {
    const f = forecast(battle, a, d);
    const roll = battle.rng() * 100;
    if (roll > f.hit) {
      events.push({ type: 'miss', attacker: a, defender: d, counter: isCounter, text: 'MISS', why: f.cover ? f.terrain + ' cover' : 'evaded' });
      return;
    }
    const crit = battle.rng() * 100 < f.crit;
    const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
    d.hp -= dmg; a.dealt += dmg; d.taken += dmg;
    if (a.team === 'hero') battle.stats.dealt += dmg; else battle.stats.taken += dmg;
    events.push({ type: crit ? 'crit' : 'hit', attacker: a, defender: d, dmg, counter: isCounter, text: (crit ? 'CRIT ' : '') + '-' + dmg });
    if (d.hp <= 0 && d.alive) {
      d.hp = 0; d.alive = false; a.kills++;
      if (a.team === 'hero') battle.stats.kills++;
      events.push({ type: 'death', unit: d, text: d.name + ' falls' });
      gainXp(battle, a, d.cls === 'herald' ? 120 : 55, events);
    } else {
      gainXp(battle, a, 18, events);
    }
  };
  strike(attacker, defender, false);
  if (defender.alive && canHitFrom(battle, defender, defender.x, defender.y, attacker)) {
    strike(defender, attacker, true);
  }
  attacker.acted = true;
  checkEnd(battle, events);
  return events;
}

export function abilityTiles(battle, unit) {
  const ab = ABILITIES[unit.ability];
  if (!ab || unit.ability === 'none' || unit.cd > 0) return [];
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (unit.ability === 'shieldwall' && d === 0) tiles.push({ x, y });
    if (unit.ability === 'mend' && d <= ab.range) tiles.push({ x, y });
    if (unit.ability === 'nova' && d >= 1 && d <= ab.range) tiles.push({ x, y });
    if (unit.ability === 'volley' && d >= 2 && d <= ab.range) tiles.push({ x, y });
    if (unit.ability === 'dash' && (x === unit.x || y === unit.y) && d >= 1 && d <= ab.range) tiles.push({ x, y });
  }
  return tiles;
}

/** Tiles an ability centred/aimed at (x,y) actually affects. */
export function abilityArea(battle, unit, x, y) {
  if (unit.ability === 'nova') {
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      if (inBounds(x + dx, y + dy)) out.push({ x: x + dx, y: y + dy });
    return out;
  }
  if (unit.ability === 'volley') {
    return [{ x, y }, { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }]
      .filter((t) => inBounds(t.x, t.y));
  }
  if (unit.ability === 'dash') {
    const out = [];
    const dx = Math.sign(x - unit.x), dy = Math.sign(y - unit.y);
    let cx = unit.x, cy = unit.y;
    while (cx !== x || cy !== y) { cx += dx; cy += dy; out.push({ x: cx, y: cy }); }
    return out;
  }
  return [{ x, y }];
}

export function useAbility(battle, unit, x, y) {
  const events = [];
  const ab = ABILITIES[unit.ability];
  if (!ab || unit.cd > 0) return events;
  unit.cd = ab.cd; unit.acted = true;
  if (unit.ability === 'shieldwall') {
    for (const u of living(battle, unit.team)) {
      if (manhattan(u, unit) <= 1) { u.guard = 6; events.push({ type: 'guard', unit: u, text: 'GUARD +6' }); }
    }
  } else if (unit.ability === 'mend') {
    const t = unitAt(battle, x, y);
    if (t && t.team === unit.team) {
      const healed = Math.min(16, t.maxHp - t.hp);
      t.hp += healed; battle.stats.heals += healed;
      events.push({ type: 'heal', unit: t, dmg: healed, text: '+' + healed });
      gainXp(battle, unit, 25, events);
    }
  } else {
    const area = abilityArea(battle, unit, x, y);
    const power = unit.ability === 'nova' ? 9 : unit.ability === 'volley' ? 7 : 8;
    for (const tile of area) {
      const t = unitAt(battle, tile.x, tile.y);
      if (!t || t.team === unit.team) continue;
      const dmg = Math.max(1, unit.atk + power - 6 - t.def - terrainAt(battle, t.x, t.y).def);
      t.hp -= dmg; unit.dealt += dmg; t.taken += dmg;
      if (unit.team === 'hero') battle.stats.dealt += dmg; else battle.stats.taken += dmg;
      events.push({ type: 'ability-hit', attacker: unit, defender: t, dmg, text: '-' + dmg });
      if (t.hp <= 0 && t.alive) {
        t.hp = 0; t.alive = false; unit.kills++;
        if (unit.team === 'hero') battle.stats.kills++;
        events.push({ type: 'death', unit: t, text: t.name + ' falls' });
        gainXp(battle, unit, 55, events);
      }
    }
    if (unit.ability === 'dash' && !unitAt(battle, x, y)) { unit.x = x; unit.y = y; }
    gainXp(battle, unit, 15, events);
  }
  events.unshift({ type: 'ability', unit, name: ab.name, x, y });
  checkEnd(battle, events);
  return events;
}

export function checkEnd(battle, events = []) {
  if (battle.over) return battle.over;
  const heroes = living(battle, 'hero').length;
  const enemies = living(battle, 'enemy').length;
  const boss = battle.units.find((u) => u.cls === 'herald');
  if (heroes === 0) battle.over = 'defeat';
  else if (boss && !boss.alive) battle.over = 'victory';
  else if (enemies === 0) battle.over = 'victory';
  if (battle.over) events.push({ type: 'end', result: battle.over });
  return battle.over;
}

export function startPlayerTurn(battle) {
  battle.phase = 'player';
  for (const u of battle.units) {
    u.moved = false; u.acted = false;
    if (u.team === 'hero' && u.cd > 0) u.cd--;
    if (u.team === 'hero') u.guard = 0;
  }
}
export function startEnemyTurn(battle) {
  battle.phase = 'enemy';
  for (const u of battle.units) {
    u.moved = false; u.acted = false;
    if (u.team === 'enemy' && u.cd > 0) u.cd--;
    if (u.team === 'enemy') u.guard = 0;
  }
}

/** Enemy intent: which heroes each living enemy could strike after moving. */
export function enemyIntents(battle) {
  const intents = new Map();
  for (const e of living(battle, 'enemy')) {
    const range = movementRange(battle, e);
    const targets = new Set();
    for (const k of range.dist.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const h of living(battle, 'hero')) if (canHitFrom(battle, e, x, y, h)) targets.add(h.id);
    }
    intents.set(e.id, targets);
  }
  return intents;
}

/**
 * Plan one enemy's whole activation: pick the best reachable tile + target
 * (kill > weakest > most damage, preferring cover), else advance on the
 * nearest hero. Boss uses Ember Nova when 2+ heroes cluster in range.
 */
export function planEnemy(battle, enemy) {
  const heroes = living(battle, 'hero');
  if (!heroes.length || !enemy.alive) return null;
  const range = movementRange(battle, enemy);
  let best = null;
  for (const k of range.dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const coverBonus = terrainAt(battle, x, y).cover / 10 + terrainAt(battle, x, y).def;
    for (const h of heroes) {
      if (!canHitFrom(battle, enemy, x, y, h)) continue;
      const probe = { ...enemy, x, y };
      const f = forecast(battle, probe, h);
      const kill = f.dmg >= h.hp ? 100 : 0;
      const score = kill + f.dmg * 2 + (30 - h.hp) * 0.6 + coverBonus - f.counter * 0.7 - range.dist.get(k) * 0.2;
      if (!best || score > best.score) best = { score, x, y, target: h, kind: 'attack' };
    }
    if (enemy.ability === 'nova' && enemy.cd === 0) {
      for (const h of heroes) {
        const d = Math.abs(h.x - x) + Math.abs(h.y - y);
        if (d < 1 || d > 2) continue;
        const caught = heroes.filter((o) => Math.abs(o.x - h.x) <= 1 && Math.abs(o.y - h.y) <= 1).length;
        if (caught >= 2) {
          const score = 60 + caught * 25;
          if (!best || score > best.score) best = { score, x, y, target: h, kind: 'ability' };
        }
      }
    }
  }
  if (best) {
    best.path = pathTo(range, enemy, best.x, best.y);
    return best;
  }
  // Advance: reachable tile minimising distance to nearest hero, cover as tiebreak.
  let adv = null;
  for (const k of range.dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const near = Math.min(...heroes.map((h) => Math.abs(h.x - x) + Math.abs(h.y - y)));
    const score = -near * 10 + terrainAt(battle, x, y).cover / 10 - range.dist.get(k) * 0.1;
    if (!adv || score > adv.score) adv = { score, x, y, target: null, kind: 'advance' };
  }
  adv.path = pathTo(range, enemy, adv.x, adv.y);
  return adv;
}

/** Run a full enemy phase synchronously (tests / fast-forward). */
export function runEnemyPhase(battle) {
  const events = [];
  startEnemyTurn(battle);
  for (const e of living(battle, 'enemy')) {
    if (battle.over) break;
    const plan = planEnemy(battle, e);
    if (!plan) continue;
    e.x = plan.x; e.y = plan.y; e.moved = true;
    if (plan.kind === 'attack' && plan.target.alive) events.push(...resolveAttack(battle, e, plan.target));
    else if (plan.kind === 'ability') events.push(...useAbility(battle, e, plan.target.x, plan.target.y));
    e.acted = true;
  }
  if (!battle.over) { battle.turn++; startPlayerTurn(battle); }
  return events;
}

export function turnOrder(battle) {
  const rank = (u) => (u.team === 'hero' ? 0 : 1) * 100 - u.move * 4 - u.level;
  return battle.units.filter((u) => u.alive).slice().sort((a, b) => rank(a) - rank(b));
}

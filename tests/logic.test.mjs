// Node tests for Emberfall Banner's pure tactics rules.
import assert from 'node:assert';
import {
  abilityArea, abilityTiles, attackTiles, canHitFrom, checkEnd, createBattle, enemyIntents,
  forecast, living, makeRng, movementRange, pathTo, planEnemy, resolveAttack, runEnemyPhase,
  startPlayerTurn, terrainAt, turnOrder, unitAt, useAbility,
} from '../game/src/tactics-logic.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', n, '-', name); };
const hero = (b, cls) => b.units.find((u) => u.team === 'hero' && u.cls === cls);
const foe = (b, cls) => b.units.find((u) => u.team === 'enemy' && u.cls === cls);

t('battle setup: 5 heroes, 6 foes, objective map', () => {
  const b = createBattle(0, 1, 42);
  assert.equal(living(b, 'hero').length, 5);
  assert.equal(living(b, 'enemy').length, 6);
  assert.equal(b.phase, 'player'); assert.equal(b.turn, 1);
});
t('rng is deterministic per seed', () => {
  const a = makeRng(7), c = makeRng(7);
  assert.deepEqual([a(), a(), a()], [c(), c(), c()]);
});
t('movement range respects move points and terrain cost', () => {
  const b = createBattle(0, 1, 1);
  const k = hero(b, 'knight'); // at 3,3 move 4
  const r = movementRange(b, k);
  assert.ok(r.dist.has('3,3'));
  assert.ok(!r.dist.has('8,3'), 'too far / across river');
  for (const d of r.dist.values()) assert.ok(d <= 4);
});
t('river is impassable except the bridge', () => {
  const b = createBattle(0, 1, 1);
  const l = hero(b, 'lancer'); l.x = 6; l.y = 3; // west bank, bridge row
  const r = movementRange(b, l);
  assert.ok(r.dist.has('7,3'), 'bridge tile reachable');
  assert.ok(!r.dist.has('7,2'), 'river tile not reachable');
  assert.ok(!r.dist.has('7,5'), 'river tile not reachable');
});
t('enemies block movement, allies can be passed but not stacked', () => {
  const b = createBattle(0, 1, 1);
  const k = hero(b, 'knight'); k.x = 5; k.y = 3;
  const w = foe(b, 'wraith'); w.x = 6; w.y = 3;
  const r = movementRange(b, k);
  assert.ok(!r.dist.has('6,3'));
  const a = hero(b, 'archer'); a.x = 4; a.y = 3;
  const r2 = movementRange(b, k);
  assert.ok(!r2.dist.has('4,3'), 'cannot stop on ally');
});
t('pathTo returns a contiguous path within budget', () => {
  const b = createBattle(0, 1, 1);
  const l = hero(b, 'lancer');
  const r = movementRange(b, l);
  const p = pathTo(r, l, 6, 6);
  assert.ok(p && p[0].x === l.x && p[p.length - 1].x === 6);
  for (let i = 1; i < p.length; i++)
    assert.equal(Math.abs(p[i].x - p[i - 1].x) + Math.abs(p[i].y - p[i - 1].y), 1);
});
t('archer minimum range and hill range bonus', () => {
  const b = createBattle(0, 1, 1);
  const a = hero(b, 'archer'); a.x = 4; a.y = 2; // hill
  const tiles = attackTiles(b, a);
  assert.ok(!tiles.some((t2) => t2.x === 5 && t2.y === 2), 'no point-blank');
  assert.ok(tiles.some((t2) => t2.x === 8 && t2.y === 2), 'hill stretches to 4');
  a.x = 3; a.y = 2;
  assert.ok(!attackTiles(b, a).some((t2) => t2.x === 7 && t2.y === 2), 'plain caps at 3');
});
t('forest cover cuts hit chance and damage', () => {
  const b = createBattle(0, 1, 1);
  const k = hero(b, 'knight'); const w = foe(b, 'wraith');
  k.x = 2; k.y = 0; w.x = 2; w.y = 1; // wraith in forest F at 2,1? map row1 '.F..H..~.FF.'
  w.x = 1; w.y = 1; k.x = 1; k.y = 0;
  assert.equal(terrainAt(b, 1, 1).name, 'Lanternwood');
  const f = forecast(b, k, w);
  assert.equal(f.cover, 20);
  assert.equal(f.hit, k.hit - 20);
  assert.equal(f.dmg, Math.max(1, k.atk - w.def - 1));
});
t('counterattack only when defender can reach attacker', () => {
  const b = createBattle(0, 1, 1);
  const a = hero(b, 'archer'); const w = foe(b, 'wraith');
  a.x = 3; a.y = 3; w.x = 6; w.y = 3;
  assert.equal(forecast(b, a, w).counter, 0);
  const k = hero(b, 'knight'); k.x = 5; k.y = 3;
  assert.ok(forecast(b, k, w).counter > 0);
});
t('resolveAttack damages, marks acted, awards xp', () => {
  const b = createBattle(0, 1, 3);
  const k = hero(b, 'knight'); const br = foe(b, 'brute');
  k.x = 5; k.y = 3; br.x = 6; br.y = 3;
  const before = br.hp;
  resolveAttack(b, k, br);
  assert.ok(k.acted);
  assert.ok(br.hp <= before);
  assert.ok(k.xp > 0 || k.level > 1);
});
t('killing blow removes unit and can end the battle', () => {
  const b = createBattle(0, 1, 5);
  const w = foe(b, 'wraith'); w.hp = 1; w.x = 6; w.y = 3;
  for (const u of b.units) if (u.team === 'enemy' && u !== w) { u.alive = false; u.hp = 0; }
  const k = hero(b, 'knight'); k.x = 5; k.y = 3; k.hit = 100;
  resolveAttack(b, k, w);
  assert.equal(w.alive, false);
  assert.equal(b.over, 'victory');
});
t('defeat when all heroes fall; boss death wins map III', () => {
  const b = createBattle(2, 1, 5);
  const boss = foe(b, 'herald'); boss.alive = false; boss.hp = 0;
  assert.equal(checkEnd(b), 'victory');
  const b2 = createBattle(0, 1, 5);
  for (const u of b2.units) if (u.team === 'hero') { u.alive = false; u.hp = 0; }
  assert.equal(checkEnd(b2), 'defeat');
});
t('ember nova hits a 3x3 and starts cooldown', () => {
  const b = createBattle(2, 1, 9);
  const m = hero(b, 'mage'); m.x = 7; m.y = 4;
  const boss = foe(b, 'herald'); boss.x = 9; boss.y = 3;
  const br = foe(b, 'brute'); br.x = 8; br.y = 4;
  const before = boss.hp + br.hp;
  const ev = useAbility(b, m, 8, 3);
  assert.ok(boss.hp + br.hp < before);
  assert.equal(m.cd, 3); assert.ok(m.acted);
  assert.ok(ev.some((e) => e.type === 'ability'));
  assert.equal(abilityTiles(b, m).length, 0, 'on cooldown');
  startPlayerTurn(b); assert.equal(m.cd, 2, 'cooldown ticks each player turn');
});
t('mend heals an ally and shieldwall guards neighbours', () => {
  const b = createBattle(0, 1, 9);
  const cl = hero(b, 'cleric'); const k = hero(b, 'knight');
  k.hp = 10; k.x = cl.x + 1; k.y = cl.y;
  useAbility(b, cl, k.x, k.y);
  assert.equal(k.hp, 26);
  const b2 = createBattle(0, 1, 9);
  const k2 = hero(b2, 'knight'); const a2 = hero(b2, 'archer');
  a2.x = k2.x + 1; a2.y = k2.y;
  useAbility(b2, k2, k2.x, k2.y);
  assert.equal(k2.guard, 6); assert.equal(a2.guard, 6);
});
t('volley cross and dash line areas', () => {
  const b = createBattle(0, 1, 9);
  const a = hero(b, 'archer');
  assert.equal(abilityArea(b, a, 6, 3).length, 5);
  const l = hero(b, 'lancer'); l.x = 3; l.y = 3;
  assert.deepEqual(abilityArea(b, l, 6, 3), [{ x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }]);
  const w = foe(b, 'wraith'); w.x = 5; w.y = 3;
  const before = w.hp;
  useAbility(b, l, 6, 3);
  assert.ok(w.hp < before); assert.equal(l.x, 6);
});
t('enemy AI plans an attack when a hero is in reach', () => {
  const b = createBattle(0, 1, 11);
  const w = foe(b, 'wraith'); w.x = 8; w.y = 3;
  const k = hero(b, 'knight'); k.x = 6; k.y = 3;
  const plan = planEnemy(b, w);
  assert.equal(plan.kind, 'attack');
  assert.equal(plan.target, k);
  assert.ok(plan.path.length >= 1);
});
t('enemy AI advances toward heroes when out of reach', () => {
  const b = createBattle(0, 1, 11);
  const br = foe(b, 'brute');
  const plan = planEnemy(b, br);
  assert.ok(plan);
  const nearBefore = Math.min(...living(b, 'hero').map((h) => Math.abs(h.x - br.x) + Math.abs(h.y - br.y)));
  const nearAfter = Math.min(...living(b, 'hero').map((h) => Math.abs(h.x - plan.x) + Math.abs(h.y - plan.y)));
  assert.ok(nearAfter < nearBefore);
});
t('full enemy phase completes and returns to player turn 2', () => {
  const b = createBattle(0, 1, 13);
  runEnemyPhase(b);
  assert.equal(b.phase, 'player');
  assert.equal(b.turn, 2);
  for (const u of living(b, 'hero')) assert.equal(u.acted, false);
});
t('enemy intents flag threatened heroes', () => {
  const b = createBattle(0, 1, 13);
  const k = hero(b, 'knight'); k.x = 6; k.y = 3;
  const intents = enemyIntents(b);
  const threatened = new Set();
  intents.forEach((s) => s.forEach((id) => threatened.add(id)));
  assert.ok(threatened.has(k.id));
});
t('turn order lists every living unit, heroes first', () => {
  const b = createBattle(1, 1, 13);
  const order = turnOrder(b);
  assert.equal(order.length, b.units.length);
  assert.equal(order[0].team, 'hero');
});
t('difficulty scales enemy strength', () => {
  const story = createBattle(0, 0, 1), hard = createBattle(0, 2, 1);
  assert.ok(foe(hard, 'brute').maxHp > foe(story, 'brute').maxHp);
  assert.ok(foe(hard, 'brute').atk > foe(story, 'brute').atk);
});
t('hero levels carry into a new battle', () => {
  const b = createBattle(1, 1, 1, { knight: { level: 3, xp: 40 } });
  const k = hero(b, 'knight');
  assert.equal(k.level, 3); assert.equal(k.xp, 40);
  assert.ok(k.maxHp > 34);
});
t('all three maps are well-formed 12x8 with passable spawns', () => {
  for (let i = 0; i < 3; i++) {
    const b = createBattle(i, 1, 1);
    assert.equal(b.map.rows.length, 8);
    for (const row of b.map.rows) assert.equal(row.length, 12);
    for (const u of b.units) assert.ok(terrainAt(b, u.x, u.y).pass, u.cls + ' spawn passable');
    const seen = new Set(b.units.map((u) => u.x + ',' + u.y));
    assert.equal(seen.size, b.units.length, 'no stacked spawns');
  }
});
t('simulated full battle terminates with a result', () => {
  const b = createBattle(0, 0, 99);
  let guard = 0;
  while (!b.over && guard++ < 60) {
    // heroes: greedy attack-or-advance using the same planning shape as AI
    for (const h of living(b, 'hero')) {
      if (b.over) break;
      const foes = living(b, 'enemy');
      if (!foes.length) break;
      const target = foes.sort((p, q) => p.hp - q.hp)[0];
      const range = movementRange(b, h);
      let bestTile = { x: h.x, y: h.y }, bestScore = -1e9;
      for (const k of range.dist.keys()) {
        const [x, y] = k.split(',').map(Number);
        const canHit = canHitFrom(b, h, x, y, target);
        const score = (canHit ? 100 : 0) - (Math.abs(target.x - x) + Math.abs(target.y - y));
        if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
      }
      h.x = bestTile.x; h.y = bestTile.y;
      if (canHitFrom(b, h, h.x, h.y, target)) resolveAttack(b, h, target);
      h.acted = true;
    }
    if (!b.over) runEnemyPhase(b);
  }
  assert.ok(b.over === 'victory' || b.over === 'defeat', 'battle ended: ' + b.over + ' turn ' + b.turn);
});
console.log('\n' + n + ' tests passed');

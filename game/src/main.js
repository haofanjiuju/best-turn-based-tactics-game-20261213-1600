// Emberfall Banner boot, input and turn orchestration.
// ?seed=N fixes combat rolls. ?shot=cover|battle|ability|victory stages a screenshot scene.
import { ABILITIES, CLASSES } from './game-data.js';
import {
  abilityArea, abilityTiles, attackTiles, checkEnd, createBattle, living, movementRange,
  pathTo, planEnemy, resolveAttack, startEnemyTurn, startPlayerTurn, unitAt, useAbility,
} from './tactics-logic.js';
import { BX, BY, TILE, drawBoard, tileCX, tileCY } from './board-render.js';
import { drawEndScreen, drawHelp, drawHud, drawTitle } from './hud-render.js';
import { createAudio } from './audio-synth.js';
import { stageShot } from './shot-scenes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);
const canvas = document.getElementById('game');
const c = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();

const save = { unlocked: 0, difficulty: 1, levels: {} };
try { Object.assign(save, JSON.parse(window.localStorage.getItem('emberfall-banner') || '{}')); } catch { /* fresh */ }
function persist() {
  try { window.localStorage.setItem('emberfall-banner', JSON.stringify(save)); } catch { /* private mode */ }
}

const state = {
  screen: 'title', battle: null, selected: null, inspect: null, mode: 'idle',
  range: null, moveTiles: [], attackTiles: [], abilityTiles: [], areaTiles: [], threatTiles: [],
  showThreat: false, path: null, hover: null, cursor: { x: 3, y: 3 }, forecastTarget: null,
  floaters: [], particles: [], projectiles: [], buttons: [], log: [],
  banner: null, anim: false, unitAnim: null, lunge: null, undoPos: null,
  mouse: { x: -99, y: -99 }, speed: 1, muted: false,
  unlocked: save.unlocked || 0, difficulty: save.difficulty ?? 1, helpFrom: 'title',
};
state.battle = createBattle(0, state.difficulty, seed, save.levels);
window.__emberfall = state; // handy for play-testing in devtools

function announce(msg) { status.textContent = msg; }
function logLine(msg) { state.log.push(msg); if (state.log.length > 30) state.log.shift(); }
function showBanner(text, sub, color) { state.banner = { text, sub, color, t: 1.7 }; }
const wait = (ms) => new Promise((r) => setTimeout(r, ms / state.speed));

function newBattle(mapIndex) {
  state.battle = createBattle(mapIndex, state.difficulty, seed + mapIndex * 7919, save.levels);
  state.screen = 'battle'; state.selected = null; state.inspect = null; state.mode = 'idle';
  state.moveTiles = []; state.attackTiles = []; state.abilityTiles = []; state.areaTiles = [];
  state.path = null; state.forecastTarget = null; state.floaters = []; state.particles = [];
  state.projectiles = []; state.undoPos = null; state.anim = false; state.showThreat = false;
  state.log = [state.battle.map.intro];
  showBanner(state.battle.map.name, state.battle.map.objective, '#ffd98a');
  announce(state.battle.map.name + '. ' + state.battle.map.objective);
  audio.turn();
}
function saveHeroLevels() {
  for (const u of state.battle.units) {
    if (u.team === 'hero') save.levels[u.cls] = { level: u.level, xp: u.xp };
  }
  save.unlocked = state.unlocked; save.difficulty = state.difficulty; persist();
}

function refreshTiles() {
  const u = state.selected;
  if (!u) { state.moveTiles = []; state.attackTiles = []; state.abilityTiles = []; state.areaTiles = []; return; }
  state.range = movementRange(state.battle, u);
  state.moveTiles = [...state.range.dist.keys()].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
  state.attackTiles = attackTiles(state.battle, u);
  state.abilityTiles = abilityTiles(state.battle, u);
}
function selectUnit(u) {
  state.selected = u; state.inspect = null; state.forecastTarget = null; state.undoPos = null;
  state.mode = 'move'; state.path = null;
  refreshTiles();
  state.cursor = { x: u.x, y: u.y };
  audio.select();
  announce(u.name + ' selected. Move ' + u.move + ', range ' + u.minR + '-' + u.maxR + '.');
}
function deselect() {
  state.selected = null; state.mode = 'idle'; state.path = null; state.forecastTarget = null;
  state.moveTiles = []; state.attackTiles = []; state.abilityTiles = []; state.areaTiles = [];
}

function spawnFloater(unit, text, color, big = false) {
  state.floaters.push({ x: tileCX(unit.x), y: tileCY(unit.y) - 56, text, color, big, life: 1.5 });
}
function spawnSparks(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 90;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: 2 + Math.random() * 3, color, life: 0.8, maxLife: 0.8 });
  }
}
function presentEvents(events, attacker) {
  for (const e of events) {
    if (e.type === 'hit' || e.type === 'crit' || e.type === 'ability-hit') {
      spawnFloater(e.defender, e.text, e.type === 'crit' ? '#ffe27a' : '#ffd94d', e.type === 'crit');
      spawnSparks(tileCX(e.defender.x), tileCY(e.defender.y) - 20, '#ffb347');
      audio.hurt();
      logLine(e.attacker.name + (e.counter ? ' counters ' : ' hits ') + e.defender.name + ' for ' + e.dmg);
    } else if (e.type === 'miss') {
      spawnFloater(e.defender, 'MISS', '#d8ecff');
      logLine(e.attacker.name + ' misses ' + e.defender.name + ' (' + e.why + ')');
      audio.miss();
    } else if (e.type === 'death') {
      spawnFloater(e.unit, 'FALLEN', '#ff9d7a', true);
      spawnSparks(tileCX(e.unit.x), tileCY(e.unit.y) - 20, e.unit.team === 'hero' ? '#ffd98a' : '#9b8fd4', 26);
      logLine(e.text); audio.death();
    } else if (e.type === 'heal') {
      spawnFloater(e.unit, e.text + ' HP', '#a8e063'); audio.heal();
      logLine(e.unit.name + ' restored ' + e.dmg + ' HP');
    } else if (e.type === 'guard') {
      spawnFloater(e.unit, e.text, '#8fd0ff');
    } else if (e.type === 'levelup') {
      spawnFloater(e.unit, e.text, '#ffe27a', true); audio.levelup();
      logLine(e.unit.name + ' reaches level ' + e.unit.level + '!');
    } else if (e.type === 'ability') {
      logLine(e.unit.name + ' unleashes ' + e.name + '!');
    }
  }
  if (attacker && events.some((e) => e.type === 'ability')) {
    // sound by ability family
    if (attacker.ability === 'mend') audio.heal();
    else if (attacker.ability === 'shieldwall') audio.turn();
    else audio.magic();
  }
}

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  state.anim = true;
  const pts = path.map((p) => ({ x: tileCX(p.x), y: tileCY(p.y) + 16 }));
  state.unitAnim = { id: unit.id, px: pts[0].x, py: pts[0].y };
  for (let i = 1; i < pts.length; i++) {
    const from = pts[i - 1], to = pts[i], dur = 125 / state.speed, t0 = performance.now();
    audio.move();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        state.unitAnim.px = from.x + (to.x - from.x) * t;
        state.unitAnim.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 7;
        if (t < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    unit.x = path[i].x; unit.y = path[i].y;
  }
  state.unitAnim = null; state.anim = false;
}
async function animateStrike(attacker, defender) {
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1;
  state.anim = true;
  if (ranged) {
    const color = attacker.cls === 'archer' ? '#e8ddc8' : attacker.team === 'hero' ? '#ffb347' : '#b9a8ff';
    if (attacker.cls === 'archer') audio.bow(); else audio.magic();
    const p = { x: tileCX(attacker.x), y: tileCY(attacker.y) - 34, vx: 0, vy: 0, color };
    const tx = tileCX(defender.x), ty = tileCY(defender.y) - 30;
    const dur = 300 / state.speed, t0 = performance.now(), sx = p.x, sy = p.y;
    state.projectiles.push(p);
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const nx = sx + (tx - sx) * t, ny = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 46;
        p.vx = (nx - p.x) * 14; p.vy = (ny - p.y) * 14; p.x = nx; p.y = ny;
        if (t < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    state.projectiles = state.projectiles.filter((q) => q !== p);
  } else {
    audio.sword();
    const dx = Math.sign(defender.x - attacker.x) * 17, dy = Math.sign(defender.y - attacker.y) * 11;
    const dur = 260 / state.speed, t0 = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const k = Math.sin(t * Math.PI);
        state.lunge = { id: attacker.id, dx: dx * k, dy: dy * k };
        if (t < 1) requestAnimationFrame(step); else { state.lunge = null; resolve(); }
      };
      requestAnimationFrame(step);
    });
  }
  state.anim = false;
}

async function finishActivation(unit) {
  unit.acted = true;
  const wasHero = unit.team === 'hero';
  deselect();
  if (checkEnd(state.battle)) { await endBattle(); return; }
  if (wasHero && living(state.battle, 'hero').every((u) => u.acted)) {
    logLine('All heroes have acted — the enemy phase begins.');
    await wait(450);
    if (!state.battle.over && state.battle.phase === 'player') await enemyPhase();
  }
}
async function endBattle() {
  const b = state.battle;
  await wait(650);
  if (b.over === 'victory') {
    state.unlocked = Math.max(state.unlocked, Math.min(2, b.mapIndex + 1));
    audio.victory(); showBanner('VICTORY', b.map.name + ' is ours', '#ffd98a');
  } else {
    audio.defeat(); showBanner('DEFEAT', 'The banner falls…', '#ff9d7a');
  }
  saveHeroLevels();
  announce(b.over === 'victory' ? 'Victory on ' + b.map.name : 'Defeat on ' + b.map.name);
}

async function doAttack(attacker, defender) {
  state.forecastTarget = defender;
  await animateStrike(attacker, defender);
  const events = resolveAttack(state.battle, attacker, defender);
  presentEvents(events, attacker);
  await wait(420);
  await finishActivation(attacker);
}
async function doAbility(unit, x, y) {
  const area = abilityArea(state.battle, unit, x, y);
  state.areaTiles = area;
  if (unit.ability === 'dash') {
    const path = [{ x: unit.x, y: unit.y }, ...area];
    const events = useAbility(state.battle, unit, x, y);
    // dash already relocated the unit in logic; replay the charge visually from the start tile
    const endX = unit.x, endY = unit.y;
    unit.x = path[0].x; unit.y = path[0].y;
    presentEvents(events, unit);
    await animateMove(unit, path.filter((p) => !unitAt(state.battle, p.x, p.y) || unitAt(state.battle, p.x, p.y) === unit));
    unit.x = endX; unit.y = endY;
  } else {
    if (unit.ability === 'nova' || unit.ability === 'volley') {
      for (const t of area) spawnSparks(tileCX(t.x), tileCY(t.y) - 16, '#ff8a3c', 12);
    }
    const events = useAbility(state.battle, unit, x, y);
    presentEvents(events, unit);
    await wait(480);
  }
  state.areaTiles = [];
  await finishActivation(unit);
}

async function enemyPhase() {
  const b = state.battle;
  startEnemyTurn(b);
  deselect();
  showBanner('ENEMY PHASE', 'The ash wraiths stir…', '#ff9d7a');
  audio.turn();
  await wait(600);
  for (const enemy of living(b, 'enemy')) {
    if (b.over || !enemy.alive) break;
    const plan = planEnemy(b, enemy);
    if (!plan) continue;
    state.selected = enemy; state.inspect = null; state.mode = 'idle';
    state.forecastTarget = plan.target || null;
    refreshTiles();
    if (plan.path && plan.path.length > 1) await animateMove(enemy, plan.path);
    enemy.x = plan.x; enemy.y = plan.y; enemy.moved = true;
    await wait(130);
    if (plan.kind === 'attack' && plan.target && plan.target.alive) {
      await animateStrike(enemy, plan.target);
      presentEvents(resolveAttack(b, enemy, plan.target), enemy);
      await wait(260);
    } else if (plan.kind === 'ability' && plan.target) {
      const area = abilityArea(b, enemy, plan.target.x, plan.target.y);
      for (const t of area) spawnSparks(tileCX(t.x), tileCY(t.y) - 16, '#ff8a3c', 12);
      presentEvents(useAbility(b, enemy, plan.target.x, plan.target.y), enemy);
      await wait(340);
    }
    enemy.acted = true;
    if (checkEnd(b)) break;
  }
  deselect();
  if (b.over) { await endBattle(); return; }
  b.turn++;
  startPlayerTurn(b);
  // wayshrine blessing
  for (const u of living(b, 'hero')) {
    if (b.map.rows[u.y][u.x] === 'S' && u.hp < u.maxHp) {
      const healed = Math.min(6, u.maxHp - u.hp);
      u.hp += healed; spawnFloater(u, '+' + healed + ' shrine', '#a8e063');
      logLine('The wayshrine restores ' + u.name + ' (+' + healed + ')');
    }
  }
  showBanner('PLAYER PHASE', 'Turn ' + b.turn + ' — ' + b.map.objective, '#8fd0ff');
  audio.turn();
  announce('Player phase, turn ' + b.turn);
}

function computeThreat() {
  const set = new Map();
  for (const e of living(state.battle, 'enemy')) {
    const range = movementRange(state.battle, e);
    for (const k of range.dist.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const t of attackTiles(state.battle, e, x, y)) set.set(t.x + ',' + t.y, t);
    }
  }
  state.threatTiles = [...set.values()];
}

async function clickTile(x, y) {
  const b = state.battle;
  if (state.screen !== 'battle' || b.over || b.phase !== 'player' || state.anim) return;
  audio.unlock();
  const clicked = unitAt(b, x, y);
  const sel = state.selected;
  if (state.mode === 'ability' && sel) {
    if (state.abilityTiles.some((t) => t.x === x && t.y === y)) {
      if (sel.ability === 'mend' && (!clicked || clicked.team !== 'hero')) { logLine('Dawn Mend needs an ally.'); return; }
      if (sel.ability === 'dash' && clicked) { logLine('Piercing Dash must end on an empty tile.'); return; }
      state.mode = 'idle';
      await doAbility(sel, x, y);
      return;
    }
    state.mode = 'action'; state.areaTiles = []; refreshTiles(); return;
  }
  if ((state.mode === 'action' || state.mode === 'attack') && sel) {
    if (clicked && clicked.team === 'enemy' && state.attackTiles.some((t) => t.x === x && t.y === y)) {
      state.mode = 'idle';
      await doAttack(sel, clicked);
      return;
    }
    if (clicked && clicked.team === 'hero' && !clicked.acted && clicked !== sel) { selectUnit(clicked); return; }
    if (clicked && clicked.team === 'enemy') { state.inspect = clicked; state.forecastTarget = clicked; return; }
    return;
  }
  if (state.mode === 'move' && sel) {
    if (x === sel.x && y === sel.y) { state.mode = 'action'; refreshTiles(); audio.click(); return; }
    if (clicked && clicked.team === 'hero' && !clicked.acted) { selectUnit(clicked); return; }
    if (state.moveTiles.some((t) => t.x === x && t.y === y)) {
      const origin = { x: sel.x, y: sel.y };
      const path = pathTo(state.range, sel, x, y);
      state.path = null;
      await animateMove(sel, path);
      sel.x = x; sel.y = y; sel.moved = true;
      state.undoPos = origin;
      state.mode = 'action';
      refreshTiles();
      const foes = living(b, 'enemy').filter((e) => state.attackTiles.some((t) => t.x === e.x && t.y === e.y));
      state.forecastTarget = foes.sort((p, q) => p.hp - q.hp)[0] || null;
      announce(sel.name + ' moved. Choose attack, ability, or wait.');
      return;
    }
    if (clicked && clicked.team === 'enemy') { state.inspect = clicked; return; }
    deselect(); return;
  }
  // idle
  if (clicked && clicked.team === 'hero' && !clicked.acted) selectUnit(clicked);
  else if (clicked) { state.inspect = clicked; state.selected = null; audio.click(); }
  else state.inspect = null;
}

function handleButton(btn) {
  audio.unlock(); audio.click();
  const b = state.battle;
  switch (btn.id) {
    case 'map': newBattle(btn.data); break;
    case 'difficulty':
      state.difficulty = btn.data; save.difficulty = btn.data; persist();
      if (state.screen === 'title') state.battle = createBattle(state.battle.mapIndex, state.difficulty, seed, save.levels);
      break;
    case 'help': state.helpFrom = state.screen; state.screen = 'help'; break;
    case 'close-help': state.screen = state.helpFrom === 'help' ? 'battle' : state.helpFrom; break;
    case 'mute': state.muted = audio.toggleMute(); break;
    case 'speed': state.speed = state.speed > 1 ? 1 : 2; break;
    case 'restart': newBattle(b.mapIndex); break;
    case 'next-map': newBattle(Math.min(2, b.mapIndex + 1)); break;
    case 'title':
      state.screen = 'title'; deselect();
      state.battle = createBattle(Math.min(state.unlocked, 2), state.difficulty, seed, save.levels);
      break;
    case 'end-turn':
      if (state.screen === 'battle' && !b.over && b.phase === 'player' && !state.anim) enemyPhase();
      break;
    case 'act-attack': state.mode = 'attack'; refreshTiles(); break;
    case 'act-ability':
      if (state.selected && state.selected.cd === 0) {
        state.mode = 'ability'; refreshTiles();
        if (state.selected.ability === 'shieldwall') doAbility(state.selected, state.selected.x, state.selected.y);
      }
      break;
    case 'act-wait': if (state.selected) finishActivation(state.selected); break;
    case 'act-stay': state.mode = 'action'; refreshTiles(); break;
    case 'act-undo': undoMove(); break;
    case 'act-cancel': cancelMode(); break;
  }
}
async function undoMove() {
  const u = state.selected;
  if (!u || !state.undoPos || u.acted || state.anim) return;
  const back = state.undoPos;
  state.undoPos = null;
  // walk back along a fresh shortest path ignoring the move budget check via direct tiles
  const range = movementRange(state.battle, u);
  const path = pathTo(range, u, back.x, back.y);
  if (path) await animateMove(u, path);
  u.x = back.x; u.y = back.y; u.moved = false;
  state.mode = 'move'; refreshTiles();
}
function cancelMode() {
  if (state.mode === 'attack' || state.mode === 'ability') { state.mode = 'action'; state.areaTiles = []; refreshTiles(); }
  else if (state.mode === 'action' && state.undoPos) undoMove();
  else deselect();
}

function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (1280 / r.width), y: (ev.clientY - r.top) * (720 / r.height) };
}
canvas.addEventListener('mousemove', (ev) => {
  const p = canvasPos(ev);
  state.mouse = p;
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  state.hover = tx >= 0 && ty >= 0 && tx < 12 && ty < 8 ? { x: tx, y: ty } : null;
  updateHoverPreview();
});
function updateHoverPreview() {
  const sel = state.selected, h = state.hover;
  if (!sel || !h || state.anim) return;
  if (state.mode === 'move' && state.range) {
    state.path = state.moveTiles.some((t) => t.x === h.x && t.y === h.y)
      ? pathTo(state.range, sel, h.x, h.y) : null;
  }
  if ((state.mode === 'action' || state.mode === 'attack' || state.mode === 'move')) {
    const u = unitAt(state.battle, h.x, h.y);
    if (u && u.team === 'enemy') state.forecastTarget = u;
  }
  if (state.mode === 'ability') {
    state.areaTiles = state.abilityTiles.some((t) => t.x === h.x && t.y === h.y)
      ? abilityArea(state.battle, sel, h.x, h.y) : [];
  }
}
canvas.addEventListener('click', (ev) => {
  const p = canvasPos(ev);
  const btn = [...state.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { handleButton(btn); return; }
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (tx >= 0 && ty >= 0 && tx < 12 && ty < 8) clickTile(tx, ty);
});
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  audio.unlock();
  if (state.screen === 'help') { if (k === 'escape' || k === 'h' || k === 'enter') handleButton({ id: 'close-help' }); return; }
  if (state.screen === 'title') {
    if (k === 'enter' || k === ' ') newBattle(Math.min(state.unlocked, 2));
    if (k === 'h') handleButton({ id: 'help' });
    return;
  }
  const cur = state.cursor;
  if (k === 'arrowleft' || k === 'a') cur.x = Math.max(0, cur.x - 1);
  else if (k === 'arrowright' || k === 'd') cur.x = Math.min(11, cur.x + 1);
  else if (k === 'arrowup' || k === 'w') cur.y = Math.max(0, cur.y - 1);
  else if (k === 'arrowdown' || k === 's') cur.y = Math.min(7, cur.y + 1);
  else if (k === 'enter' || k === ' ') { state.hover = { ...cur }; updateHoverPreview(); clickTile(cur.x, cur.y); }
  else if (k === 'escape') cancelMode();
  else if (k === 'e') handleButton({ id: 'end-turn' });
  else if (k === 'q') handleButton({ id: 'act-ability' });
  else if (k === 'u') undoMove();
  else if (k === 'h') handleButton({ id: 'help' });
  else if (k === 'm') handleButton({ id: 'mute' });
  else if (k === 'f') handleButton({ id: 'speed' });
  else if (k === 'r') handleButton({ id: 'restart' });
  else if (k === 't') { state.showThreat = !state.showThreat; if (state.showThreat) computeThreat(); }
  else if (k === 'tab') {
    ev.preventDefault();
    const ready = living(state.battle, 'hero').filter((u) => !u.acted);
    if (ready.length) {
      const i = ready.indexOf(state.selected);
      selectUnit(ready[(i + 1) % ready.length]);
    }
  }
  state.hover = { ...cur };
  updateHoverPreview();
});

function drawBackdrop(time) {
  const g = c.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#2b2a4e'); g.addColorStop(0.45, '#4a3560'); g.addColorStop(0.75, '#7a4460'); g.addColorStop(1, '#2a2438');
  c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
  // stars + moon
  c.fillStyle = 'rgba(255,244,214,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % 1280, sy = (i * 97) % 300;
    c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(time * 1.4 + i * 2.1));
    c.fillRect(sx, sy, 2, 2);
  }
  c.globalAlpha = 1;
  c.fillStyle = '#f6e3b4'; c.beginPath(); c.arc(866, 40, 17, 0, 7); c.fill();
  c.fillStyle = 'rgba(246,227,180,0.16)'; c.beginPath(); c.arc(866, 40, 30, 0, 7); c.fill();
  // far mountains + pine ridge silhouettes
  c.fillStyle = 'rgba(38,34,66,0.85)';
  c.beginPath(); c.moveTo(0, 720);
  for (let x = 0; x <= 1280; x += 80) c.lineTo(x, 640 - Math.abs(Math.sin(x * 0.011)) * 90);
  c.lineTo(1280, 720); c.closePath(); c.fill();
  c.fillStyle = 'rgba(24,26,48,0.9)';
  c.beginPath(); c.moveTo(0, 720);
  for (let x = 0; x <= 1280; x += 46) c.lineTo(x, 688 - Math.abs(Math.sin(x * 0.05 + 2)) * 34);
  c.lineTo(1280, 720); c.closePath(); c.fill();
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const time = now / 1000;
  for (const f of state.floaters) { f.y -= dt * 34; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.banner) state.banner.t -= dt;
  draw(time);
}
function draw(time) {
  drawBackdrop(time);
  drawBoard(c, state, time);
  drawHud(c, state, time);
  if (state.screen === 'title') { drawTitle(c, state, time); drawHudButtonsOnly(); }
  if (state.screen === 'help') drawHelp(c, state);
  if (state.battle.over && state.screen === 'battle' && !shot) drawEndScreen(c, state, time);
  if (shot === 'victory') drawEndScreen(c, state, time);
}
// Title overlay covers some HUD buttons; keep only buttons drawn after it clickable
// by re-registering: drawTitle already appended its buttons last, and click search
// goes in reverse, so title buttons win. This hook documents that ordering.
function drawHudButtonsOnly() {}

if (shot) {
  stageShot(shot, state, seed);
  let painted = 0;
  const paint = () => {
    draw(2.4);
    painted++;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  announce('Emberfall Banner. Choose a map, or press Enter to battle.');
  requestAnimationFrame(frame);
}

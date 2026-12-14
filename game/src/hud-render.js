// HUD rendering: top banner, unit panel, forecast, turn-order ribbon, overlays, buttons.
import { ABILITIES, CLASSES, DIFFICULTIES, MAPS } from './game-data.js';
import { forecast, living, terrainAt, turnOrder } from './tactics-logic.js';
import { drawUnitFigure, rr } from './board-render.js';

export const PANEL_X = 894, PANEL_W = 368;

export function panel(c, x, y, w, h, fill = 'rgba(24,26,44,0.94)') {
  c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, x + 3, y + 5, w, h, 14); c.fill();
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(52,54,84,0.97)'); g.addColorStop(1, fill);
  c.fillStyle = g; rr(c, x, y, w, h, 14); c.fill();
  c.strokeStyle = 'rgba(232,196,106,0.75)'; c.lineWidth = 2; rr(c, x, y, w, h, 14); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 1; rr(c, x + 5, y + 5, w - 10, h - 10, 10); c.stroke();
}
export function button(c, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.mouse && state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  state.buttons.push({ id, x, y, w, h, data: opts.data });
  const g = c.createLinearGradient(x, y, x, y + h);
  if (opts.disabled) { g.addColorStop(0, '#3c3f52'); g.addColorStop(1, '#2c2f42'); }
  else if (opts.primary) { g.addColorStop(0, hover ? '#f6a83c' : '#e4572e'); g.addColorStop(1, hover ? '#d96a1e' : '#b03a2e'); }
  else if (opts.active) { g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#2b6cb0'); }
  else { g.addColorStop(0, hover ? '#565a7d' : '#43476a'); g.addColorStop(1, hover ? '#3d4060' : '#30334e'); }
  c.fillStyle = g; rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = opts.primary ? '#ffd98a' : 'rgba(232,196,106,0.55)'; c.lineWidth = 1.6; rr(c, x, y, w, h, 9); c.stroke();
  c.fillStyle = opts.disabled ? '#8b8fa8' : '#fff7e6';
  c.font = 'bold ' + (opts.font || 16) + 'px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(label, x + w / 2, y + h / 2 + 1);
  c.textBaseline = 'alphabetic';
}
function text(c, s, x, y, size = 15, color = '#f2ead8', align = 'left', bold = false) {
  c.fillStyle = color; c.font = (bold ? 'bold ' : '') + size + 'px Georgia, serif'; c.textAlign = align;
  c.fillText(s, x, y);
}
function hpBar(c, x, y, w, unit, h = 14) {
  c.fillStyle = 'rgba(8,10,18,0.85)'; rr(c, x, y, w, h, 5); c.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  const g = c.createLinearGradient(x, y, x + w, y);
  if (unit.team === 'hero') { g.addColorStop(0, '#4fae3f'); g.addColorStop(1, '#a8e063'); }
  else { g.addColorStop(0, '#a83226'); g.addColorStop(1, '#ff7a5c'); }
  c.fillStyle = g;
  if (frac > 0) { rr(c, x + 2, y + 2, (w - 4) * frac, h - 4, 4); c.fill(); }
  text(c, 'HP ' + unit.hp + ' / ' + unit.maxHp, x + w / 2, y + h - 3.5, 11.5, '#ffffff', 'center', true);
}

export function drawTopBar(c, state) {
  const b = state.battle;
  panel(c, 10, 8, 1260, 48);
  // lantern sigil
  c.fillStyle = '#ffb347'; c.beginPath(); c.arc(38, 32, 11, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,180,80,0.30)'; c.beginPath(); c.arc(38, 32, 19, 0, 7); c.fill();
  c.strokeStyle = '#8a6a3b'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(38, 14); c.lineTo(38, 50); c.stroke();
  text(c, 'EMBERFALL BANNER', 62, 30, 19, '#ffd98a', 'left', true);
  text(c, b.map.name, 62, 48, 12.5, '#c9c2ae');
  text(c, 'OBJECTIVE', 640, 24, 11, '#e8c46a', 'center', true);
  text(c, b.map.objective, 640, 45, 17.5, '#fff7e6', 'center', true);
  const phase = b.over ? (b.over === 'victory' ? 'VICTORY' : 'DEFEAT')
    : b.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
  c.fillStyle = b.phase === 'player' && !b.over ? 'rgba(70,150,255,0.30)' : 'rgba(255,80,60,0.32)';
  rr(c, 1006, 15, 178, 34, 9); c.fill();
  c.strokeStyle = b.phase === 'player' && !b.over ? '#8fd0ff' : '#ff9d7a'; c.lineWidth = 1.6; rr(c, 1006, 15, 178, 34, 9); c.stroke();
  text(c, phase, 1095, 38, 16, '#ffffff', 'center', true);
  text(c, 'TURN ' + b.turn, 965, 38, 17, '#ffd98a', 'center', true);
  button(c, state, 'help', 1194, 15, 34, 34, '?', { font: 19 });
  button(c, state, 'mute', 1234, 15, 30, 34, state.muted ? 'Off' : 'Snd', { font: 16 });
}

function drawSelectedCard(c, state, time) {
  const u = state.selected || state.inspect;
  const x = PANEL_X, y = 66;
  panel(c, x, y, PANEL_W, 252);
  if (!u) {
    text(c, 'THE BANNER COMPANY', x + 18, y + 34, 17, '#ffd98a', 'left', true);
    text(c, 'Select a lantern-knight to move.', x + 18, y + 60, 14.5, '#e6ddc8');
    text(c, 'Blue tiles: movement · Red: attack range', x + 18, y + 84, 13.5, '#aeb6d8');
    text(c, 'Forest/ruins give cover, hills extend range,', x + 18, y + 106, 13.5, '#aeb6d8');
    text(c, 'the river can only be crossed at the bridge.', x + 18, y + 126, 13.5, '#aeb6d8');
    const heroes = living(state.battle, 'hero'), foes = living(state.battle, 'enemy');
    text(c, 'Heroes standing: ' + heroes.length + ' / 5', x + 18, y + 162, 16, '#a8e063', 'left', true);
    text(c, 'Ash wraiths remaining: ' + foes.length, x + 18, y + 188, 16, '#ff9d7a', 'left', true);
    text(c, 'Red ! = enemy can strike next phase.', x + 18, y + 218, 13.5, '#e6ddc8');
    text(c, 'Press T to preview the threat zone.', x + 18, y + 238, 13.5, '#aeb6d8');
    return;
  }
  const cl = CLASSES[u.cls];
  // portrait medallion
  const px = x + 58, py = y + 66;
  const g = c.createRadialGradient(px, py - 16, 6, px, py, 52);
  g.addColorStop(0, u.team === 'hero' ? '#6b4a2a' : '#3d3468'); g.addColorStop(1, '#191b2e');
  c.fillStyle = g; c.beginPath(); c.arc(px, py, 50, 0, 7); c.fill();
  c.strokeStyle = u.team === 'hero' ? '#e8c46a' : '#ff7a5c'; c.lineWidth = 3; c.stroke();
  c.save(); c.beginPath(); c.arc(px, py, 47, 0, 7); c.clip();
  drawUnitFigure(c, u, px, py + 34, 1.05, time, { flip: u.team === 'enemy' });
  c.restore();
  text(c, u.name, x + 122, y + 40, 21, '#fff7e6', 'left', true);
  text(c, cl.label + ' · Lv ' + u.level, x + 122, y + 63, 14.5, u.team === 'hero' ? '#ffd98a' : '#ff9d7a', 'left', true);
  hpBar(c, x + 122, y + 74, 224, u, 17);
  // XP bar
  if (u.team === 'hero') {
    c.fillStyle = 'rgba(8,10,18,0.85)'; rr(c, x + 122, y + 97, 224, 10, 4); c.fill();
    c.fillStyle = '#5aa9e6'; rr(c, x + 124, y + 99, 220 * Math.min(1, u.xp / 100), 6, 3); c.fill();
    text(c, 'XP ' + u.xp + '/100', x + 234, y + 105.5, 10, '#d8ecff', 'center', true);
  }
  const stats = [['ATK', u.atk], ['DEF', u.def + (u.guard || 0)], ['MOVE', u.move],
    ['RANGE', u.minR === u.maxR ? u.minR : u.minR + '-' + u.maxR], ['HIT', u.hit + '%'], ['CRIT', u.crit + '%']];
  stats.forEach(([label, val], i) => {
    const sx = x + 18 + (i % 3) * 118, sy = y + 132 + Math.floor(i / 3) * 44;
    c.fillStyle = 'rgba(255,255,255,0.06)'; rr(c, sx, sy, 108, 38, 8); c.fill();
    c.strokeStyle = 'rgba(232,196,106,0.30)'; c.lineWidth = 1; rr(c, sx, sy, 108, 38, 8); c.stroke();
    text(c, label, sx + 54, sy + 16, 11, '#aeb6d8', 'center', true);
    text(c, '' + val, sx + 54, sy + 34, 17, '#fff7e6', 'center', true);
  });
  const terr = terrainAt(state.battle, u.x, u.y);
  text(c, cl.weapon, x + 18, y + 238, 14, '#e6ddc8', 'left', true);
  text(c, 'on ' + terr.name + (terr.cover ? ' · cover ' + terr.cover + '%' : '') + (terr.def ? ' · DEF+' + terr.def : ''),
    x + PANEL_W - 18, y + 238, 13, '#aeb6d8', 'right');
}

function drawForecast(c, state) {
  const x = PANEL_X, y = 330;
  const a = state.selected, d = state.forecastTarget;
  if (a && d && d.alive) {
    panel(c, x, y, PANEL_W, 128, 'rgba(58,30,34,0.95)');
    const f = forecast(state.battle, a, d);
    text(c, 'COMBAT FORECAST', x + PANEL_W / 2, y + 26, 14, '#ffb59d', 'center', true);
    text(c, a.name, x + 20, y + 54, 16, '#a8e063', 'left', true);
    text(c, '>', x + PANEL_W / 2, y + 54, 16, '#ffd98a', 'center', true);
    text(c, d.name, x + PANEL_W - 20, y + 54, 16, '#ff9d7a', 'right', true);
    text(c, 'Damage  ' + f.dmg, x + 20, y + 82, 17, '#ffffff', 'left', true);
    text(c, 'Hit  ' + f.hit + '%', x + 150, y + 82, 17, '#ffffff', 'left', true);
    text(c, 'Crit  ' + f.crit + '%', x + 252, y + 82, 17, '#ffd94d', 'left', true);
    text(c, f.counter ? 'Counterattack: ' + f.counter + ' damage if they survive'
      : 'No counterattack — out of their reach', x + 20, y + 108, 13.5, f.counter ? '#ffb59d' : '#a8e063');
    if (f.cover) text(c, d.name + ' has ' + f.cover + '% cover from ' + f.terrain, x + PANEL_W - 20, y + 108, 12, '#aeb6d8', 'right');
    return 128;
  }
  if (state.mode === 'ability' && a) {
    const ab = ABILITIES[a.ability];
    panel(c, x, y, PANEL_W, 128, 'rgba(64,40,24,0.95)');
    text(c, ab.name.toUpperCase(), x + PANEL_W / 2, y + 30, 19, '#ffd98a', 'center', true);
    text(c, ab.desc, x + PANEL_W / 2, y + 58, 14.5, '#fff7e6', 'center');
    const caught = (state.areaTiles || [])
      .map((t) => state.battle.units.find((u) => u.alive && u.x === t.x && u.y === t.y))
      .filter((u) => u && u.team !== a.team);
    text(c, caught.length ? 'Catches: ' + caught.map((u) => u.name).join(', ') : 'Aim with the mouse, click to unleash',
      x + PANEL_W / 2, y + 88, 14, caught.length ? '#ffb59d' : '#aeb6d8', 'center', true);
    text(c, 'Cooldown ' + ab.cd + ' turns · Esc to cancel', x + PANEL_W / 2, y + 112, 12.5, '#aeb6d8', 'center');
    return 128;
  }
  // battle log
  panel(c, x, y, PANEL_W, 128);
  text(c, 'BATTLE LOG', x + 18, y + 28, 13, '#e8c46a', 'left', true);
  const lines = state.log.slice(-4);
  if (!lines.length) text(c, state.battle.map.intro, x + 18, y + 56, 13, '#c9c2ae');
  lines.forEach((line, i) => text(c, '· ' + line, x + 18, y + 56 + i * 20, 13.5, i === lines.length - 1 ? '#fff7e6' : '#aeb6d8'));
  return 128;
}

function drawActions(c, state) {
  const x = PANEL_X, y = 470;
  const u = state.selected;
  const inBattle = state.screen === 'battle' && !state.battle.over && state.battle.phase === 'player' && !state.anim;
  if (u && u.team === 'hero' && inBattle && (state.mode === 'action' || state.mode === 'attack' || state.mode === 'ability')) {
    const ab = ABILITIES[u.ability];
    button(c, state, 'act-attack', x, y, 176, 46, 'Attack', { primary: state.mode === 'attack', font: 17 });
    button(c, state, 'act-ability', x + 192, y, 176, 46,
      u.cd > 0 ? ab.name + ' (' + u.cd + ')' : ab.name,
      { disabled: u.cd > 0, active: state.mode === 'ability', font: 15.5 });
    button(c, state, 'act-wait', x, y + 56, 112, 42, 'Wait', {});
    button(c, state, 'act-undo', x + 128, y + 56, 112, 42, 'Undo Move', { disabled: !state.undoPos });
    button(c, state, 'act-cancel', x + 256, y + 56, 112, 42, 'Cancel', {});
  } else if (u && u.team === 'hero' && inBattle && state.mode === 'move') {
    text(c, 'Choose a blue tile to move — or stay and act.', x + PANEL_W / 2, y + 24, 14.5, '#d8ecff', 'center', true);
    button(c, state, 'act-stay', x, y + 38, 176, 46, 'Stay & Act', { primary: true });
    button(c, state, 'act-cancel', x + 192, y + 38, 176, 46, 'Cancel', {});
  } else {
    // minimap + legend
    panel(c, x, y, PANEL_W, 98);
    text(c, 'FIELD MAP', x + 16, y + 24, 12, '#e8c46a', 'left', true);
    const mx = x + 16, my = y + 34, mw = 13;
    for (let ty = 0; ty < 8; ty++) for (let tx = 0; tx < 12; tx++) {
      const ch = state.battle.map.rows[ty][tx];
      c.fillStyle = ch === '~' ? '#27567d' : ch === 'F' ? '#275434' : ch === 'W' ? '#55504e'
        : ch === 'H' ? '#8a7a52' : ch === 'R' ? '#6d6a63' : '#4d6b4a';
      c.fillRect(mx + tx * mw, my + ty * 7, mw - 1.5, 5.5);
    }
    for (const u2 of state.battle.units) {
      if (!u2.alive) continue;
      c.fillStyle = u2.team === 'hero' ? '#ffd94d' : '#ff5a3c';
      c.beginPath(); c.arc(mx + u2.x * mw + 6, my + u2.y * 7 + 3, 3.4, 0, 7); c.fill();
      c.strokeStyle = '#14162a'; c.lineWidth = 1; c.stroke();
    }
    text(c, 'Forest cover 20%', x + 190, y + 48, 12.5, '#a8e063');
    text(c, 'Ruins cover 25%', x + 190, y + 68, 12.5, '#d8d2c4');
    text(c, 'Hill: +1 range', x + 190, y + 88, 12.5, '#ffd98a');
  }
  // end turn row
  const canEnd = inBattle;
  button(c, state, 'end-turn', x, 578, 232, 52, 'END TURN', { primary: canEnd, disabled: !canEnd, font: 19 });
  button(c, state, 'speed', x + 246, 578, 56, 52, state.speed > 1 ? '2×' : '1×', { font: 17 });
  button(c, state, 'restart', x + 312, 578, 56, 52, 'Reset', { font: 13 });
}

export function drawTurnOrder(c, state, time) {
  panel(c, 10, 652, 1260, 60);
  text(c, 'TURN', 34, 678, 12, '#e8c46a', 'center', true);
  text(c, 'ORDER', 34, 694, 12, '#e8c46a', 'center', true);
  const order = turnOrder(state.battle);
  const chipW = Math.min(86, 1160 / Math.max(1, order.length));
  order.forEach((u, i) => {
    const x = 66 + i * chipW, y = 658;
    const done = (u.team === 'hero') === (state.battle.phase === 'player') ? u.acted : true;
    c.fillStyle = state.selected === u ? 'rgba(255,217,138,0.35)'
      : u.team === 'hero' ? 'rgba(90,169,230,0.20)' : 'rgba(255,90,60,0.20)';
    rr(c, x, y, chipW - 6, 48, 9); c.fill();
    c.strokeStyle = state.selected === u ? '#ffd98a' : u.team === 'hero' ? 'rgba(143,208,255,0.7)' : 'rgba(255,157,122,0.7)';
    c.lineWidth = state.selected === u ? 2.6 : 1.4; rr(c, x, y, chipW - 6, 48, 9); c.stroke();
    c.save(); if (done && state.battle.phase === 'player' && u.team === 'hero') c.globalAlpha = 0.45;
    c.beginPath(); rr(c, x, y, chipW - 6, 48, 9); c.clip();
    drawUnitFigure(c, u, x + (chipW - 6) / 2, y + 44, 0.52, time, { flip: u.team === 'enemy' });
    c.restore();
    const frac = Math.max(0, u.hp / u.maxHp);
    c.fillStyle = 'rgba(8,10,18,0.8)'; c.fillRect(x + 5, y + 41, chipW - 16, 5);
    c.fillStyle = u.team === 'hero' ? '#7ed957' : '#ff6b57';
    c.fillRect(x + 5, y + 41, (chipW - 16) * frac, 5);
    if (u.team === 'hero' && u.acted && state.battle.phase === 'player') {
      text(c, '✓', x + chipW - 16, y + 17, 15, '#a8e063', 'center', true);
    }
  });
  if (order.length <= 6) {
    text(c, 'Click unit, blue move, red attack · E end turn · Tab next · U undo · H help',
      1252, 706, 11.5, '#8b8fa8', 'right');
  }
}

export function drawBanner(c, state) {
  if (!state.banner || state.banner.t <= 0) return;
  const a = Math.min(1, state.banner.t * 2.2);
  c.save(); c.globalAlpha = a;
  const w = 620, x = 450 - w / 2, y = 300;
  const g = c.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, 'rgba(20,20,40,0)'); g.addColorStop(0.18, 'rgba(20,20,40,0.92)');
  g.addColorStop(0.82, 'rgba(20,20,40,0.92)'); g.addColorStop(1, 'rgba(20,20,40,0)');
  c.fillStyle = g; c.fillRect(x, y, w, 104);
  c.fillStyle = state.banner.color || '#ffd98a'; c.fillRect(x + 90, y + 8, w - 180, 2.5);
  c.fillRect(x + 90, y + 94, w - 180, 2.5);
  text(c, state.banner.text, 450, y + 58, 44, '#fff7e6', 'center', true);
  if (state.banner.sub) text(c, state.banner.sub, 450, y + 84, 16, '#e8c46a', 'center');
  c.restore();
}

export function drawTitle(c, state, time) {
  const g = c.createLinearGradient(0, 0, 760, 0);
  g.addColorStop(0, 'rgba(14,14,32,0.94)'); g.addColorStop(0.78, 'rgba(14,14,32,0.82)'); g.addColorStop(1, 'rgba(14,14,32,0)');
  c.fillStyle = g; c.fillRect(0, 56, 780, 596);
  // hanging banner
  c.fillStyle = '#b03a2e';
  c.beginPath(); c.moveTo(64, 84); c.lineTo(150, 84); c.lineTo(150, 210); c.lineTo(107, 186); c.lineTo(64, 210); c.closePath(); c.fill();
  c.strokeStyle = '#e8c46a'; c.lineWidth = 2.4; c.stroke();
  c.fillStyle = '#ffb347'; c.beginPath(); c.arc(107, 128, 17, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,180,80,0.35)'; c.beginPath(); c.arc(107, 128, 28 + Math.sin(time * 3) * 3, 0, 7); c.fill();
  c.strokeStyle = '#5d422a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(52, 84); c.lineTo(162, 84); c.stroke();

  text(c, 'EMBERFALL', 182, 150, 64, '#ffd98a', 'left', true);
  text(c, 'B A N N E R', 186, 198, 40, '#fff7e6', 'left', true);
  text(c, 'Lantern-knights against the ash wraiths, at dusk.', 186, 230, 16.5, '#e6ddc8');
  text(c, 'Move on blue, strike on red. Terrain is a weapon:', 186, 254, 14.5, '#aeb6d8');
  text(c, 'forest cover, ruin walls, hills that stretch a bowshot.', 186, 275, 14.5, '#aeb6d8');

  MAPS.forEach((m, i) => {
    const y = 300 + i * 62;
    const locked = i > state.unlocked;
    button(c, state, 'map', 186, y, 420, 52,
      (locked ? 'Locked · ' : i < state.unlocked ? 'Done · ' : '') + m.name, { data: i, disabled: locked, primary: i === state.unlocked, font: 17 });
  });
  text(c, 'DIFFICULTY', 186, 512, 12, '#e8c46a', 'left', true);
  DIFFICULTIES.forEach((d, i) => {
    button(c, state, 'difficulty', 186 + i * 142, 522, 132, 40, d.label,
      { data: i, active: state.difficulty === i, font: 15 });
  });
  button(c, state, 'help', 186, 578, 200, 46, 'How to Play', { font: 16 });
  button(c, state, 'map', 400, 578, 206, 46, 'To Battle', { data: Math.min(state.unlocked, 2), primary: true, font: 17 });
}

export function drawHelp(c, state) {
  c.fillStyle = 'rgba(8,8,20,0.72)'; c.fillRect(0, 0, 1280, 720);
  panel(c, 290, 92, 700, 536);
  text(c, 'HOW TO PLAY', 640, 142, 30, '#ffd98a', 'center', true);
  const lines = [
    ['Your phase', 'Click a hero (or Tab). Blue tiles are movement — terrain costs apply.'],
    ['Attack', 'After moving, red tiles are weapon range. Hover a foe for the forecast:'],
    ['', 'damage, hit chance, crit, and whether they counterattack.'],
    ['Abilities', 'Shieldwall guards allies · Thorn Volley hits a cross · Ember Nova'],
    ['', 'blasts 3×3 · Dawn Mend heals · Piercing Dash charges a line.'],
    ['Terrain', 'Forest 20% cover · Ruins 25% · Hill +1 range for bows/spells ·'],
    ['', 'River is impassable except the bridge · Walls block movement.'],
    ['Enemy intent', 'A red ! means that foe can reach a hero next phase; the dashed'],
    ['', 'ring marks who is threatened. Press T for the full threat zone.'],
    ['Keys', 'Arrows/WASD cursor · Enter select · E end turn · U undo move ·'],
    ['', 'Q ability · F speed · M mute · Esc cancel · R restart.'],
    ['Campaign', 'Win maps to unlock the next; heroes keep levels and XP between maps.'],
    ['', 'Defeat the Ashen Herald on map III to raise the banner again.'],
  ];
  lines.forEach(([head, body], i) => {
    if (head) text(c, head, 340, 186 + i * 30, 15, '#ffd98a', 'left', true);
    text(c, body, 490, 186 + i * 30, 14.5, '#f2ead8');
  });
  button(c, state, 'close-help', 530, 556, 220, 48, 'Back to Battle', { primary: true, font: 17 });
}

export function drawEndScreen(c, state, time) {
  const b = state.battle;
  const win = b.over === 'victory';
  c.fillStyle = win ? 'rgba(30,24,8,0.55)' : 'rgba(20,6,10,0.66)';
  c.fillRect(0, 56, 1280, 596);
  panel(c, 96, 128, 708, 452);
  text(c, win ? 'VICTORY' : 'THE BANNER FALLS', 450, 196, 52, win ? '#ffd98a' : '#ff9d7a', 'center', true);
  text(c, win ? b.map.name + ' is ours. The lanterns burn on.' : 'The ash takes ' + b.map.name + '. Rally and try again.',
    450, 230, 16.5, '#e6ddc8', 'center');
  // surviving heroes with figures
  const heroes = b.units.filter((u) => u.team === 'hero');
  heroes.forEach((u, i) => {
    const x = 128 + i * 134, y = 262;
    c.fillStyle = u.alive ? 'rgba(255,217,138,0.14)' : 'rgba(120,120,130,0.14)';
    rr(c, x, y, 124, 132, 12); c.fill();
    c.strokeStyle = u.alive ? 'rgba(232,196,106,0.7)' : 'rgba(150,150,160,0.5)'; c.lineWidth = 1.8;
    rr(c, x, y, 124, 132, 12); c.stroke();
    c.save(); if (!u.alive) c.globalAlpha = 0.4;
    c.beginPath(); rr(c, x, y, 124, 132, 12); c.clip();
    drawUnitFigure(c, u, x + 62, y + 92, 0.95, time);
    c.restore();
    text(c, u.name, x + 62, y + 116, 13.5, '#fff7e6', 'center', true);
    text(c, u.alive ? 'Lv ' + u.level + ' · HP ' + u.hp + '/' + u.maxHp : 'Fallen', x + 62, y + 132 - 4, 11.5,
      u.alive ? '#a8e063' : '#ff9d7a', 'center', true);
  });
  const stats = [
    ['Turns', b.turn], ['Foes felled', b.stats.kills], ['Damage dealt', b.stats.dealt],
    ['Damage taken', b.stats.taken], ['Healing', b.stats.heals],
  ];
  stats.forEach(([label, val], i) => {
    const x = 128 + i * 134;
    text(c, '' + val, x + 62, 446, 26, '#ffd98a', 'center', true);
    text(c, label, x + 62, 468, 12, '#aeb6d8', 'center');
  });
  // campaign progress
  MAPS.forEach((m, i) => {
    const x = 340 + i * 110, y = 500;
    c.fillStyle = i <= state.unlocked ? '#e4572e' : '#3c3f52';
    c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill();
    c.strokeStyle = '#e8c46a'; c.lineWidth = 2.2; c.stroke();
    text(c, ['I', 'II', 'III'][i], x, y + 5.5, 14, '#fff', 'center', true);
    if (i < 2) { c.strokeStyle = i < state.unlocked ? '#e8c46a' : '#3c3f52'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x + 19, y); c.lineTo(x + 91, y); c.stroke(); }
  });
  if (win && b.mapIndex < 2) button(c, state, 'next-map', 238, 528, 220, 46, 'Next Map >', { primary: true, font: 17 });
  else if (win) button(c, state, 'title', 238, 528, 220, 46, 'Campaign Complete', { primary: true, font: 16 });
  else button(c, state, 'restart', 238, 528, 220, 46, 'Try Again', { primary: true, font: 17 });
  button(c, state, 'title', 478, 528, 180, 46, 'Title', { font: 16 });
}

export function drawHud(c, state, time) {
  state.buttons = [];
  drawTopBar(c, state);
  drawSelectedCard(c, state, time);
  drawForecast(c, state);
  drawActions(c, state);
  drawTurnOrder(c, state, time);
  drawBanner(c, state);
}

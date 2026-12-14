// Board rendering: dusk battlefield, textured terrain, vector unit figures, overlays.
import { CLASSES, COLS, ROWS } from './game-data.js';
import { enemyIntents, key, terrainAt } from './tactics-logic.js';

export const TILE = 72, BX = 18, BY = 66;
export const tileCX = (x) => BX + x * TILE + TILE / 2;
export const tileCY = (y) => BY + y * TILE + TILE / 2;
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
export { rr };

const GRASS = ['#4d6b4a', '#54754e', '#476344', '#5a7a50'];
function drawTile(c, battle, x, y, time) {
  const ch = battle.map.rows[y][x];
  const px = BX + x * TILE, py = BY + y * TILE;
  const v = hash(x, y);
  let base = GRASS[Math.floor(v * 4)];
  if (ch === 'F') base = v > 0.5 ? '#33523c' : '#2c4a36';
  if (ch === 'H') base = v > 0.5 ? '#8a7a52' : '#7d6e49';
  if (ch === 'R') base = v > 0.5 ? '#6d6a63' : '#625f58';
  if (ch === '~') base = '#27567d';
  if (ch === '=') base = '#7a5c3d';
  if (ch === 'W') base = '#55504e';
  if (ch === 'S' || ch === 'B') base = '#5f7050';
  c.fillStyle = base; c.fillRect(px, py, TILE, TILE);
  // bevelled top face gives the board a shallow isometric lean
  const g = c.createLinearGradient(px, py, px, py + TILE);
  g.addColorStop(0, 'rgba(255,214,150,0.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(10,10,30,0.22)');
  c.fillStyle = g; c.fillRect(px, py, TILE, TILE);
  // speckle texture
  c.fillStyle = 'rgba(0,0,0,0.10)';
  for (let i = 0; i < 5; i++) c.fillRect(px + 6 + hash(x, y, i + 1) * 58, py + 6 + hash(x, y, i + 9) * 58, 3, 2);
  c.fillStyle = 'rgba(255,230,180,0.10)';
  for (let i = 0; i < 3; i++) c.fillRect(px + 8 + hash(x, y, i + 21) * 54, py + 8 + hash(x, y, i + 31) * 54, 4, 2);

  if (ch === '~') {
    c.strokeStyle = 'rgba(170,220,255,0.55)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(time * 1.6 + x + i) * 2;
      c.beginPath();
      for (let s = 0; s <= 4; s++) c.lineTo(px + 6 + s * 15, wy + Math.sin(s * 1.7 + time * 2 + y) * 2.5);
      c.stroke();
    }
    c.fillStyle = 'rgba(120,190,240,0.20)'; c.fillRect(px, py, TILE, 8);
  }
  if (ch === '=') {
    c.fillStyle = '#8d6b45';
    for (let i = 0; i < 5; i++) c.fillRect(px + 3, py + 4 + i * 14, TILE - 6, 10);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 5; i++) c.fillRect(px + 3, py + 13 + i * 14, TILE - 6, 2);
    c.fillStyle = '#5d422a'; c.fillRect(px, py, 6, TILE); c.fillRect(px + TILE - 6, py, 6, TILE);
    c.fillStyle = '#c9a15e';
    c.beginPath(); c.arc(px + 3, py + 8, 3, 0, 7); c.arc(px + TILE - 3, py + 8, 3, 0, 7); c.fill();
  }
  if (ch === 'H') {
    c.strokeStyle = 'rgba(60,45,20,0.45)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { rr(c, px + 7 + i * 8, py + 9 + i * 8, TILE - 14 - i * 16, TILE - 18 - i * 14, 10); c.stroke(); }
    c.fillStyle = 'rgba(255,220,160,0.20)';
    c.beginPath(); c.ellipse(px + 36, py + 30, 20, 11, 0, 0, 7); c.fill();
    // little pennant marks high ground
    c.strokeStyle = '#3d2c18'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(px + 56, py + 30); c.lineTo(px + 56, py + 8); c.stroke();
    c.fillStyle = '#e4572e';
    c.beginPath(); c.moveTo(px + 56, py + 8); c.lineTo(px + 70, py + 12); c.lineTo(px + 56, py + 17); c.closePath(); c.fill();
  }
  if (ch === 'R') {
    c.strokeStyle = 'rgba(30,28,26,0.5)'; c.lineWidth = 2;
    c.strokeRect(px + 5, py + 5, 30, 30); c.strokeRect(px + 37, py + 5, 30, 30);
    c.strokeRect(px + 5, py + 37, 30, 30); c.strokeRect(px + 37, py + 37, 30, 30);
    // broken pillar
    c.fillStyle = '#8f8a80'; c.fillRect(px + 46, py + 12, 13, 30);
    c.fillStyle = '#a49e92'; c.fillRect(px + 43, py + 8, 19, 7);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(px + 54, py + 12, 5, 30);
    c.fillStyle = '#7c766b';
    c.beginPath(); c.ellipse(px + 20, py + 54, 11, 6, 0.4, 0, 7); c.fill();
  }
  if (ch === 'W') {
    c.fillStyle = '#6b6660'; c.fillRect(px + 2, py + 14, TILE - 4, 46);
    c.fillStyle = '#7d7871'; c.fillRect(px + 2, py + 8, TILE - 4, 12);
    c.strokeStyle = 'rgba(20,18,16,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(px + 2, py + 34); c.lineTo(px + TILE - 2, py + 34);
    c.moveTo(px + 24, py + 14); c.lineTo(px + 24, py + 34); c.moveTo(px + 50, py + 34); c.lineTo(px + 50, py + 60);
    c.moveTo(px + 14, py + 34); c.lineTo(px + 14, py + 60); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.30)'; c.fillRect(px + 2, py + 54, TILE - 4, 8);
  }
  if (ch === 'S') {
    c.fillStyle = '#4a4238'; c.fillRect(px + 28, py + 26, 16, 30);
    c.fillStyle = '#6d5b3a'; c.beginPath();
    c.moveTo(px + 22, py + 28); c.lineTo(px + 36, py + 12); c.lineTo(px + 50, py + 28); c.closePath(); c.fill();
    const glow = 0.65 + Math.sin(time * 3 + x) * 0.2;
    c.fillStyle = `rgba(255,196,86,${glow})`;
    c.beginPath(); c.arc(px + 36, py + 40, 6, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,180,80,0.18)';
    c.beginPath(); c.arc(px + 36, py + 40, 17, 0, 7); c.fill();
  }
  if (ch === 'B') {
    c.fillStyle = '#7c766b'; c.fillRect(px + 24, py + 44, 24, 16);
    c.strokeStyle = '#3d2c18'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(px + 36, py + 46); c.lineTo(px + 36, py + 6); c.stroke();
    c.fillStyle = '#b03a2e';
    c.beginPath(); c.moveTo(px + 36, py + 7); c.lineTo(px + 62, py + 13); c.lineTo(px + 56, py + 24); c.lineTo(px + 36, py + 27); c.closePath(); c.fill();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(px + 45, py + 16, 4, 0, 7); c.fill();
  }
  // grid
  c.strokeStyle = 'rgba(16,18,28,0.55)'; c.lineWidth = 1.5; c.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  c.strokeStyle = 'rgba(255,225,180,0.10)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(px + 1, py + 1); c.lineTo(px + TILE - 1, py + 1); c.stroke();
}

function drawTree(c, px, py, s, tone) {
  c.fillStyle = '#4a3220'; c.fillRect(px - 2 * s, py - 6 * s, 4 * s, 8 * s);
  const greens = ['#1e4028', '#275434', '#2f653c'];
  for (let i = 0; i < 3; i++) {
    c.fillStyle = greens[(i + tone) % 3];
    const w = (17 - i * 4) * s, top = py - (16 + i * 11) * s;
    c.beginPath(); c.moveTo(px - w, py - 4 * s - i * 9 * s); c.lineTo(px, top); c.lineTo(px + w, py - 4 * s - i * 9 * s); c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(255,190,90,0.85)';
  c.beginPath(); c.arc(px + 6 * s, py - 14 * s, 2.2 * s, 0, 7); c.fill();
}
function drawForest(c, x, y) {
  const px = BX + x * TILE, py = BY + y * TILE;
  drawTree(c, px + 20, py + 52, 1.05, x % 3);
  drawTree(c, px + 50, py + 58, 1.25, y % 3);
  drawTree(c, px + 38, py + 34, 0.8, (x + y) % 3);
}

/** One unit figure, ~54px tall, distinct silhouette per class. */
export function drawUnitFigure(c, unit, cx, cy, scale = 1, time = 0, opts = {}) {
  const cl = CLASSES[unit.cls];
  const bob = Math.sin(time * 2.2 + unit.id * 1.7) * 1.4;
  const s = scale * (unit.cls === 'herald' ? 1.22 : unit.cls === 'brute' ? 1.14 : 1);
  c.save(); c.translate(cx, cy + bob * scale); c.scale(s, s);
  if (opts.flip) c.scale(-1, 1);
  const hero = unit.team === 'hero';
  const ghost = unit.cls === 'wraith' || unit.cls === 'hexer';
  if (ghost) c.globalAlpha = 0.92;
  // cape / shroud behind
  c.fillStyle = cl.dark;
  c.beginPath();
  c.moveTo(-11, -30); c.quadraticCurveTo(-17, -8, -13, 8); c.lineTo(13, 8);
  c.quadraticCurveTo(17, -8, 11, -30); c.closePath(); c.fill();
  if (unit.cls === 'wraith') { // tattered wings
    c.fillStyle = 'rgba(90,75,160,0.75)';
    for (const d of [-1, 1]) {
      c.beginPath(); c.moveTo(d * 8, -34);
      c.quadraticCurveTo(d * 30, -44, d * 34, -24); c.quadraticCurveTo(d * 24, -28, d * 26, -14);
      c.quadraticCurveTo(d * 16, -20, d * 10, -16); c.closePath(); c.fill();
    }
  }
  // legs / robe tail
  if (ghost || unit.cls === 'mage' || unit.cls === 'cleric' || unit.cls === 'herald') {
    c.fillStyle = cl.color;
    c.beginPath(); c.moveTo(-10, -16); c.lineTo(10, -16); c.lineTo(14, 10);
    c.lineTo(5, 5); c.lineTo(0, 11); c.lineTo(-6, 5); c.lineTo(-14, 10); c.closePath(); c.fill();
  } else {
    c.fillStyle = '#33302e';
    c.fillRect(-10, -14, 8, 20); c.fillRect(2, -14, 8, 20);
    c.fillStyle = '#1f1c1a'; c.fillRect(-11, 4, 10, 5); c.fillRect(1, 4, 10, 5);
  }
  // torso armour
  const tg = c.createLinearGradient(-12, -38, 12, -12);
  tg.addColorStop(0, cl.color); tg.addColorStop(1, cl.dark);
  c.fillStyle = tg;
  c.beginPath(); c.moveTo(-12, -36); c.lineTo(12, -36); c.lineTo(10, -13); c.lineTo(-10, -13); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = 'rgba(255,235,190,0.9)';
  c.beginPath(); c.arc(0, -27, 3.4, 0, 7); c.fill(); // lantern sigil
  c.fillStyle = '#2c2620'; c.fillRect(-10, -16, 20, 4); // belt
  c.fillStyle = '#e8c46a'; c.fillRect(-3, -16, 6, 4);
  // pauldrons
  c.fillStyle = cl.dark;
  c.beginPath(); c.arc(-13, -34, 6.5, 0, 7); c.arc(13, -34, 6.5, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)';
  c.beginPath(); c.arc(-15, -37, 2.4, 0, 7); c.arc(11, -37, 2.4, 0, 7); c.fill();

  // head + headgear per class
  const skin = ghost ? '#ddd6f5' : unit.cls === 'brute' ? '#a86a52' : unit.cls === 'herald' ? '#e8e0d0' : '#f0c297';
  c.fillStyle = skin; c.beginPath(); c.arc(0, -45, 9.5, 0, 7); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.arc(3, -42, 7, 0.3, 2.4); c.fill();
  // eyes
  c.fillStyle = hero ? '#2b1d12' : '#ff5a3c';
  c.beginPath(); c.arc(-3.4, -45, 1.5, 0, 7); c.arc(3.4, -45, 1.5, 0, 7); c.fill();
  if (!hero) { c.fillStyle = 'rgba(255,90,60,0.35)'; c.beginPath(); c.arc(-3.4, -45, 3.4, 0, 7); c.arc(3.4, -45, 3.4, 0, 7); c.fill(); }
  if (unit.cls === 'knight' || unit.cls === 'lancer') {
    c.fillStyle = '#c8ccd4'; c.beginPath(); c.arc(0, -47, 10.5, Math.PI, 0); c.fill();
    c.fillRect(-10.5, -48, 21, 4);
    c.fillStyle = cl.plume;
    c.beginPath(); c.moveTo(0, -58); c.quadraticCurveTo(12, -56, 13, -44); c.quadraticCurveTo(5, -50, 0, -50); c.closePath(); c.fill();
  } else if (unit.cls === 'archer') {
    c.fillStyle = cl.dark; c.beginPath(); c.arc(0, -46, 11, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    c.beginPath(); c.moveTo(-11, -46); c.lineTo(0, -62); c.lineTo(11, -46); c.closePath(); c.fill();
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(4, -56); c.quadraticCurveTo(16, -62, 20, -56); c.stroke(); // feather
    c.fillStyle = cl.plume; c.beginPath(); c.ellipse(17, -58, 5, 2.4, -0.5, 0, 7); c.fill();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    c.fillStyle = cl.dark;
    c.beginPath(); c.ellipse(0, -52, 15, 4.5, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-9, -52); c.quadraticCurveTo(-4, -74, 7, -76); c.quadraticCurveTo(4, -64, 9, -52); c.closePath(); c.fill();
    c.fillStyle = cl.plume; c.beginPath(); c.arc(7, -75, 3, 0, 7); c.fill();
  } else if (unit.cls === 'cleric') {
    c.fillStyle = '#f6e3b4'; c.beginPath(); c.arc(0, -47, 10.5, Math.PI, 0); c.fill();
    c.fillRect(-11, -47, 5, 16); c.fillRect(6, -47, 5, 16);
    c.strokeStyle = '#e8c46a'; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(0, -59, 8, 3, 0, 0, 7); c.stroke(); // halo
  } else if (unit.cls === 'brute') {
    c.fillStyle = '#e8ddc8';
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 7, -52); c.quadraticCurveTo(d * 17, -58, d * 16, -44); c.quadraticCurveTo(d * 11, -48, d * 7, -46); c.closePath(); c.fill(); }
    c.fillStyle = '#3a2a22'; c.fillRect(-8, -38, 16, 5); // jaw guard
  } else if (unit.cls === 'stinger') {
    c.fillStyle = cl.dark; c.beginPath(); c.arc(0, -46, 11, Math.PI, 0); c.fill();
    c.strokeStyle = cl.plume; c.lineWidth = 2.4;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 4, -55); c.quadraticCurveTo(d * 14, -66, d * 18, -58); c.stroke(); }
  } else if (unit.cls === 'herald') {
    c.fillStyle = '#4a4238';
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 5 - 2.4, -53); c.lineTo(i * 5, -66 - (2 - Math.abs(i)) * 3); c.lineTo(i * 5 + 2.4, -53); c.closePath(); c.fill(); }
    c.fillStyle = '#ff5a3c'; c.beginPath(); c.arc(0, -53, 3, 0, 7); c.fill();
  } else { // wraith hood
    c.fillStyle = cl.dark; c.beginPath(); c.arc(0, -45, 12, Math.PI * 0.9, Math.PI * 2.1); c.fill();
    c.beginPath(); c.moveTo(-12, -45); c.lineTo(0, -64); c.lineTo(12, -45); c.closePath(); c.fill();
  }

  // weapons — the silhouette that names the class
  c.lineCap = 'round';
  if (unit.cls === 'knight') {
    c.fillStyle = '#aeb6c2'; rr(c, -26, -40, 15, 30, 6); c.fill(); // shield
    c.strokeStyle = '#e8c46a'; c.lineWidth = 2; rr(c, -26, -40, 15, 30, 6); c.stroke();
    c.fillStyle = '#e4572e'; c.beginPath(); c.arc(-18.5, -26, 4.6, 0, 7); c.fill();
    c.strokeStyle = '#dfe6ee'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(14, -30); c.lineTo(30, -52); c.stroke();
    c.strokeStyle = '#e8c46a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(10, -34); c.lineTo(18, -26); c.stroke();
  } else if (unit.cls === 'archer') {
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 3.4;
    c.beginPath(); c.arc(16, -34, 21, -1.25, 1.25); c.stroke();
    c.strokeStyle = 'rgba(240,240,230,0.9)'; c.lineWidth = 1.4;
    const ax = 16 + Math.cos(1.25) * 21, ay = -34 + Math.sin(1.25) * 21;
    const bx = 16 + Math.cos(-1.25) * 21, by = -34 + Math.sin(-1.25) * 21;
    c.beginPath(); c.moveTo(bx, by); c.lineTo(14, -34); c.lineTo(ax, ay); c.stroke();
    c.strokeStyle = '#e8ddc8'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(8, -34); c.lineTo(34, -34); c.stroke();
    c.fillStyle = '#dfe6ee'; c.beginPath(); c.moveTo(34, -34); c.lineTo(28, -37); c.lineTo(28, -31); c.closePath(); c.fill();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer' || unit.cls === 'cleric') {
    c.strokeStyle = '#6d4a26'; c.lineWidth = 3.6;
    c.beginPath(); c.moveTo(17, -6); c.lineTo(21, -58); c.stroke();
    const glowC = unit.cls === 'cleric' ? '#ffe9a8' : unit.cls === 'mage' ? '#ffb347' : '#8ff5e8';
    c.fillStyle = glowC; c.beginPath(); c.arc(21.5, -62, 6, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,200,110,0.30)'; c.beginPath(); c.arc(21.5, -62, 12 + Math.sin(time * 4 + unit.id) * 2, 0, 7); c.fill();
    if (unit.cls === 'cleric') { c.strokeStyle = '#e8c46a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(15, -62); c.lineTo(28, -62); c.stroke(); }
  } else if (unit.cls === 'lancer' || unit.cls === 'herald') {
    c.strokeStyle = '#7a5c3d'; c.lineWidth = 3.6;
    c.beginPath(); c.moveTo(12, 4); c.lineTo(24, -66); c.stroke();
    c.fillStyle = '#dfe6ee'; c.beginPath(); c.moveTo(24, -76); c.lineTo(20, -62); c.lineTo(28, -62); c.closePath(); c.fill();
    c.fillStyle = unit.cls === 'herald' ? '#3a3430' : '#b03a2e';
    c.beginPath(); c.moveTo(23, -62); c.lineTo(44, -56); c.lineTo(40, -42); c.lineTo(22, -46); c.closePath(); c.fill();
    c.fillStyle = unit.cls === 'herald' ? '#ff5a3c' : '#ffd98a';
    c.beginPath(); c.arc(32, -52, 3.6, 0, 7); c.fill();
  } else if (unit.cls === 'brute') {
    c.strokeStyle = '#5d422a'; c.lineWidth = 4.4;
    c.beginPath(); c.moveTo(14, -26); c.lineTo(28, -48); c.stroke();
    c.fillStyle = '#6b6660'; rr(c, 20, -64, 17, 20, 4); c.fill();
    c.fillStyle = '#8f8a80'; rr(c, 20, -64, 17, 7, 4); c.fill();
    c.fillStyle = '#ff8a5c'; c.beginPath(); c.arc(28, -50, 3, 0, 7); c.fill();
  } else if (unit.cls === 'stinger') {
    c.strokeStyle = '#dfe6ee'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(13, -28); c.quadraticCurveTo(28, -34, 32, -48); c.stroke();
    c.beginPath(); c.moveTo(-13, -28); c.quadraticCurveTo(-26, -22, -30, -34); c.stroke();
  } else { // wraith claws
    c.strokeStyle = '#cfc6ff'; c.lineWidth = 2.6;
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(d * 14, -26 + i * 3); c.quadraticCurveTo(d * 24, -22 + i * 4, d * 27, -14 + i * 5); c.stroke();
    }
  }
  c.restore();
}

function drawUnitOnBoard(c, state, unit, time) {
  const anim = state.unitAnim && state.unitAnim.id === unit.id ? state.unitAnim : null;
  const cx = anim ? anim.px : tileCX(unit.x);
  const cy = anim ? anim.py : tileCY(unit.y) + 16;
  // shadow + team ring
  c.fillStyle = 'rgba(8,10,20,0.38)';
  c.beginPath(); c.ellipse(cx, cy + 9, 25, 8.5, 0, 0, 7); c.fill();
  const done = unit.team === 'hero' && unit.acted && state.battle.phase === 'player';
  c.strokeStyle = unit.team === 'hero' ? (done ? 'rgba(160,160,150,0.8)' : '#ffd98a') : '#ff7a5c';
  c.lineWidth = 3;
  c.beginPath(); c.ellipse(cx, cy + 9, 26, 9.5, 0, 0, 7); c.stroke();
  if (state.selected === unit) {
    const p = 1 + Math.sin(time * 5) * 0.08;
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.6;
    c.beginPath(); c.ellipse(cx, cy + 9, 31 * p, 12 * p, 0, 0, 7); c.stroke();
  }
  c.save();
  if (done) c.globalAlpha = 0.62;
  const lunge = state.lunge && state.lunge.id === unit.id ? state.lunge : null;
  drawUnitFigure(c, unit, cx + (lunge ? lunge.dx : 0), cy + (lunge ? lunge.dy : 0), 0.92, time, { flip: unit.team === 'enemy' });
  c.restore();
  // HP bar + level
  const bw = 46, bx = cx - bw / 2, by = cy + 15;
  c.fillStyle = 'rgba(10,12,20,0.78)'; rr(c, bx - 2, by - 2, bw + 4, 11, 4); c.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  c.fillStyle = unit.team === 'hero' ? (frac > 0.35 ? '#7ed957' : '#ffb347') : (frac > 0.35 ? '#ff6b57' : '#c93b2e');
  if (frac > 0) { rr(c, bx, by, bw * frac, 7, 3); c.fill(); }
  c.fillStyle = '#fff'; c.font = 'bold 10px Georgia, serif'; c.textAlign = 'center';
  c.fillText(unit.hp + '', cx, by + 7.5);
  c.fillStyle = 'rgba(12,14,24,0.85)'; c.beginPath(); c.arc(bx - 4, by + 3.5, 8, 0, 7); c.fill();
  c.strokeStyle = '#e8c46a'; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = '#ffd98a'; c.font = 'bold 10px Georgia, serif';
  c.fillText(unit.level + '', bx - 4, by + 7);
  if (unit.guard > 0) {
    c.fillStyle = '#8fd0ff'; c.font = 'bold 11px Georgia, serif';
    c.fillText('GUARD', cx, cy - 74);
  }
  if (unit.cls === 'herald') {
    c.fillStyle = '#ffd9c9'; c.font = 'bold 12px Georgia, serif';
    c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 4;
    c.fillText('ASHEN HERALD', cx, cy - 84); c.shadowBlur = 0;
  }
}

export function drawBoard(c, state, time) {
  const battle = state.battle;
  // frame + dusk vignette around board
  c.fillStyle = '#1b1f33'; rr(c, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); c.fill();
  c.strokeStyle = '#8a6a3b'; c.lineWidth = 2.5; rr(c, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); c.stroke();
  c.save(); rr(c, BX, BY, COLS * TILE, ROWS * TILE, 8); c.clip();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(c, battle, x, y, time);

  const paintTiles = (tiles, fill, stroke) => {
    for (const t of tiles) {
      const px = BX + t.x * TILE, py = BY + t.y * TILE;
      c.fillStyle = fill; c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      c.strokeStyle = stroke; c.lineWidth = 2.4; c.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  };
  if (state.attackTiles && state.mode === 'move') {
    const moveSet = new Set((state.moveTiles || []).map((t) => t.x + ',' + t.y));
    paintTiles(state.attackTiles.filter((t) => moveSet.has(t.x + ',' + t.y)),
      'rgba(255,70,50,0.14)', 'rgba(255,150,120,0.45)');
    paintTiles(state.attackTiles.filter((t) => !moveSet.has(t.x + ',' + t.y)),
      'rgba(255,70,50,0.42)', 'rgba(255,170,140,0.98)');
  }
  if (state.moveTiles && state.mode === 'move') paintTiles(state.moveTiles, 'rgba(70,150,255,0.36)', 'rgba(160,210,255,0.95)');
  if (state.attackTiles && (state.mode === 'attack' || state.mode === 'action')) paintTiles(state.attackTiles, 'rgba(255,70,50,0.30)', 'rgba(255,150,120,0.95)');
  if (state.abilityTiles && state.mode === 'ability') paintTiles(state.abilityTiles, 'rgba(255,150,40,0.34)', 'rgba(255,205,120,0.98)');
  if (state.areaTiles && state.mode === 'ability') paintTiles(state.areaTiles, 'rgba(255,60,20,0.55)', '#ffe2a8');
  if (state.threatTiles && state.showThreat) paintTiles(state.threatTiles, 'rgba(190,60,255,0.20)', 'rgba(220,160,255,0.55)');

  // path preview
  if (state.path && state.path.length > 1 && state.mode === 'move') {
    c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.setLineDash([2, 9]); c.lineCap = 'round';
    c.beginPath();
    state.path.forEach((p, i) => { const px = tileCX(p.x), py = tileCY(p.y); i ? c.lineTo(px, py) : c.moveTo(px, py); });
    c.stroke(); c.setLineDash([]);
    const end = state.path[state.path.length - 1];
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(tileCX(end.x), tileCY(end.y), 7, 0, 7); c.fill();
    c.fillStyle = '#2b6cb0'; c.beginPath(); c.arc(tileCX(end.x), tileCY(end.y), 4, 0, 7); c.fill();
  }
  // hover + keyboard cursor
  const mark = (t, color) => {
    if (!t) return;
    const px = BX + t.x * TILE, py = BY + t.y * TILE;
    c.strokeStyle = color; c.lineWidth = 3;
    for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [TILE - 4, 4, -1, 1], [4, TILE - 4, 1, -1], [TILE - 4, TILE - 4, -1, -1]]) {
      c.beginPath(); c.moveTo(px + ox + dx * 13, py + oy); c.lineTo(px + ox, py + oy); c.lineTo(px + ox, py + oy + dy * 13); c.stroke();
    }
  };
  mark(state.hover, 'rgba(255,255,255,0.9)');
  mark(state.cursor, '#ffd94d');

  // forest canopy under units (trunks) then units, canopy tops after for depth on empty tiles
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (battle.map.rows[y][x] === 'F') drawForest(c, x, y);

  const units = battle.units.filter((u) => u.alive).slice().sort((a, b) => a.y - b.y);
  for (const u of units) drawUnitOnBoard(c, state, u, time);

  // enemy intent diamonds + threatened-hero reticles
  if (battle.phase === 'player' && !battle.over) {
    const intents = enemyIntents(battle);
    const threatened = new Set();
    for (const [eid, targets] of intents) {
      if (!targets.size) continue;
      targets.forEach((t) => threatened.add(t));
      const e = battle.units.find((u) => u.id === eid);
      const cx = tileCX(e.x) + 26, cy = tileCY(e.y) - 46 + Math.sin(time * 4 + eid) * 2;
      c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4);
      c.fillStyle = '#c93b2e'; rr(c, -10, -10, 20, 20, 4); c.fill();
      c.strokeStyle = '#ffd9c9'; c.lineWidth = 2; rr(c, -10, -10, 20, 20, 4); c.stroke();
      c.restore();
      c.fillStyle = '#fff'; c.font = 'bold 15px Georgia, serif'; c.textAlign = 'center';
      c.fillText('!', cx, cy + 5.5);
    }
    for (const u of battle.units) {
      if (!threatened.has(u.id) || !u.alive) continue;
      const cx = tileCX(u.x), cy = tileCY(u.y) + 16;
      c.strokeStyle = 'rgba(255,80,60,0.85)'; c.lineWidth = 2; c.setLineDash([5, 5]);
      c.beginPath(); c.ellipse(cx, cy + 9, 33, 13, 0, 0, 7); c.stroke(); c.setLineDash([]);
    }
  }

  // projectiles, particles, floaters
  for (const p of state.projectiles || []) {
    c.strokeStyle = p.color; c.lineWidth = 3.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); c.lineTo(p.x, p.y); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, 3.4, 0, 7); c.fill();
  }
  for (const p of state.particles || []) {
    c.globalAlpha = Math.max(0, p.life / p.maxLife);
    c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  c.textAlign = 'center';
  for (const f of state.floaters || []) {
    c.globalAlpha = Math.min(1, f.life * 1.6);
    c.font = 'bold ' + (f.big ? 30 : 21) + 'px Georgia, serif';
    c.lineWidth = 5; c.strokeStyle = 'rgba(10,8,16,0.9)';
    c.strokeText(f.text, f.x, f.y);
    c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;

  // dusk light wash + drifting embers
  const wash = c.createLinearGradient(0, BY, 0, BY + ROWS * TILE);
  wash.addColorStop(0, 'rgba(255,140,70,0.10)'); wash.addColorStop(0.55, 'rgba(80,60,140,0.05)');
  wash.addColorStop(1, 'rgba(16,16,44,0.20)');
  c.fillStyle = wash; c.fillRect(BX, BY, COLS * TILE, ROWS * TILE);
  c.fillStyle = 'rgba(255,190,100,0.8)';
  for (let i = 0; i < 26; i++) {
    const ex = BX + ((hash(i, 7) * COLS * TILE + time * (9 + i % 5 * 3)) % (COLS * TILE));
    const ey = BY + ((hash(i, 13) * ROWS * TILE - time * 7) % (ROWS * TILE) + ROWS * TILE) % (ROWS * TILE);
    c.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time * 2 + i));
    c.beginPath(); c.arc(ex, ey, 1.7, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  c.restore();
}

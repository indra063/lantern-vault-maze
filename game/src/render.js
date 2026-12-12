// Painting the vault: stone walls with a lit top edge, a warm lantern
// pool around the keeper, and a golden EXIT that stays findable in any
// palette. The camera fits small vaults whole and follows in big ones,
// so the maze always reads at a glance, even shrunk to a thumbnail.

import { VIEW } from './config.js';
import { CRACKED, FLOOR, WALL, cellKey } from './maze-gen.js';
import { drawHud } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL_CLEAR = 'clear';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cameraFor(state) {
  const { cols, rows } = state.level;
  const cell = Math.min(58, Math.floor((VIEW.playWidth - 36) / cols), Math.floor((VIEW.height - 36) / rows));
  const viewW = VIEW.playWidth / cell;
  const viewH = VIEW.height / cell;
  const camX = Math.max(0, Math.min(Math.max(0, cols - viewW), state.player.x - viewW / 2));
  const camY = Math.max(0, Math.min(Math.max(0, rows - viewH), state.player.y - viewH / 2));
  const offsetX = cols * cell < VIEW.playWidth ? (VIEW.playWidth - cols * cell) / 2 : -camX * cell;
  const offsetY = rows * cell < VIEW.height ? (VIEW.height - rows * cell) / 2 : -camY * cell;
  return { cell, offsetX, offsetY };
}

function drawExit(ctx, state, px, py, cell, now) {
  const unlocked = state.keysHeld >= state.keysNeeded;
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  ctx.save();
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = unlocked ? 26 * pulse : 10;
  ctx.fillStyle = unlocked ? '#ffcf4d' : '#8a6d2f';
  roundRect(ctx, px + cell * 0.10, py + cell * 0.06, cell * 0.80, cell * 0.88, cell * 0.34);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = unlocked ? '#fff3c4' : '#5e4a20';
  roundRect(ctx, px + cell * 0.22, py + cell * 0.20, cell * 0.56, cell * 0.74, cell * 0.24);
  ctx.fill();
  ctx.fillStyle = '#3a2a05';
  ctx.font = `900 ${Math.max(11, cell * 0.30)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', px + cell / 2, py + cell * 0.52);
  ctx.font = `${Math.max(12, cell * 0.34)}px system-ui, sans-serif`;
  ctx.fillText(unlocked ? '★' : '🔒', px + cell / 2, py + cell * 0.84);
  ctx.restore();
}

function drawPickup(ctx, kind, px, py, cell, now) {
  const cx = px + cell / 2;
  const cy = py + cell / 2 + Math.sin(now * 2.4 + px * 0.05) * cell * 0.04;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (kind === 'key') {
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16;
    ctx.font = `${cell * 0.62}px system-ui, sans-serif`;
    ctx.fillText('🗝️', cx, cy);
  } else if (kind === 'gem') {
    ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#7df9ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - cell * 0.24); ctx.lineTo(cx + cell * 0.18, cy);
    ctx.lineTo(cx, cy + cell * 0.24); ctx.lineTo(cx - cell * 0.18, cy);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'trap') {
    ctx.fillStyle = '#3d0d14';
    roundRect(ctx, px + cell * 0.12, py + cell * 0.12, cell * 0.76, cell * 0.76, 6); ctx.fill();
    ctx.fillStyle = '#e8eef2';
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const sx = px + cell * (0.28 + i * 0.22);
        const sy = py + cell * (0.30 + j * 0.22);
        ctx.beginPath();
        ctx.moveTo(sx - cell * 0.07, sy + cell * 0.08);
        ctx.lineTo(sx, sy - cell * 0.10);
        ctx.lineTo(sx + cell * 0.07, sy + cell * 0.08);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (kind === 'heart') {
    // Drawn, not emoji: a heart must read red at thumbnail size.
    ctx.shadowColor = '#ff5d73'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#ff5d73';
    const s = cell * 0.30;
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.95);
    ctx.bezierCurveTo(cx - s * 1.5, cy, cx - s * 0.85, cy - s * 1.05, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx + s * 0.85, cy - s * 1.05, cx + s * 1.5, cy, cx, cy + s * 0.95);
    ctx.fill();
  } else if (kind === 'oil') {
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffb35c';
    roundRect(ctx, cx - cell * 0.16, cy - cell * 0.10, cell * 0.32, cell * 0.38, 5); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(cx - cell * 0.08, cy - cell * 0.26, cell * 0.16, cell * 0.16);
  } else if (kind === 'chalk') {
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = cell * 0.13; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.22, cy + cell * 0.22);
    ctx.lineTo(cx + cell * 0.22, cy - cell * 0.22);
    ctx.stroke();
  } else if (kind === 'bomb') {
    ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#1c2733';
    ctx.beginPath(); ctx.arc(cx, cy + cell * 0.06, cell * 0.27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy + cell * 0.06, cell * 0.27, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + cell * 0.08, cy - cell * 0.20);
    ctx.quadraticCurveTo(cx + cell * 0.30, cy - cell * 0.38, cx + cell * 0.34, cy - cell * 0.20);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(cx + cell * 0.34, cy - cell * 0.20, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawKeeper(ctx, state, px, py, cell, now) {
  const bob = state.player.moving ? Math.sin(now * 11) * cell * 0.035 : 0;
  const blink = state.invuln > 0 && Math.floor(now * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  // Cloak with a pointed hood, so the keeper reads as a character,
  // not a dot, even in a thumbnail.
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(px, py - cell * 0.52 + bob);
  ctx.quadraticCurveTo(px + cell * 0.38, py - cell * 0.18 + bob, px + cell * 0.34, py + cell * 0.34 + bob);
  ctx.quadraticCurveTo(px, py + cell * 0.46 + bob, px - cell * 0.34, py + cell * 0.34 + bob);
  ctx.quadraticCurveTo(px - cell * 0.38, py - cell * 0.18 + bob, px, py - cell * 0.52 + bob);
  ctx.fill();
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.arc(px, py - cell * 0.10 + bob, cell * 0.24, 0, Math.PI * 2);
  ctx.fill();
  // Hooded face
  ctx.fillStyle = '#2b1a10';
  ctx.beginPath();
  ctx.arc(px + state.player.dirX * cell * 0.05, py - cell * 0.08 + bob, cell * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.arc(px - cell * 0.055, py - cell * 0.10 + bob, cell * 0.032, 0, Math.PI * 2);
  ctx.arc(px + cell * 0.055, py - cell * 0.10 + bob, cell * 0.032, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, toward facing
  const lx = px + state.player.dirX * cell * 0.42;
  const ly = py + state.player.dirY * cell * 0.30 + cell * 0.16 + bob;
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.28, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#8a6d2f'; ctx.lineWidth = 2;
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.28, 4);
  ctx.stroke();
  ctx.restore();
}

function drawGuardian(ctx, g, px, py, cell, now) {
  ctx.save();
  ctx.fillStyle = g.chase ? '#7d2a35' : '#46525e';
  roundRect(ctx, px - cell * 0.32, py - cell * 0.38, cell * 0.64, cell * 0.76, cell * 0.18);
  ctx.fill();
  ctx.fillStyle = g.chase ? '#a83a48' : '#5d6d7c';
  roundRect(ctx, px - cell * 0.32, py - cell * 0.38, cell * 0.64, cell * 0.24, cell * 0.14);
  ctx.fill();
  ctx.fillStyle = g.chase ? '#ffd166' : '#9be7ff';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(px - cell * 0.13, py - cell * 0.05, cell * 0.06, 0, Math.PI * 2);
  ctx.arc(px + cell * 0.13, py - cell * 0.05, cell * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8eef2';
  ctx.font = `700 ${Math.max(9, cell * 0.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(g.chase ? '!' : '◆', px, py + cell * 0.30);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, screen, best, nowSeconds) {
    const now = nowSeconds;
    const theme = state.level.theme;
    const v = state.vault;
    const { cell, offsetX, offsetY } = cameraFor(state);
    const toPx = (x) => offsetX + x * cell;
    const toPy = (y) => offsetY + y * cell;

    ctx.fillStyle = theme.deep;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.playWidth, VIEW.height);
    ctx.clip();

    // Corridors first, then walls over them: walls must read instantly.
    for (let y = 0; y < v.grid.length; y += 1) {
      for (let x = 0; x < v.grid[0].length; x += 1) {
        const px = toPx(x); const py = toPy(y);
        if (px < -cell || py < -cell || px > VIEW.playWidth || py > VIEW.height) continue;
        if (v.grid[y][x] === FLOOR) {
          ctx.fillStyle = (x + y) % 2 === 0 ? theme.floor : theme.floorAlt;
          ctx.fillRect(px, py, cell + 1, cell + 1);
        }
      }
    }
    // Breadcrumb trail: where you have walked, fading behind you.
    state.trail.forEach((c, i) => {
      ctx.fillStyle = `rgba(255,233,168,${0.05 + (i / Math.max(1, state.trail.length)) * 0.16})`;
      ctx.beginPath();
      ctx.arc(toPx(c.x + 0.5), toPy(c.y + 0.5), cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    });
    // Click-to-walk destination marker
    if (state.path.length > 0) {
      const end = state.path[state.path.length - 1];
      ctx.strokeStyle = theme.trim; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(toPx(end.x), toPy(end.y), cell * 0.30 + Math.sin(now * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawExit(ctx, state, toPx(v.exit.x), toPy(v.exit.y), cell, now);
    for (const c of v.traps) drawPickup(ctx, 'trap', toPx(c.x), toPy(c.y), cell, now);
    for (const c of v.gems) drawPickup(ctx, 'gem', toPx(c.x), toPy(c.y), cell, now);
    for (const c of v.oils) drawPickup(ctx, 'oil', toPx(c.x), toPy(c.y), cell, now);
    for (const c of v.chalks) drawPickup(ctx, 'chalk', toPx(c.x), toPy(c.y), cell, now);
    for (const c of v.bombs) drawPickup(ctx, 'bomb', toPx(c.x), toPy(c.y), cell, now);
    for (const c of v.hearts) drawPickup(ctx, 'heart', toPx(c.x), toPy(c.y), cell, now);
    for (const c of v.keys) drawPickup(ctx, 'key', toPx(c.x), toPy(c.y), cell, now);

    for (let y = 0; y < v.grid.length; y += 1) {
      for (let x = 0; x < v.grid[0].length; x += 1) {
        const kind = v.grid[y][x];
        if (kind === FLOOR) continue;
        const px = toPx(x); const py = toPy(y);
        if (px < -cell || py < -cell || px > VIEW.playWidth || py > VIEW.height) continue;
        ctx.fillStyle = kind === CRACKED ? '#6e5136' : theme.wall;
        roundRect(ctx, px + 1.5, py + 1.5, cell - 3, cell - 3, Math.min(9, cell * 0.18));
        ctx.fill();
        ctx.fillStyle = kind === CRACKED ? '#93704a' : theme.wallTop;
        roundRect(ctx, px + 1.5, py + 1.5, cell - 3, cell * 0.34, Math.min(9, cell * 0.18));
        ctx.fill();
        if (kind === CRACKED) {
          ctx.strokeStyle = '#2b1a10'; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(px + cell * 0.25, py + cell * 0.15);
          ctx.lineTo(px + cell * 0.48, py + cell * 0.45);
          ctx.lineTo(px + cell * 0.38, py + cell * 0.68);
          ctx.lineTo(px + cell * 0.62, py + cell * 0.88);
          ctx.moveTo(px + cell * 0.48, py + cell * 0.45);
          ctx.lineTo(px + cell * 0.76, py + cell * 0.36);
          ctx.stroke();
          ctx.fillStyle = '#ffd166';
          ctx.font = `900 ${Math.max(9, cell * 0.22)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('💣', px + cell / 2, py + cell * 0.30);
        }
      }
    }

    for (const g of state.guardians) drawGuardian(ctx, g, toPx(g.x), toPy(g.y), cell, now);
    drawKeeper(ctx, state, toPx(state.player.x), toPy(state.player.y), cell, now);

    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.7);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(toPx(p.x), toPy(p.y), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Lantern darkness: explored corridors stay faintly known, the rest
    // is dark — but never so dark the maze shape disappears entirely.
    const lightPx = (state._lightRadius ?? 4) * cell;
    const gradient = ctx.createRadialGradient(
      toPx(state.player.x), toPy(state.player.y), lightPx * 0.35,
      toPx(state.player.x), toPy(state.player.y), lightPx * 1.55,
    );
    gradient.addColorStop(0, 'rgba(2,6,12,0)');
    gradient.addColorStop(0.65, 'rgba(2,6,12,0.22)');
    gradient.addColorStop(1, 'rgba(2,6,12,0.58)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
    // Warm pool at the keeper's feet
    const warm = ctx.createRadialGradient(
      toPx(state.player.x), toPy(state.player.y), 4,
      toPx(state.player.x), toPy(state.player.y), lightPx * 0.85,
    );
    warm.addColorStop(0, 'rgba(255,209,102,0.20)');
    warm.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);

    if (state.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${state.hurtFlash * 0.5})`;
      ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
    }
    ctx.restore();

    drawHud(ctx, state, best);
    if (screen !== SCREEN_PLAY) drawOverlay(ctx, state, screen, best);
  }

  function drawOverlay(ctx2, state, screen, best) {
    ctx2.fillStyle = 'rgba(4,10,16,0.62)';
    ctx2.fillRect(0, 0, VIEW.playWidth, VIEW.height);
    const cx = VIEW.playWidth / 2;
    ctx2.textAlign = 'center';
    ctx2.fillStyle = '#ffd166';
    ctx2.font = '900 54px Georgia, serif';
    const titles = {
      [SCREEN_TITLE]: 'LANTERN VAULT',
      [SCREEN_PAUSED]: 'PAUSED',
      [SCREEN_LEVEL_CLEAR]: 'VAULT CLEARED! ★',
      [SCREEN_OVER]: 'THE LANTERN GOES OUT',
      [SCREEN_VICTORY]: '👑 THE SUNKEN CROWN IS YOURS!',
    };
    ctx2.fillText(titles[screen] ?? '', cx, 250);
    ctx2.fillStyle = '#eaf6ff';
    ctx2.font = '600 21px system-ui, sans-serif';
    const lines = {
      [SCREEN_TITLE]: [
        'Six sunken vaults. One lantern. Every maze is new.',
        'Find the brass keys 🗝️  →  unlock the golden EXIT  →  escape.',
        'Your map fills as you explore. Wrong turns cost hearts —',
        'but junctions, chalk and hearts let you recover.',
        '',
        'WASD / arrows or CLICK a corridor to walk',
        '1 Flare   2 Chalk   3 Bomb cracked walls   P pause   M mute',
        '',
        'Press ENTER or click to descend',
      ],
      [SCREEN_PAUSED]: ['Press P or ENTER to keep exploring.', 'R restarts the whole descent.'],
      [SCREEN_LEVEL_CLEAR]: [
        `${state.level.name} escaped in ${formatTime(state.levelTime)}.`,
        `Score ${state.score.toLocaleString('en-US')}   ·   Steps ${state.steps}   ·   Map ${state._mapPercent ?? 0}%`,
        '',
        'Press ENTER for the next, harder vault.',
      ],
      [SCREEN_OVER]: [
        `You reached Vault ${state.levelIndex + 1}: ${state.level.name}.`,
        `Score ${state.score.toLocaleString('en-US')}   ·   Best ${Math.max(best, state.score).toLocaleString('en-US')}`,
        '',
        'Press ENTER to try a fresh descent.',
      ],
      [SCREEN_VICTORY]: [
        `All six vaults escaped in ${formatTime(state.time)} and ${state.steps} steps.`,
        `Final score ${state.score.toLocaleString('en-US')}   ·   Best ${Math.max(best, state.score).toLocaleString('en-US')}`,
        '',
        'Press ENTER to descend again — new mazes await.',
      ],
    };
    (lines[screen] ?? []).forEach((line, i) => {
      ctx2.fillText(line, cx, 308 + i * 32);
    });
  }

  return { draw };
}

export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export { cellKey, WALL };

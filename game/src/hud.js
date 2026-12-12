// The side panel: everything a player (and a screenshot) needs to read
// the run at a glance — vault, timer, steps, score, hearts, keys, oil,
// the map that fills as you explore, and the three route-changing tools.

import { TOOL_INFO, VIEW } from './config.js';
import { CRACKED, FLOOR, cellKey } from './maze-gen.js';

const PANEL_X = VIEW.playWidth;
const PANEL_W = VIEW.width - VIEW.playWidth;

function formatTime(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineHeight;
}

/** The filling map: explored corridors light up, the EXIT star always
 *  shows (the way out is marked), keys appear once their room is seen. */
export function drawMinimap(ctx, state, x, y, w, h) {
  const v = state.vault;
  const cols = v.grid[0].length;
  const rows = v.grid.length;
  const cell = Math.min(w / cols, h / rows);
  const ox = x + (w - cols * cell) / 2;
  const oy = y + (h - rows * cell) / 2;
  ctx.fillStyle = '#08131c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2b4a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  for (let cy = 0; cy < rows; cy += 1) {
    for (let cx = 0; cx < cols; cx += 1) {
      if (!state.explored.has(cellKey(cx, cy))) continue;
      const kind = v.grid[cy][cx];
      ctx.fillStyle = kind === FLOOR ? '#3f8ea6' : kind === CRACKED ? '#93704a' : '#16303e';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const dot = (cx, cy, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const k of v.keys) {
    if (state.explored.has(cellKey(k.x, k.y))) dot(k.x, k.y, '#ffd166', Math.max(3, cell * 0.42));
  }
  // EXIT star: always marked, so the goal is never a guess.
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 ${Math.max(13, cell * 1.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 8;
  ctx.fillText('★', ox + (v.exit.x + 0.5) * cell, oy + (v.exit.y + 0.5) * cell);
  ctx.shadowBlur = 0;
  dot(Math.floor(state.player.x), Math.floor(state.player.y), '#ff8c42', Math.max(3.5, cell * 0.48));
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * cell, oy + state.player.y * cell, Math.max(3.5, cell * 0.48), 0, Math.PI * 2);
  ctx.stroke();
  ctx.textBaseline = 'alphabetic';
}

export const TOOL_BUTTONS = TOOL_INFO.map((tool, i) => ({
  id: tool.id,
  x: PANEL_X + 18 + i * 112,
  y: 548,
  w: 104,
  h: 62,
}));

export function drawHud(ctx, state, best) {
  const theme = state.level.theme;
  ctx.fillStyle = '#0a1826';
  ctx.fillRect(PANEL_X, 0, PANEL_W, VIEW.height);
  ctx.fillStyle = theme.trim;
  ctx.fillRect(PANEL_X, 0, 3, VIEW.height);
  const x = PANEL_X + 20;
  ctx.textAlign = 'left';

  ctx.fillStyle = '#ffd166';
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText('LANTERN VAULT', x, 38);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`Vault ${state.levelIndex + 1}/6 — ${state.level.name}`, x, 66);
  ctx.fillStyle = '#9fc6d8';
  ctx.font = '600 14.5px system-ui, sans-serif';
  wrapText(ctx, state.level.twist, x, 88, PANEL_W - 40, 19);

  // Timed and counted: the run's two numbers, big and unmissable.
  ctx.fillStyle = '#10283c';
  ctx.fillRect(x, 128, PANEL_W - 40, 62);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`⏱ ${formatTime(state.time)}`, x + 14, 168);
  ctx.fillText(`👣 ${state.steps}`, x + 178, 168);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('TIME', x + 16, 184);
  ctx.fillText('STEPS', x + 180, 184);

  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  const hearts = '❤️'.repeat(Math.max(0, state.hearts)) + '🖤'.repeat(Math.max(0, 3 - state.hearts));
  ctx.fillText(hearts, x, 222);
  ctx.fillText(`🗝️ ${state.keysHeld}/${state.keysNeeded}`, x + 150, 222);
  ctx.fillText(`◆ ${state.score.toLocaleString('en-US')}`, x + 232, 222);

  // Lantern oil bar: darkness is a resource you manage, not a surprise.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('LANTERN OIL', x, 248);
  ctx.fillStyle = '#16303e';
  ctx.fillRect(x, 256, PANEL_W - 40, 14);
  ctx.fillStyle = state.oil > 25 ? '#ffd166' : '#ff8c42';
  ctx.fillRect(x, 256, (PANEL_W - 40) * (state.oil / 100), 14);

  ctx.fillStyle = '#9fc6d8';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`MAP — FILLS AS YOU EXPLORE · ${state._mapPercent ?? 0}%`, x, 296);
  drawMinimap(ctx, state, x, 306, PANEL_W - 40, 196);

  // Objective line: the next thing to do, always stated.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#10283c';
  ctx.fillRect(x, 512, PANEL_W - 40, 28);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 15px system-ui, sans-serif';
  const objective = state.keysHeld >= state.keysNeeded
    ? '★ EXIT UNLOCKED — golden door ahead!'
    : `Find ${state.keysNeeded - state.keysHeld} brass key${state.keysNeeded - state.keysHeld === 1 ? '' : 's'} 🗝️ then EXIT ★`;
  ctx.fillText(objective, x + 10, 531);

  // Tool buttons: clickable, counted, with their hotkeys printed.
  TOOL_INFO.forEach((tool, i) => {
    const b = TOOL_BUTTONS[i];
    const count = state.tools[tool.id];
    ctx.fillStyle = count > 0 ? '#173a52' : '#10202f';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = count > 0 ? theme.trim : '#2b4a5a';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = count > 0 ? '#eaf6ff' : '#5d7d8f';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(`${tool.key} ${tool.label} ×${count}`, b.x + 10, b.y + 26);
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6d8';
    wrapText(ctx, tool.hint, b.x + 10, b.y + 44, b.w - 16, 14);
  });

  ctx.fillStyle = '#9fc6d8';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText('WASD/arrows or click · P pause · R restart · M mute', x, 640);
  if (best > 0) ctx.fillText(`Best score ${best.toLocaleString('en-US')}`, x, 662);

  // Message toast over the playfield bottom: feedback where eyes are.
  if (state.message && state.messageTime > 0) {
    ctx.font = '800 19px system-ui, sans-serif';
    const w = Math.min(VIEW.playWidth - 48, ctx.measureText(state.message).width + 36);
    ctx.fillStyle = 'rgba(6,18,28,0.88)';
    ctx.fillRect((VIEW.playWidth - w) / 2, VIEW.height - 58, w, 42);
    ctx.strokeStyle = theme.trim;
    ctx.lineWidth = 2;
    ctx.strokeRect((VIEW.playWidth - w) / 2, VIEW.height - 58, w, 42);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW.playWidth / 2, VIEW.height - 30);
    ctx.textAlign = 'left';
  }
}

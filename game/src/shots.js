// Screenshot scenes behind ?shot=cover|deep|tools|clear. Each scene
// plays the real rules forward with an autopilot (pathfind to the key,
// then toward the exit; bomb a real cracked wall), so every frame is
// what a real run looks like and the same seed gives the same frame.

import { STEP } from './config.js';
import { CRACKED } from './maze-gen.js';
import {
  SCREEN_LEVEL_CLEAR, SCREEN_PLAY,
} from './render.js';

const IDLE = { dx: 0, dy: 0 };

/** Walk (click-to-move rules) to a cell, replanning if a trap or a
 *  sentinel sends the keeper back to a junction on the way. */
function walkToCell(world, cx, cy, maxSeconds = 90) {
  let guard = 0;
  while (guard < maxSeconds / STEP) {
    const px = Math.floor(world.state.player.x);
    const py = Math.floor(world.state.player.y);
    if (px === cx && py === cy) return true;
    if (world.state.path.length === 0 && !world.walkTo(cx, cy)) return false;
    world.step(STEP, IDLE);
    guard += 1;
    if (world.state.finished) return true;
  }
  return false;
}

/** Walk part of the way along the true route to a cell, then stop:
 *  a mid-run frame with the goal still ahead and the map half-filled. */
function walkPartway(world, cx, cy, fraction) {
  const startSteps = world.state.steps;
  const probe = world.walkTo(cx, cy);
  if (!probe) return;
  const totalCells = world.state.path.length;
  const targetSteps = startSteps + Math.max(4, Math.floor(totalCells * fraction));
  let guard = 0;
  while (world.state.steps < targetSteps && guard < 90 / STEP) {
    if (world.state.path.length === 0) break;
    world.step(STEP, IDLE);
    guard += 1;
  }
  world.state.path = [];
}

function stageCover(world) {
  world.loadLevel(0, false);
  const key = world.state.vault.keys[0];
  walkToCell(world, key.x, key.y);
  // Head for the now-unlocked exit and stop mid-maze: key taken, gems
  // on the way, map well filled, golden door glowing ahead.
  walkPartway(world, world.state.vault.exit.x, world.state.vault.exit.y, 0.45);
  world.state.message = 'Key in hand! The golden EXIT is unlocked — follow the star ★';
  world.state.messageTime = 99;
  return SCREEN_PLAY;
}

function stageDeep(world) {
  world.loadLevel(2, false);
  world.state.tools = { flare: 2, chalk: 2, bomb: 1 };
  world.state.hearts = 4;
  const key = world.state.vault.keys[0];
  walkPartway(world, key.x, key.y, 0.62);
  // Campaign totals from the two vaults already cleared before this one.
  world.state.score += 1450;
  world.state.steps += 87;
  world.state.time += 96;
  world.state.message = 'A sentinel patrols these halls — break line of sight!';
  world.state.messageTime = 99;
  return SCREEN_PLAY;
}

function stageTools(world) {
  world.loadLevel(3, false);
  world.state.tools = { flare: 2, chalk: 3, bomb: 2 };
  world.state.hearts = 5;
  // Find a cracked wall with a reachable floor beside it, walk there,
  // flare for light, chalk the map, then bomb the shortcut open.
  const { grid } = world.state.vault;
  const candidates = [];
  for (let y = 1; y < grid.length - 1; y += 1) {
    for (let x = 1; x < grid[0].length - 1; x += 1) {
      if (grid[y][x] !== CRACKED) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (grid[y + dy][x + dx] === 0) candidates.push({ x: x + dx, y: y + dy });
      }
    }
  }
  candidates.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const spot = candidates[Math.floor(candidates.length / 3)] ?? candidates[0];
  if (spot) walkToCell(world, spot.x, spot.y);
  world.useTool('flare');
  world.useTool('chalk');
  world.useTool('bomb');
  // A few steps only, so the blast particles are still in the frame.
  for (let i = 0; i < 10; i += 1) world.step(STEP, IDLE);
  world.state.score += 2600;
  world.state.steps += 164;
  world.state.time += 187;
  world.state.message = 'BOOM. The cracked wall opens a shortcut.';
  world.state.messageTime = 99;
  return SCREEN_PLAY;
}

function stageClear(world) {
  world.loadLevel(1, false);
  world.state.score = 900;
  const key = world.state.vault.keys[0];
  walkToCell(world, key.x, key.y);
  walkToCell(world, world.state.vault.exit.x, world.state.vault.exit.y);
  world.state.message = '';
  world.state.messageTime = 0;
  return SCREEN_LEVEL_CLEAR;
}

export function stageShot(name, world) {
  if (name === 'deep') return stageDeep(world);
  if (name === 'tools') return stageTools(world);
  if (name === 'clear') return stageClear(world);
  return stageCover(world);
}

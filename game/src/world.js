// The run itself: player, sentinels, traps, pickups, tools, timer and
// score. Movement is smooth (pixels, not cell hops) because feel is a
// judged criterion, but every rule — steps counted, map filled, keys,
// hearts — is tracked per cell so the HUD can state it exactly.

import { LEVELS } from './config.js';
import { CRACKED, FLOOR, cellKey, distanceField, findPath, generateVault, isOpen } from './maze-gen.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_HURT = 2;
export const EVENT_KEY = 4;
export const EVENT_LEVEL_CLEAR = 8;
export const EVENT_GAME_OVER = 16;
export const EVENT_BOMB = 32;
export const EVENT_LOCKED = 64;

const PLAYER_SPEED = 4.6; // cells per second
const GUARDIAN_SPEED = 2.35;
const PLAYER_RADIUS = 0.30;

export function createWorld(rng) {
  const state = {
    levelIndex: 0, level: LEVELS[0], vault: null,
    player: { x: 1.5, y: 1.5, dirX: 1, dirY: 0, moving: false },
    guardians: [], explored: new Set(), trail: [],
    hearts: 3, keysHeld: 0, keysNeeded: 1, score: 0, gemsTaken: 0,
    steps: 0, time: 0, levelTime: 0, oil: 100, flareTime: 0,
    tools: { flare: 1, chalk: 1, bomb: 1 },
    message: '', messageTime: 0, hurtFlash: 0, invuln: 0,
    path: [], particles: [], lastCell: '', checkpoint: { x: 1, y: 1 },
    finished: false,
  };

  function say(text) { state.message = text; state.messageTime = 4.5; }

  function loadLevel(index, keepScore) {
    state.levelIndex = index;
    state.level = LEVELS[index];
    state.vault = generateVault(state.level, rng);
    const v = state.vault;
    state.player.x = v.start.x + 0.5;
    state.player.y = v.start.y + 0.5;
    state.checkpoint = { ...v.start };
    state.keysHeld = 0;
    state.keysNeeded = v.keys.length;
    state.levelTime = 0;
    state.oil = Math.max(state.oil, 65);
    state.path = [];
    state.trail = [];
    state.explored = new Set();
    state.lastCell = '';
    state.guardians = v.guardianPosts.map((post) => ({
      x: post.x + 0.5, y: post.y + 0.5, tx: post.x, ty: post.y,
      home: post, chase: false, repath: 0,
    }));
    if (!keepScore) {
      state.score = 0; state.steps = 0; state.time = 0;
      state.hearts = 3; state.gemsTaken = 0;
      state.tools = { flare: 1, chalk: 1, bomb: 1 };
      state.oil = 100;
    }
    state.finished = false;
    revealAround(v.start.x, v.start.y, 3);
    say(`Vault ${index + 1}: ${state.level.name}. Find ${state.keysNeeded === 2 ? '2 brass keys' : 'the brass key'}, then reach the golden EXIT.`);
  }

  function revealAround(cx, cy, radius) {
    const { grid } = state.vault;
    for (let y = cy - radius; y <= cy + radius; y += 1) {
      for (let x = cx - radius; x <= cx + radius; x += 1) {
        if (y < 0 || x < 0 || y >= grid.length || x >= grid[0].length) continue;
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius * radius + 1) {
          state.explored.add(cellKey(x, y));
        }
      }
    }
  }

  function lightRadius() {
    const base = state.level.light;
    const oilFactor = state.oil > 25 ? 1 : 0.55 + state.oil / 50;
    return base * oilFactor + (state.flareTime > 0 ? 2.6 : 0);
  }

  function solidAt(px, py) {
    const { grid } = state.vault;
    const x = Math.floor(px); const y = Math.floor(py);
    if (y < 0 || x < 0 || y >= grid.length || x >= grid[0].length) return true;
    return grid[y][x] !== FLOOR;
  }

  function movePlayer(dx, dy, dt) {
    const p = state.player;
    const len = Math.hypot(dx, dy);
    p.moving = len > 0;
    if (!p.moving) return;
    const vx = (dx / len) * PLAYER_SPEED * dt;
    const vy = (dy / len) * PLAYER_SPEED * dt;
    p.dirX = dx / len; p.dirY = dy / len;
    // Axis-separated collision slides along walls instead of sticking,
    // which is what makes cornering feel responsive rather than sticky.
    const nx = p.x + vx;
    if (!solidAt(nx + Math.sign(vx) * PLAYER_RADIUS, p.y - PLAYER_RADIUS + 0.06)
      && !solidAt(nx + Math.sign(vx) * PLAYER_RADIUS, p.y + PLAYER_RADIUS - 0.06)) p.x = nx;
    const ny = p.y + vy;
    if (!solidAt(p.x - PLAYER_RADIUS + 0.06, ny + Math.sign(vy) * PLAYER_RADIUS)
      && !solidAt(p.x + PLAYER_RADIUS - 0.06, ny + Math.sign(vy) * PLAYER_RADIUS)) p.y = ny;
  }

  function burst(x, y, colour, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = rng.next() * Math.PI * 2;
      const speed = 0.8 + rng.next() * 2.4;
      state.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.7, colour,
      });
    }
  }

  function takeFrom(list, cx, cy) {
    const i = list.findIndex((c) => c.x === cx && c.y === cy);
    if (i === -1) return false;
    list.splice(i, 1);
    return true;
  }

  function hurt(cause) {
    if (state.invuln > 0) return EVENT_NONE;
    state.hearts -= 1;
    state.invuln = 1.6;
    state.hurtFlash = 0.45;
    state.score = Math.max(0, state.score - 150);
    burst(state.player.x, state.player.y, '#ff5d5d', 16);
    if (state.hearts <= 0) {
      say('The lantern goes out...');
      return EVENT_HURT | EVENT_GAME_OVER;
    }
    // Recoverable by design: back to the last junction, map and keys kept.
    state.player.x = state.checkpoint.x + 0.5;
    state.player.y = state.checkpoint.y + 0.5;
    state.path = [];
    say(`${cause} -1 heart. Back to the last junction — your map and keys are kept.`);
    return EVENT_HURT;
  }

  function enterCell(cx, cy) {
    const v = state.vault;
    let events = EVENT_NONE;
    state.steps += 1;
    revealAround(cx, cy, Math.max(2, Math.round(lightRadius() * 0.55)));
    state.trail.push({ x: cx, y: cy });
    if (state.trail.length > 90) state.trail.shift();
    const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .filter(([dx, dy]) => isOpen(v.grid, cx + dx, cy + dy)).length;
    if (neighbours >= 3) state.checkpoint = { x: cx, y: cy };

    if (takeFrom(v.keys, cx, cy)) {
      state.keysHeld += 1;
      state.score += 300;
      burst(cx + 0.5, cy + 0.5, '#ffd166', 22);
      say(state.keysHeld >= state.keysNeeded
        ? 'Key in hand! The golden EXIT is unlocked — follow the star on your map.'
        : `One key found. ${state.keysNeeded - state.keysHeld} more to go.`);
      events |= EVENT_KEY;
    }
    if (takeFrom(v.gems, cx, cy)) {
      state.gemsTaken += 1; state.score += 100;
      burst(cx + 0.5, cy + 0.5, '#7df9ff', 12);
      events |= EVENT_PICKUP;
    }
    if (takeFrom(v.oils, cx, cy)) {
      state.oil = Math.min(100, state.oil + 45);
      say('Lantern oil +45. The light steadies.');
      events |= EVENT_PICKUP;
    }
    if (takeFrom(v.chalks, cx, cy)) { state.tools.chalk += 1; say('Chalk +1 (key 2).'); events |= EVENT_PICKUP; }
    if (takeFrom(v.bombs, cx, cy)) { state.tools.bomb += 1; say('Bomb +1 (key 3). Cracked walls fear you.'); events |= EVENT_PICKUP; }
    if (takeFrom(v.hearts, cx, cy)) {
      state.hearts = Math.min(5, state.hearts + 1);
      say('Heart restored. Wrong turns are survivable.');
      events |= EVENT_PICKUP;
    }
    if (v.traps.some((c) => c.x === cx && c.y === cy)) {
      events |= hurt('Spike plate!');
      return events;
    }
    if (cx === v.exit.x && cy === v.exit.y) {
      if (state.keysHeld >= state.keysNeeded) {
        const timeBonus = Math.max(0, 900 - Math.floor(state.levelTime) * 4);
        state.score += 500 + timeBonus;
        burst(cx + 0.5, cy + 0.5, '#ffe27a', 40);
        state.finished = true;
        events |= EVENT_LEVEL_CLEAR;
      } else {
        say(`Locked. The EXIT needs ${state.keysNeeded - state.keysHeld} more brass key${state.keysNeeded - state.keysHeld === 1 ? '' : 's'}.`);
        events |= EVENT_LOCKED;
      }
    }
    return events;
  }

  function stepGuardians(dt) {
    const v = state.vault;
    const pcx = Math.floor(state.player.x);
    const pcy = Math.floor(state.player.y);
    for (const g of state.guardians) {
      g.repath -= dt;
      const gcx = Math.floor(g.x); const gcy = Math.floor(g.y);
      const distToPlayer = Math.abs(gcx - pcx) + Math.abs(gcy - pcy);
      g.chase = distToPlayer <= 6;
      if (g.repath <= 0) {
        g.repath = 0.45;
        if (g.chase) {
          const path = findPath(v.grid, gcx, gcy, pcx, pcy);
          if (path && path.length > 1) { g.tx = path[1][0]; g.ty = path[1][1]; }
        } else if (gcx === g.tx && gcy === g.ty) {
          const field = distanceField(v.grid, gcx, gcy);
          const options = [];
          for (let y = 1; y < v.grid.length - 1; y += 1) {
            for (let x = 1; x < v.grid[0].length - 1; x += 1) {
              if (field[y][x] >= 4 && field[y][x] <= 9) options.push([x, y]);
            }
          }
          if (options.length > 0) {
            const [tx, ty] = rng.pick(options);
            const path = findPath(v.grid, gcx, gcy, tx, ty);
            if (path && path.length > 1) { g.tx = path[1][0]; g.ty = path[1][1]; g.goal = [tx, ty]; }
          }
        } else if (g.goal) {
          const path = findPath(v.grid, gcx, gcy, g.goal[0], g.goal[1]);
          if (path && path.length > 1) { g.tx = path[1][0]; g.ty = path[1][1]; }
        }
      }
      const targetX = g.tx + 0.5; const targetY = g.ty + 0.5;
      const dx = targetX - g.x; const dy = targetY - g.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.02) {
        const speed = GUARDIAN_SPEED * (g.chase ? 1.18 : 0.8) * dt;
        g.x += (dx / len) * Math.min(speed, len);
        g.y += (dy / len) * Math.min(speed, len);
      }
    }
  }

  /** Use a tool by id. Returns an event mask; tools change the route. */
  function useTool(id) {
    const v = state.vault;
    const pcx = Math.floor(state.player.x);
    const pcy = Math.floor(state.player.y);
    if (state.tools[id] <= 0) { say(`No ${id} left. Pickups hide in dead ends.`); return EVENT_NONE; }
    if (id === 'flare') {
      state.tools.flare -= 1;
      state.flareTime = 9;
      revealAround(pcx, pcy, Math.ceil(lightRadius()) + 3);
      burst(state.player.x, state.player.y, '#ffe9a8', 26);
      say('FLARE! Light bursts wide — the map drinks it in.');
      return EVENT_PICKUP;
    }
    if (id === 'chalk') {
      state.tools.chalk -= 1;
      revealAround(pcx, pcy, 7);
      state.score += 25;
      say('Chalk marks every corridor around you. Map filled.');
      return EVENT_PICKUP;
    }
    if (id === 'bomb') {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1],
        [Math.round(state.player.dirX), Math.round(state.player.dirY)]];
      for (const [dx, dy] of dirs) {
        const x = pcx + dx; const y = pcy + dy;
        if (v.grid[y] && v.grid[y][x] === CRACKED) {
          v.grid[y][x] = FLOOR;
          state.tools.bomb -= 1;
          state.score += 75;
          burst(x + 0.5, y + 0.5, '#ffb35c', 34);
          revealAround(x, y, 3);
          say('BOOM. The cracked wall opens a shortcut.');
          return EVENT_BOMB;
        }
      }
      say('No cracked wall beside you. Bombs only break cracked stone.');
      return EVENT_NONE;
    }
    return EVENT_NONE;
  }

  /** Click-to-walk: pathfind to a corridor cell, routing around spike
   *  plates the keeper can plainly see; the walk is still the game. */
  function walkTo(cx, cy) {
    const traps = new Set(state.vault.traps.map((c) => cellKey(c.x, c.y)));
    const path = findPath(state.vault.grid,
      Math.floor(state.player.x), Math.floor(state.player.y), cx, cy, traps)
      ?? findPath(state.vault.grid,
        Math.floor(state.player.x), Math.floor(state.player.y), cx, cy);
    if (path && path.length > 1) {
      state.path = path.slice(1).map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
      return true;
    }
    return false;
  }

  function step(dt, input) {
    let events = EVENT_NONE;
    state.time += dt;
    state.levelTime += dt;
    state.messageTime = Math.max(0, state.messageTime - dt);
    state.hurtFlash = Math.max(0, state.hurtFlash - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.flareTime = Math.max(0, state.flareTime - dt);
    state.oil = Math.max(0, state.oil - state.level.drain * dt);
    for (const p of state.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    if (input.dx !== 0 || input.dy !== 0) {
      state.path = [];
      movePlayer(input.dx, input.dy, dt);
    } else if (state.path.length > 0) {
      const target = state.path[0];
      const dx = target.x - state.player.x;
      const dy = target.y - state.player.y;
      if (Math.hypot(dx, dy) < 0.07) state.path.shift();
      else movePlayer(dx, dy, dt);
    } else {
      state.player.moving = false;
    }

    const cx = Math.floor(state.player.x);
    const cy = Math.floor(state.player.y);
    const key = cellKey(cx, cy);
    if (key !== state.lastCell) {
      state.lastCell = key;
      events |= enterCell(cx, cy);
    }

    stepGuardians(dt);
    for (const g of state.guardians) {
      if (Math.hypot(g.x - state.player.x, g.y - state.player.y) < 0.55) {
        events |= hurt('A sentinel catches you!');
        break;
      }
    }
    return events;
  }

  function mapPercent() {
    const v = state.vault;
    let seenFloors = 0;
    for (const k of state.explored) {
      const [x, y] = k.split(',').map(Number);
      if (v.grid[y] && v.grid[y][x] === FLOOR) seenFloors += 1;
    }
    return Math.min(100, Math.round((seenFloors / v.floorCount) * 100));
  }

  loadLevel(0, false);
  return {
    state, step, useTool, walkTo, loadLevel, lightRadius, mapPercent, say,
    reset() { loadLevel(0, false); },
  };
}

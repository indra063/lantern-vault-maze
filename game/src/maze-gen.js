// Procedural vault generation and pathfinding. A recursive-backtracker
// carves a perfect maze, then a few extra walls are knocked through
// ("loops") so a chased player always has an escape route that is not
// pure backtracking. Placement is distance-aware: the key sits in a
// far dead end, the exit opposite the start, rewards off the true path.

export const WALL = 1;
export const FLOOR = 0;
export const CRACKED = 2;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function cellKey(x, y) { return `${x},${y}`; }
export function inBounds(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;
}
export function isOpen(grid, x, y) {
  return inBounds(grid, x, y) && grid[y][x] === FLOOR;
}

/** Breadth-first distances from (sx, sy); -1 where unreachable. */
export function distanceField(grid, sx, sy) {
  const dist = grid.map((row) => row.map(() => -1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx; const ny = y + dy;
      if (isOpen(grid, nx, ny) && dist[ny][nx] === -1) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

/** Shortest open path from start to goal as a list of cells, or null.
 *  `blocked` (a Set of "x,y") is routed around when a way exists. */
export function findPath(grid, sx, sy, gx, gy, blocked = null) {
  if (!isOpen(grid, gx, gy)) return null;
  const prev = new Map([[cellKey(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx; const ny = y + dy;
      const k = cellKey(nx, ny);
      if (isOpen(grid, nx, ny) && !prev.has(k)
        && !(blocked && blocked.has(k) && !(nx === gx && ny === gy))) {
        prev.set(k, [x, y]);
        queue.push([nx, ny]);
      }
    }
  }
  if (!prev.has(cellKey(gx, gy))) return null;
  const path = [];
  let cur = [gx, gy];
  while (cur) { path.push(cur); cur = prev.get(cellKey(cur[0], cur[1])); }
  return path.reverse();
}

function carveMaze(cols, rows, rng) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [x + dx * 2, y + dy * 2, x + dx, y + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL);
    if (options.length === 0) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = rng.pick(options);
    grid[wy][wx] = FLOOR;
    grid[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }
  return grid;
}

function openNeighbours(grid, x, y) {
  return DIRS.filter(([dx, dy]) => isOpen(grid, x + dx, y + dy)).length;
}

/**
 * Build one vault: grid plus placed start, exit, keys, gems, traps,
 * cracked walls, pickups and guardian posts. Everything a screenshot
 * needs to prove the game is complete is placed here, visibly.
 */
export function generateVault(level, rng) {
  const grid = carveMaze(level.cols, level.rows, rng);
  const start = { x: 1, y: 1 };

  // Knock through a few walls so loops exist: pure dead-end mazes punish
  // exploration, loops reward it with escape routes.
  let loopsLeft = level.loops;
  for (let tries = 0; tries < 300 && loopsLeft > 0; tries += 1) {
    const x = 1 + rng.int(level.cols - 2);
    const y = 1 + rng.int(level.rows - 2);
    if (grid[y][x] !== WALL) continue;
    const horizontal = isOpen(grid, x - 1, y) && isOpen(grid, x + 1, y);
    const vertical = isOpen(grid, x, y - 1) && isOpen(grid, x, y + 1);
    if (horizontal !== vertical) { grid[y][x] = FLOOR; loopsLeft -= 1; }
  }

  const dist = distanceField(grid, start.x, start.y);
  const floors = [];
  for (let y = 1; y < level.rows - 1; y += 1) {
    for (let x = 1; x < level.cols - 1; x += 1) {
      if (grid[y][x] === FLOOR && dist[y][x] > 2) floors.push({ x, y, d: dist[y][x] });
    }
  }
  const deadEnds = floors.filter((c) => openNeighbours(grid, c.x, c.y) === 1);
  const far = [...floors].sort((a, b) => b.d - a.d);

  // Exit: the farthest reachable cell, so the way out is a real journey.
  const exit = { x: far[0].x, y: far[0].y };
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const claim = (cell) => { taken.add(cellKey(cell.x, cell.y)); return { x: cell.x, y: cell.y }; };
  const free = (cell) => !taken.has(cellKey(cell.x, cell.y));

  // Keys hide in far dead ends (never beside the exit), so finding one
  // means committing to a branch — the classic maze decision.
  const keySpots = rng.shuffle(deadEnds.filter((c) => free(c) && c.d > far[0].d * 0.45));
  const keys = [];
  for (let i = 0; i < level.keys && i < keySpots.length; i += 1) keys.push(claim(keySpots[i]));
  while (keys.length < level.keys) keys.push(claim(far.find((c) => free(c))));

  const scatter = (count, pool) => {
    const spots = rng.shuffle(pool.filter(free));
    const out = [];
    for (let i = 0; i < count && i < spots.length; i += 1) out.push(claim(spots[i]));
    return out;
  };
  const gems = scatter(level.gems, floors);
  // Traps never sit on the only route to a key or the exit: a spike you
  // cannot route around is not a decision, it is a tax. They guard the
  // optional branches and shortcuts instead.
  const critical = new Set();
  for (const goal of [...keys, exit]) {
    const route = findPath(grid, start.x, start.y, goal.x, goal.y) ?? [];
    for (const [x, y] of route) critical.add(cellKey(x, y));
  }
  const traps = scatter(level.traps,
    floors.filter((c) => c.d > 5 && !critical.has(cellKey(c.x, c.y))));
  const oils = scatter(3, floors);
  const chalks = scatter(2, floors);
  const bombs = scatter(level.cracked > 0 ? 3 : 1, floors);
  const hearts = scatter(2, deadEnds.length > 2 ? deadEnds : floors);
  const guardianPosts = scatter(level.guardians, far.slice(0, Math.max(6, far.length >> 2)));

  // Cracked walls: solid until bombed, each one a shortcut between two
  // corridors that are otherwise a long walk apart.
  let crackedLeft = level.cracked;
  for (let tries = 0; tries < 400 && crackedLeft > 0; tries += 1) {
    const x = 1 + rng.int(level.cols - 2);
    const y = 1 + rng.int(level.rows - 2);
    if (grid[y][x] !== WALL) continue;
    const horizontal = isOpen(grid, x - 1, y) && isOpen(grid, x + 1, y);
    const vertical = isOpen(grid, x, y - 1) && isOpen(grid, x, y + 1);
    if (horizontal !== vertical) { grid[y][x] = CRACKED; crackedLeft -= 1; }
  }

  const floorCount = grid.flat().filter((c) => c === FLOOR).length;
  return {
    grid, start, exit, keys, gems, traps, oils, chalks, bombs, hearts,
    guardianPosts, floorCount,
  };
}

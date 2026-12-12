'use strict';
/* Maze generation: a seeded recursive backtracker, then a few walls knocked
   through to make loops (a loop is a second chance when the tide cuts the
   first route). Entrance bottom-left, lock gate top-right, sluice wheels
   placed on corridor cells a fair walk from both. */
window.TIDELOCK = window.TIDELOCK || {};

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

function cellIndex(maze, x, y) { return y * maze.cols + x; }
function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

function generateMaze(level, levelIndex) {
  const rng = window.TIDELOCK.random.makeRng('tidelock-lock-' + (levelIndex + 1));
  const cols = level.cols, rows = level.rows;
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells, level, levelIndex,
    entrance: { x: 0, y: rows - 1 }, gate: { x: cols - 1, y: 0 }, sluices: [] };

  // Recursive backtracker, iterative so big locks cannot blow the stack.
  const stack = [cells[cellIndex(maze, maze.entrance.x, maze.entrance.y)]];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = current.x + d.dx, ny = current.y + d.dy;
      return inBounds(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const next = cells[cellIndex(maze, current.x + dir.dx, current.y + dir.dy)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Knock through a few interior walls: loops give the tide a rival route
  // and the player a way around a flooded corridor.
  let knocked = 0, guard = 0;
  while (knocked < level.loops && guard++ < 400) {
    const cell = rng.pick(cells);
    const dir = rng.pick(DIRS);
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    if (!inBounds(maze, nx, ny) || !cell.walls[dir.wall]) continue;
    cell.walls[dir.wall] = false;
    cells[cellIndex(maze, nx, ny)].walls[dir.opposite] = false;
    knocked++;
  }

  maze.solution = shortestPath(maze, maze.entrance, maze.gate, null);
  maze.sluices = placeSluiceWheels(maze, level.sluices, rng);
  return maze;
}

function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}

/* Breadth-first distances through open corridors. `blocked(x,y)` may veto
   cells (deep water) so click-to-course routes around the flood. */
function corridorDistances(maze, from, blocked) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[cellIndex(maze, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (dist[i] !== -1) continue;
      if (blocked && blocked(next.x, next.y)) continue;
      dist[i] = dist[cellIndex(maze, cur.x, cur.y)] + 1;
      queue.push(next);
    }
  }
  return dist;
}

function shortestPath(maze, from, to, blocked) {
  const dist = corridorDistances(maze, to, blocked);
  if (dist[cellIndex(maze, from.x, from.y)] === -1) return null;
  const path = [{ x: from.x, y: from.y }];
  let cur = from;
  while (!(cur.x === to.x && cur.y === to.y)) {
    const here = dist[cellIndex(maze, cur.x, cur.y)];
    const next = openNeighbours(maze, cur.x, cur.y)
      .find((n) => dist[cellIndex(maze, n.x, n.y)] === here - 1);
    if (!next) return null;
    path.push(next);
    cur = next;
  }
  return path;
}

/* Wheels sit where they matter: off the solution's first steps, spread
   across quarters, never on the entrance or the gate. */
function placeSluiceWheels(maze, count, rng) {
  const fromEntrance = corridorDistances(maze, maze.entrance, null);
  const fromGate = corridorDistances(maze, maze.gate, null);
  const onSolution = new Set(maze.solution.map((c) => cellIndex(maze, c.x, c.y)));
  const candidates = maze.cells.filter((cell) => {
    const i = cellIndex(maze, cell.x, cell.y);
    return fromEntrance[i] >= 5 && fromGate[i] >= 4;
  });
  // Prefer wheels near (not always on) the true route: useful, worth a detour.
  candidates.sort((a, b) => {
    const score = (c) => (onSolution.has(cellIndex(maze, c.x, c.y)) ? 0 : 1) + rng.nextFloat() * 0.6;
    return score(a) - score(b);
  });
  const wheels = [];
  for (const cell of candidates) {
    if (wheels.length >= count) break;
    if (wheels.some((w) => Math.abs(w.x - cell.x) + Math.abs(w.y - cell.y) < 6)) continue;
    wheels.push({ x: cell.x, y: cell.y, used: false, spin: 0 });
  }
  // Small locks may not spread that far; top up with whatever remains.
  for (const cell of candidates) {
    if (wheels.length >= count) break;
    if (!wheels.some((w) => w.x === cell.x && w.y === cell.y)) {
      wheels.push({ x: cell.x, y: cell.y, used: false, spin: 0 });
    }
  }
  return wheels;
}

function quarterOf(maze, x, y) {
  return (x >= maze.cols / 2 ? 1 : 0) + (y >= maze.rows / 2 ? 2 : 0);
}

window.TIDELOCK.mazeGen = {
  DIRS, cellIndex, inBounds, generateMaze, openNeighbours,
  corridorDistances, shortestPath, placeSluiceWheels, quarterOf,
};

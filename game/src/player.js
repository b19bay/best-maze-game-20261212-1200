'use strict';
/* The lock-keeper: smooth continuous movement with wall sliding, so the
   keeper answers at once and a dead end can be felt coming. Deep water
   slows the keeper and fills the boots; full boots end the run. */
window.TIDELOCK = window.TIDELOCK || {};

const KEEPER_RADIUS = 0.30;   // in cell units
const DRY_SPEED = 4.35;       // cells per second
const WET_SPEED = 2.5;
const DEEP_SPEED = 1.45;
const SOAK_RATE = 0.34;       // boots fill per second standing deep
const DRY_RATE = 0.5;         // and drain again on dry stone

function makeKeeper(maze) {
  return {
    x: maze.entrance.x + 0.5, y: maze.entrance.y + 0.5,
    cellX: maze.entrance.x, cellY: maze.entrance.y,
    facing: 1, walkPhase: 0, moving: false,
    steps: 0, soak: 0, course: [], courseTarget: null,
  };
}

/* Would a circle at (x,y) overlap any wall segment of the maze? Walls are
   the cell edges; checking the keeper's own cell and its neighbours covers
   every segment the circle can touch. */
function circleHitsWall(maze, x, y, radius) {
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let gy = cy - 1; gy <= cy + 1; gy++) {
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      if (!window.TIDELOCK.mazeGen.inBounds(maze, gx, gy)) {
        // Outside the maze is solid stone.
        if (x > gx - radius && x < gx + 1 + radius && y > gy - radius && y < gy + 1 + radius) return true;
        continue;
      }
      const cell = maze.cells[window.TIDELOCK.mazeGen.cellIndex(maze, gx, gy)];
      if (cell.walls.n && segmentDistance(x, y, gx, gy, gx + 1, gy) < radius) return true;
      if (cell.walls.s && segmentDistance(x, y, gx, gy + 1, gx + 1, gy + 1) < radius) return true;
      if (cell.walls.w && segmentDistance(x, y, gx, gy, gx, gy + 1) < radius) return true;
      if (cell.walls.e && segmentDistance(x, y, gx + 1, gy, gx + 1, gy + 1) < radius) return true;
    }
  }
  return false;
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)));
  const dx = px - (ax + abx * t), dy = py - (ay + aby * t);
  return Math.sqrt(dx * dx + dy * dy);
}

function keeperSpeed(tide, keeper) {
  const depth = window.TIDELOCK.tide.depthAt(tide, keeper.cellX, keeper.cellY);
  if (depth > 0.72) return DEEP_SPEED;
  if (depth > 0.08) return WET_SPEED;
  return DRY_SPEED;
}

/* Move by (dx,dy) direction for dt seconds, sliding along walls. Returns
   true when the keeper entered a new cell (a counted step). */
function moveKeeper(maze, tide, keeper, dx, dy, dt) {
  const length = Math.sqrt(dx * dx + dy * dy);
  keeper.moving = length > 0.01;
  if (!keeper.moving) return false;
  const speed = keeperSpeed(tide, keeper);
  const vx = (dx / length) * speed * dt;
  const vy = (dy / length) * speed * dt;
  if (Math.abs(dx) > 0.01) keeper.facing = dx > 0 ? 1 : -1;
  // Axis-separated moves give clean wall sliding around corners.
  if (!circleHitsWall(maze, keeper.x + vx, keeper.y, KEEPER_RADIUS)) keeper.x += vx;
  if (!circleHitsWall(maze, keeper.x, keeper.y + vy, KEEPER_RADIUS)) keeper.y += vy;
  keeper.walkPhase += dt * speed * 2.4;
  const cellX = Math.floor(keeper.x), cellY = Math.floor(keeper.y);
  if (cellX !== keeper.cellX || cellY !== keeper.cellY) {
    keeper.cellX = cellX; keeper.cellY = cellY;
    keeper.steps++;
    return true;
  }
  return false;
}

/* Boots: deep water fills them, dry stone drains them. Full boots = the
   tide has the keeper. Returns 'drowned' at the moment they fill. */
function soakStep(tide, keeper, dt) {
  const depth = window.TIDELOCK.tide.depthAt(tide, keeper.cellX, keeper.cellY);
  if (depth > 0.72) keeper.soak = Math.min(1, keeper.soak + SOAK_RATE * dt);
  else if (depth <= 0.08) keeper.soak = Math.max(0, keeper.soak - DRY_RATE * dt);
  return keeper.soak >= 1 ? 'drowned' : null;
}

/* Click-to-course: chart a path to a cell, routing around deep water when
   a dry way exists, straight through the shallows when it does not. */
function chartCourse(maze, tide, keeper, targetX, targetY) {
  const { shortestPath } = window.TIDELOCK.mazeGen;
  const from = { x: keeper.cellX, y: keeper.cellY };
  const to = { x: targetX, y: targetY };
  let path = shortestPath(maze, from, to,
    (x, y) => window.TIDELOCK.tide.isDeep(tide, x, y) && !(x === to.x && y === to.y));
  if (!path) path = shortestPath(maze, from, to, null);
  keeper.course = path ? path.slice(1) : [];
  keeper.courseTarget = path ? to : null;
  return keeper.course.length > 0;
}

/* Follow a charted course one waypoint at a time. Returns a move vector. */
function followCourse(keeper) {
  while (keeper.course.length) {
    const next = keeper.course[0];
    const dx = next.x + 0.5 - keeper.x;
    const dy = next.y + 0.5 - keeper.y;
    if (Math.abs(dx) < 0.09 && Math.abs(dy) < 0.09) { keeper.course.shift(); continue; }
    // Steer along the corridor axis first so corners stay clean.
    if (Math.abs(dx) > Math.abs(dy)) return { dx: Math.sign(dx), dy: dy * 2.2 };
    return { dx: dx * 2.2, dy: Math.sign(dy) };
  }
  keeper.courseTarget = null;
  return null;
}

window.TIDELOCK.player = {
  KEEPER_RADIUS, DRY_SPEED, WET_SPEED, DEEP_SPEED,
  makeKeeper, circleHitsWall, keeperSpeed, moveKeeper,
  soakStep, chartCourse, followCourse,
};

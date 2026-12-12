'use strict';
/* The tide: water enters at the entrance and takes the corridors in
   shortest-route order, one cell every `tidePace` seconds, deepening over
   the next second and a half. A sluice wheel drains its quarter of the
   maze (pushing that quarter's flood times back) and holds the whole tide
   for a few seconds. The gate cell is raised stone and never floods. */
window.TIDELOCK = window.TIDELOCK || {};

const DEEPEN_SECONDS = 1.5;      // ankle-deep to impassable
const SLUICE_DRAIN_SECONDS = 16; // how far a wheel pushes its quarter back
const SLUICE_HOLD_SECONDS = 4;   // the whole tide pauses while gates grind

function makeTide(maze) {
  const { corridorDistances, cellIndex } = window.TIDELOCK.mazeGen;
  const dist = corridorDistances(maze, maze.entrance, null);
  const floodAt = new Float64Array(maze.cols * maze.rows);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze, x, y);
      // A breath of variation so the front looks like water, not a stencil.
      const wobble = window.TIDELOCK.random.cellNoise(x, y, 'tide') * 0.35;
      floodAt[i] = 3.5 + dist[i] * maze.level.tidePace + wobble;
    }
  }
  floodAt[cellIndex(maze, maze.gate.x, maze.gate.y)] = Infinity;
  return {
    maze, floodAt, clock: 0, waterTime: 0, holdUntil: 0, heldFor: 0,
    lastFloodedCount: 0, totalCells: maze.cols * maze.rows - 1,
  };
}

function tideStep(tide, dt) {
  tide.clock += dt;
  if (tide.clock < tide.holdUntil) {
    // Held: run time passes, the water itself does not advance.
    tide.heldFor = tide.holdUntil - tide.clock;
    return;
  }
  tide.heldFor = 0;
  tide.waterTime += dt;
}

/* Depth 0 (dry) to 1 (deep) at a cell, right now. */
function depthAt(tide, x, y) {
  const i = window.TIDELOCK.mazeGen.cellIndex(tide.maze, x, y);
  const since = tide.waterTime - tide.floodAt[i];
  if (since <= 0) return 0;
  return Math.min(1, since / DEEPEN_SECONDS);
}

function isDeep(tide, x, y) { return depthAt(tide, x, y) > 0.72; }
function isWet(tide, x, y) { return depthAt(tide, x, y) > 0.08; }

function floodedFraction(tide) {
  let flooded = 0;
  for (let i = 0; i < tide.floodAt.length; i++) {
    if (tide.waterTime > tide.floodAt[i]) flooded++;
  }
  tide.lastFloodedCount = flooded;
  return Math.min(1, flooded / tide.totalCells);
}

/* Seconds until the water reaches a cell (negative once it has). */
function secondsUntilFlood(tide, x, y) {
  const i = window.TIDELOCK.mazeGen.cellIndex(tide.maze, x, y);
  return tide.floodAt[i] - tide.waterTime;
}

/* Turn a wheel: its quarter drains (flood times pushed back, deep cells
   recede) and the tide holds everywhere while the gates grind shut. */
function turnSluiceWheel(tide, wheel) {
  const { quarterOf, cellIndex } = window.TIDELOCK.mazeGen;
  const quarter = quarterOf(tide.maze, wheel.x, wheel.y);
  let drained = 0;
  for (let y = 0; y < tide.maze.rows; y++) {
    for (let x = 0; x < tide.maze.cols; x++) {
      if (quarterOf(tide.maze, x, y) !== quarter) continue;
      const i = cellIndex(tide.maze, x, y);
      if (!Number.isFinite(tide.floodAt[i])) continue;
      if (tide.floodAt[i] < tide.waterTime + SLUICE_DRAIN_SECONDS) {
        tide.floodAt[i] = tide.waterTime + SLUICE_DRAIN_SECONDS +
          window.TIDELOCK.random.cellNoise(x, y, 'drain') * 2;
        drained++;
      }
    }
  }
  tide.holdUntil = Math.max(tide.holdUntil, tide.clock + SLUICE_HOLD_SECONDS);
  wheel.used = true;
  return drained;
}

window.TIDELOCK.tide = {
  DEEPEN_SECONDS, SLUICE_DRAIN_SECONDS, SLUICE_HOLD_SECONDS,
  makeTide, tideStep, depthAt, isDeep, isWet,
  floodedFraction, secondsUntilFlood, turnSluiceWheel,
};

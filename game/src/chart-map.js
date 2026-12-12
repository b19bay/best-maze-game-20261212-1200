'use strict';
/* The chart-map: parchment that inks in as the keeper walks. Visited
   corridors and their walls are drawn, flooded charted cells stain blue,
   the lock gate is an amber diamond, the keeper a red dot with a ring. */
window.TIDELOCK = window.TIDELOCK || {};

function makeChart(maze) {
  return { seen: new Uint8Array(maze.cols * maze.rows), seenCount: 0 };
}

/* Mark the keeper's cell and the corridor mouths around it as charted. */
function chartAround(chart, maze, cellX, cellY) {
  const { cellIndex, openNeighbours } = window.TIDELOCK.mazeGen;
  const mark = (x, y) => {
    const i = cellIndex(maze, x, y);
    if (!chart.seen[i]) { chart.seen[i] = 1; chart.seenCount++; }
  };
  mark(cellX, cellY);
  for (const next of openNeighbours(maze, cellX, cellY)) mark(next.x, next.y);
}

function chartedFraction(chart, maze) {
  return chart.seenCount / (maze.cols * maze.rows);
}

function drawChartMap(ctx, maze, tide, chart, keeper, width, height) {
  const { cellIndex } = window.TIDELOCK.mazeGen;
  ctx.clearRect(0, 0, width, height);
  // Parchment with a darker worn edge.
  ctx.fillStyle = '#e9dcb8';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#b39b5e';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, width - 3, height - 3);

  const pad = 10;
  const cell = Math.min((width - pad * 2) / maze.cols, (height - pad * 2) / maze.rows);
  const ox = (width - cell * maze.cols) / 2;
  const oy = (height - cell * maze.rows) / 2;

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!chart.seen[cellIndex(maze, x, y)]) continue;
      const depth = window.TIDELOCK.tide.depthAt(tide, x, y);
      ctx.fillStyle = depth > 0.08
        ? 'rgba(31,127,209,' + (0.35 + depth * 0.55) + ')'
        : '#f6ecd2';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }

  // Ink walls of charted cells.
  ctx.strokeStyle = '#4a3a22';
  ctx.lineWidth = Math.max(1.1, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!chart.seen[cellIndex(maze, x, y)]) continue;
      const walls = maze.cells[cellIndex(maze, x, y)].walls;
      const px = ox + x * cell, py = oy + y * cell;
      if (walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();

  // Sluice wheels the keeper has charted.
  for (const wheel of maze.sluices) {
    if (!chart.seen[cellIndex(maze, wheel.x, wheel.y)]) continue;
    ctx.strokeStyle = wheel.used ? '#9a8a68' : '#b57e1e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ox + (wheel.x + 0.5) * cell, oy + (wheel.y + 0.5) * cell, cell * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The lock gate: always charted, it is the point of the map.
  const gx = ox + (maze.gate.x + 0.5) * cell;
  const gy = oy + (maze.gate.y + 0.5) * cell;
  ctx.fillStyle = '#f2b33d';
  ctx.strokeStyle = '#7a5410';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(gx, gy - cell * 0.42);
  ctx.lineTo(gx + cell * 0.42, gy);
  ctx.lineTo(gx, gy + cell * 0.42);
  ctx.lineTo(gx - cell * 0.42, gy);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Entrance tick and the keeper.
  ctx.fillStyle = '#2e7d6b';
  ctx.fillRect(ox + maze.entrance.x * cell + cell * 0.3,
    oy + maze.entrance.y * cell + cell * 0.3, cell * 0.4, cell * 0.4);
  const kx = ox + keeper.x * cell, ky = oy + keeper.y * cell;
  ctx.strokeStyle = '#c23b2e';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(kx, ky, cell * 0.44, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath(); ctx.arc(kx, ky, Math.max(2, cell * 0.2), 0, Math.PI * 2); ctx.fill();
}

window.TIDELOCK.chartMap = { makeChart, chartAround, chartedFraction, drawChartMap };

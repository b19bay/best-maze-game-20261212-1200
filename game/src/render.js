'use strict';
/* Rendering: deep-teal lock stone, pale dry corridor floors, saturated
   flood blue, and amber reserved for the lock gate and sluice wheels so
   the way out is findable in every frame, at any shrink. */
window.TIDELOCK = window.TIDELOCK || {};

const PALETTE = {
  stoneDark: '#0d3a47', stone: '#14505f', stoneLight: '#1d6a7d',
  floorDry: '#d9e4cf', floorDryAlt: '#cfdec4', floorWet: '#9db8a8',
  floodShallow: 'rgba(53,167,232,0.55)', floodDeep: '#1668b4', floodEdge: '#aee3fb',
  amber: '#f2b33d', amberDark: '#b57e1e', keeperCoat: '#c23b2e',
  ink: '#12303a', parchment: '#e9dcb8',
};

function boardGeometry(maze, width, height) {
  const pad = 26;
  const cell = Math.min((width - pad * 2) / maze.cols, (height - pad * 2) / maze.rows);
  return {
    cell,
    ox: (width - cell * maze.cols) / 2,
    oy: (height - cell * maze.rows) / 2,
    width, height,
  };
}

function drawBoard(ctx, state, nowMs) {
  const { maze, tide, keeper } = state;
  const geo = boardGeometry(maze, ctx.canvas.width, ctx.canvas.height);
  state.geometry = geo;
  drawBackdrop(ctx, geo, maze);
  drawFloors(ctx, state, geo);
  drawFlood(ctx, state, geo, nowMs);
  drawEntrance(ctx, state, geo);
  drawSluiceWheels(ctx, state, geo, nowMs);
  drawLockGate(ctx, state, geo, nowMs);
  drawCourse(ctx, state, geo);
  drawWalls(ctx, state, geo);
  drawKeeper(ctx, state, geo, nowMs);
  drawVignette(ctx, geo);
}

function drawBackdrop(ctx, geo, maze) {
  const grad = ctx.createRadialGradient(
    geo.width / 2, geo.height / 2, 80, geo.width / 2, geo.height / 2, geo.width * 0.72);
  grad.addColorStop(0, '#10414f');
  grad.addColorStop(1, '#072630');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, geo.width, geo.height);
  // Stone flags under the maze slab.
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x < geo.width; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, geo.height); ctx.stroke();
  }
  for (let y = 0; y < geo.height; y += 46) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(geo.width, y); ctx.stroke();
  }
  // The slab the maze is cut into.
  ctx.fillStyle = PALETTE.stoneDark;
  ctx.strokeStyle = '#2a7288';
  ctx.lineWidth = 2;
  roundRect(ctx, geo.ox - 14, geo.oy - 14,
    geo.cell * maze.cols + 28, geo.cell * maze.rows + 28, 14);
  ctx.fill(); ctx.stroke();
}

function drawFloors(ctx, state, geo) {
  const { maze, tide } = state;
  const { cellNoise } = window.TIDELOCK.random;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      const depth = window.TIDELOCK.tide.depthAt(tide, x, y);
      ctx.fillStyle = depth > 0.08 ? PALETTE.floorWet
        : ((x + y) % 2 ? PALETTE.floorDry : PALETTE.floorDryAlt);
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      // Worn stone speckle, stable per cell.
      ctx.fillStyle = 'rgba(18,48,58,0.13)';
      for (let s = 0; s < 3; s++) {
        const sx = px + cellNoise(x, y, 'sx' + s) * geo.cell;
        const sy = py + cellNoise(x, y, 'sy' + s) * geo.cell;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
}

function drawFlood(ctx, state, geo, nowMs) {
  const { maze, tide } = state;
  const { cellNoise } = window.TIDELOCK.random;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const depth = window.TIDELOCK.tide.depthAt(tide, x, y);
      if (depth <= 0.01) continue;
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      // Water rises from the cell floor: a filling rect with a foam lip.
      const fillH = geo.cell * Math.min(1, 0.25 + depth * 0.75);
      ctx.fillStyle = depth > 0.72 ? PALETTE.floodDeep : PALETTE.floodShallow;
      ctx.fillRect(px, py + geo.cell - fillH, geo.cell + 0.5, fillH);
      const wobble = Math.sin(nowMs / 420 + cellNoise(x, y, 'foam') * 6.28) * 1.6;
      ctx.strokeStyle = PALETTE.floodEdge;
      ctx.lineWidth = depth > 0.72 ? 1.4 : 2.2;
      ctx.beginPath();
      ctx.moveTo(px, py + geo.cell - fillH + wobble);
      ctx.quadraticCurveTo(px + geo.cell / 2, py + geo.cell - fillH - 2.5 - wobble,
        px + geo.cell, py + geo.cell - fillH + wobble);
      ctx.stroke();
      if (depth > 0.72) {
        // Deep cells get a darker heart so "impassable" reads at a glance.
        ctx.fillStyle = 'rgba(6,44,84,0.35)';
        ctx.fillRect(px + geo.cell * 0.18, py + geo.cell * 0.3, geo.cell * 0.64, geo.cell * 0.55);
      }
    }
  }
}

function drawEntrance(ctx, state, geo) {
  const { maze } = state;
  const px = geo.ox + maze.entrance.x * geo.cell;
  const py = geo.oy + maze.entrance.y * geo.cell;
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.arc(px + geo.cell / 2, py + geo.cell / 2, geo.cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf6f1';
  ctx.font = '700 ' + Math.max(10, geo.cell * 0.34) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('IN', px + geo.cell / 2, py + geo.cell / 2 + 1);
}

function drawSluiceWheels(ctx, state, geo, nowMs) {
  const { maze, keeper } = state;
  for (const wheel of maze.sluices) {
    const cx = geo.ox + (wheel.x + 0.5) * geo.cell;
    const cy = geo.oy + (wheel.y + 0.5) * geo.cell;
    const r = geo.cell * 0.34;
    const near = Math.abs(keeper.cellX - wheel.x) + Math.abs(keeper.cellY - wheel.y) <= 1;
    if (!wheel.used && near && state.phase === 'playing') {
      ctx.strokeStyle = 'rgba(242,179,61,' + (0.55 + 0.35 * Math.sin(nowMs / 180)) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = wheel.used ? '#5d6d66' : '#8a5f14';
    ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = wheel.used ? '#8b9a92' : PALETTE.amber;
    ctx.lineWidth = Math.max(3, geo.cell * 0.09);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    const angle = wheel.spin + (wheel.used ? 0.6 : nowMs / 2400);
    ctx.lineWidth = Math.max(2.4, geo.cell * 0.07);
    ctx.beginPath();
    for (let spoke = 0; spoke < 4; spoke++) {
      const a = angle + spoke * Math.PI / 2;
      ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.fillStyle = wheel.used ? '#8b9a92' : PALETTE.amber;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2); ctx.fill();
    if (!wheel.used) {
      ctx.fillStyle = '#5d430c';
      ctx.font = '800 ' + Math.max(9, geo.cell * 0.26) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('E', cx, cy + r + geo.cell * 0.2);
    }
  }
}

function drawLockGate(ctx, state, geo, nowMs) {
  const { maze } = state;
  const px = geo.ox + maze.gate.x * geo.cell;
  const py = geo.oy + maze.gate.y * geo.cell;
  const cx = px + geo.cell / 2;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 380);
  // Lantern glow so the exit is findable from across the board.
  const glow = ctx.createRadialGradient(cx, py + geo.cell / 2, 2, cx, py + geo.cell / 2, geo.cell * 1.5);
  glow.addColorStop(0, 'rgba(242,179,61,' + (0.5 + pulse * 0.22) + ')');
  glow.addColorStop(1, 'rgba(242,179,61,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell, py - geo.cell, geo.cell * 3, geo.cell * 3);
  // The gate itself: amber arch, barred door, keystone lamp.
  ctx.fillStyle = '#7a5410';
  roundRect(ctx, px + geo.cell * 0.1, py + geo.cell * 0.06, geo.cell * 0.8, geo.cell * 0.92, geo.cell * 0.3);
  ctx.fill();
  ctx.fillStyle = state.phase === 'cleared' ? '#ffe9b8' : PALETTE.amber;
  roundRect(ctx, px + geo.cell * 0.18, py + geo.cell * 0.14, geo.cell * 0.64, geo.cell * 0.84, geo.cell * 0.24);
  ctx.fill();
  ctx.strokeStyle = '#7a5410';
  ctx.lineWidth = Math.max(2, geo.cell * 0.06);
  for (let bar = 1; bar <= 3; bar++) {
    const bx = px + geo.cell * (0.18 + bar * 0.16);
    ctx.beginPath(); ctx.moveTo(bx, py + geo.cell * 0.2); ctx.lineTo(bx, py + geo.cell * 0.94); ctx.stroke();
  }
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(cx, py + geo.cell * 0.3, geo.cell * (0.1 + pulse * 0.025), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d430c';
  ctx.font = '800 ' + Math.max(9, geo.cell * 0.24) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, py + geo.cell * 0.78);
}

function drawCourse(ctx, state, geo) {
  const { keeper } = state;
  if (!keeper.course.length) return;
  ctx.strokeStyle = 'rgba(194,59,46,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 7]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(geo.ox + keeper.x * geo.cell, geo.oy + keeper.y * geo.cell);
  for (const step of keeper.course) {
    ctx.lineTo(geo.ox + (step.x + 0.5) * geo.cell, geo.oy + (step.y + 0.5) * geo.cell);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const target = keeper.course[keeper.course.length - 1];
  ctx.strokeStyle = '#c23b2e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(geo.ox + (target.x + 0.5) * geo.cell, geo.oy + (target.y + 0.5) * geo.cell,
    geo.cell * 0.22, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWalls(ctx, state, geo) {
  const { maze } = state;
  const { cellIndex } = window.TIDELOCK.mazeGen;
  // Two passes: dark body, then a lit top edge, so walls read as raised stone.
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? PALETTE.stoneDark : PALETTE.stoneLight;
    ctx.lineWidth = pass === 0 ? Math.max(5, geo.cell * 0.17) : Math.max(2, geo.cell * 0.06);
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const walls = maze.cells[cellIndex(maze, x, y)].walls;
        const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
        const lift = pass === 1 ? -geo.cell * 0.045 : 0;
        if (walls.n) { ctx.moveTo(px, py + lift); ctx.lineTo(px + geo.cell, py + lift); }
        if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + geo.cell); }
        if (y === maze.rows - 1 && walls.s) { ctx.moveTo(px, py + geo.cell + lift); ctx.lineTo(px + geo.cell, py + geo.cell + lift); }
        if (x === maze.cols - 1 && walls.e) { ctx.moveTo(px + geo.cell, py); ctx.lineTo(px + geo.cell, py + geo.cell); }
      }
    }
    ctx.stroke();
  }
  // Corner posts where walls meet.
  ctx.fillStyle = PALETTE.stone;
  for (let y = 0; y <= maze.rows; y++) {
    for (let x = 0; x <= maze.cols; x++) {
      ctx.beginPath();
      ctx.arc(geo.ox + x * geo.cell, geo.oy + y * geo.cell,
        Math.max(2.6, geo.cell * 0.085), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawKeeper(ctx, state, geo, nowMs) {
  const { keeper, tide } = state;
  const cx = geo.ox + keeper.x * geo.cell;
  const cy = geo.oy + keeper.y * geo.cell;
  const r = geo.cell * 0.32;
  const bob = keeper.moving ? Math.abs(Math.sin(keeper.walkPhase)) * geo.cell * 0.05 : 0;
  const depth = window.TIDELOCK.tide.depthAt(tide, keeper.cellX, keeper.cellY);

  // Lantern light the keeper carries.
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, geo.cell * 1.25);
  glow.addColorStop(0, 'rgba(255,233,184,0.34)');
  glow.addColorStop(1, 'rgba(255,233,184,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - geo.cell * 1.3, cy - geo.cell * 1.3, geo.cell * 2.6, geo.cell * 2.6);

  // Shadow, then the crimson oilskin coat.
  ctx.fillStyle = 'rgba(6,30,38,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.keeperCoat;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.78, cy + r * 0.95 - bob);
  ctx.quadraticCurveTo(cx - r * 0.85, cy - r * 0.5 - bob, cx, cy - r * 0.62 - bob);
  ctx.quadraticCurveTo(cx + r * 0.85, cy - r * 0.5 - bob, cx + r * 0.78, cy + r * 0.95 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(cx - r * 0.78, cy + r * 0.55 - bob, r * 1.56, r * 0.14);
  // Head and sou'wester hat.
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.72 - bob, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b13c';
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.92 - bob, r * 0.72, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.95 - bob, r * 0.4, Math.PI, 0);
  ctx.fill();
  // Eyes toward travel.
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(cx + keeper.facing * r * 0.16, cy - r * 0.72 - bob, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, swinging a little as the keeper walks.
  const swing = keeper.moving ? Math.sin(keeper.walkPhase) * r * 0.22 : Math.sin(nowMs / 700) * r * 0.06;
  const lx = cx + keeper.facing * r * 0.95 + swing;
  const ly = cy + r * 0.28 - bob;
  ctx.strokeStyle = '#5d430c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + keeper.facing * r * 0.6, cy - bob); ctx.lineTo(lx, ly - r * 0.3); ctx.stroke();
  ctx.fillStyle = '#7a5410';
  roundRect(ctx, lx - r * 0.22, ly - r * 0.3, r * 0.44, r * 0.56, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  roundRect(ctx, lx - r * 0.14, ly - r * 0.2, r * 0.28, r * 0.36, 2);
  ctx.fill();
  if (depth > 0.08) {
    // Splash ring at the boots.
    ctx.strokeStyle = 'rgba(174,227,251,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.9, r * (0.9 + 0.18 * Math.sin(nowMs / 160)), r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawVignette(ctx, geo) {
  const grad = ctx.createRadialGradient(
    geo.width / 2, geo.height / 2, geo.height * 0.42,
    geo.width / 2, geo.height / 2, geo.width * 0.68);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(2,16,21,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, geo.width, geo.height);
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

window.TIDELOCK.render = { PALETTE, boardGeometry, drawBoard, roundRect };

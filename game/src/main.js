'use strict';
/* TIDELOCK main: state machine (title, playing, paused, cleared, drowned),
   input, HUD, and the run loop. The maze floods behind the keeper; sluice
   wheels drain a quarter and hold the tide; the lit lock gate is the way
   out. Nine locks, each harder for a stated reason. */
(function () {
  const T = window.TIDELOCK;
  const { LEVELS, levelTitle } = T.levels;

  const board = document.getElementById('board');
  const boardCtx = board.getContext('2d');
  const chartCanvas = document.getElementById('chart');
  const chartCtx = chartCanvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const toast = document.getElementById('toast');

  const state = {
    phase: 'title', // title | playing | paused | cleared | drowned
    levelIndex: 0,
    maze: null, tide: null, keeper: null, chart: null,
    runTime: 0, geometry: null,
    unlocked: loadUnlocked(),
    audio: T.audio.makeAudio(),
    keys: new Set(), pointerHold: null,
    toastUntil: 0, warnedGate: false, lastStepCell: '',
    campaignTime: 0, campaignSteps: 0,
  };

  function loadUnlocked() {
    try {
      const raw = window.localStorage.getItem('tidelock-unlocked');
      const n = raw ? parseInt(raw, 10) : 1;
      return Math.max(1, Math.min(LEVELS.length, Number.isFinite(n) ? n : 1));
    } catch (err) { return 1; }
  }
  function saveUnlocked() {
    try { window.localStorage.setItem('tidelock-unlocked', String(state.unlocked)); }
    catch (err) { /* private mode: progress simply does not persist */ }
  }

  function startLevel(index, phase) {
    state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    state.maze = T.mazeGen.generateMaze(LEVELS[state.levelIndex], state.levelIndex);
    state.tide = T.tide.makeTide(state.maze);
    state.keeper = T.player.makeKeeper(state.maze);
    state.chart = T.chartMap.makeChart(state.maze);
    T.chartMap.chartAround(state.chart, state.maze, state.keeper.cellX, state.keeper.cellY);
    state.runTime = 0;
    state.warnedGate = false;
    state.lastStepCell = state.keeper.cellX + ',' + state.keeper.cellY;
    state.phase = phase || 'playing';
    document.getElementById('level-line').textContent = levelTitle(state.levelIndex);
    document.getElementById('keeper-log').textContent =
      LEVELS[state.levelIndex].reason + ' The tide is already at the entrance.';
    buildLevelGrid();
    hideOverlay();
    updateHud();
  }

  function buildLevelGrid() {
    const grid = document.getElementById('level-grid');
    grid.innerHTML = '';
    LEVELS.forEach((level, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-cell' +
        (i === state.levelIndex ? ' current' : '') +
        (i < state.unlocked - 1 ? ' cleared' : '');
      button.textContent = String(i + 1);
      button.title = level.name;
      button.disabled = i >= state.unlocked;
      button.addEventListener('click', () => {
        T.audio.startAudio(state.audio);
        startLevel(i, 'playing');
        showToast('Lock ' + (i + 1) + ' · ' + level.name);
      });
      grid.appendChild(button);
    });
  }

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add('shown');
    state.toastUntil = performance.now() + 2600;
  }

  function hideOverlay() {
    overlay.classList.remove('shown');
    overlay.innerHTML = '';
  }

  function showOverlay(html) {
    overlay.innerHTML = html;
    overlay.classList.add('shown');
    overlay.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => handleAction(button.dataset.action));
    });
  }

  function handleAction(action) {
    T.audio.startAudio(state.audio);
    if (action === 'start') startLevel(state.levelIndex, 'playing');
    else if (action === 'resume') { state.phase = 'playing'; hideOverlay(); }
    else if (action === 'retry') startLevel(state.levelIndex, 'playing');
    else if (action === 'next') {
      if (state.levelIndex + 1 < LEVELS.length) startLevel(state.levelIndex + 1, 'playing');
      else showTitle();
    } else if (action === 'title') showTitle();
  }

  function showTitle() {
    state.phase = 'title';
    if (!state.maze) startLevel(0, 'title');
    showOverlay(
      '<div class="overlay-card">' +
      '<h2>TIDELOCK</h2>' +
      '<h3>Outrun the flood through 9 drowning lock-mazes</h3>' +
      '<p>The tide comes in through the entrance and floods the maze behind you. ' +
      'Wrong turns are paid for in dry ground. Turn <b>sluice wheels</b> to drain a ' +
      'quarter of the maze and hold the tide, ink the <b>chart-map</b> as you walk, ' +
      'and reach the lit <b>lock gate</b> before your boots fill.</p>' +
      '<p>Keyboard walks, a click charts a course, <b>E</b> turns a wheel.</p>' +
      '<div class="overlay-buttons"><button class="big-button" data-action="start">' +
      'Open lock ' + (state.levelIndex + 1) + '</button></div>' +
      '</div>');
    updateHud();
  }

  function showCleared() {
    const level = LEVELS[state.levelIndex];
    const fraction = T.tide.floodedFraction(state.tide);
    const par = state.maze.solution.length * 0.32;
    const stars = state.runTime <= par ? 3 : state.runTime <= par * 1.7 ? 2 : 1;
    const last = state.levelIndex === LEVELS.length - 1;
    showOverlay(
      '<div class="overlay-card">' +
      '<h3>' + (last ? 'The estuary is yours, keeper' : 'Lock cleared') + '</h3>' +
      '<div class="stars">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</div>' +
      '<p>' + level.name + ' is behind you and the gate is shut against the tide.</p>' +
      '<div class="summary-grid">' +
      '<div><b>' + formatTime(state.runTime) + '</b><span>Run time</span></div>' +
      '<div><b>' + state.keeper.steps + '</b><span>Steps</span></div>' +
      '<div><b>' + Math.round(fraction * 100) + '%</b><span>Maze flooded</span></div>' +
      '<div><b>' + Math.round(T.chartMap.chartedFraction(state.chart, state.maze) * 100) + '%</b><span>Charted</span></div>' +
      '</div>' +
      '<div class="overlay-buttons">' +
      (last
        ? '<button class="big-button" data-action="title">Back to the chart room</button>'
        : '<button class="big-button" data-action="next">Next lock</button>') +
      '<button class="big-button" data-action="retry">Run it again</button>' +
      '</div></div>');
  }

  function showDrowned() {
    const fraction = T.tide.floodedFraction(state.tide);
    showOverlay(
      '<div class="overlay-card">' +
      '<h3>The tide has you</h3>' +
      '<p>Boots full, lantern out. The chart-map keeps what you inked — ' +
      'the next run starts knowing the way.</p>' +
      '<div class="summary-grid">' +
      '<div><b>' + formatTime(state.runTime) + '</b><span>Survived</span></div>' +
      '<div><b>' + state.keeper.steps + '</b><span>Steps</span></div>' +
      '<div><b>' + Math.round(fraction * 100) + '%</b><span>Maze flooded</span></div>' +
      '</div>' +
      '<div class="overlay-buttons">' +
      '<button class="big-button" data-action="retry">Try the lock again</button>' +
      '<button class="big-button" data-action="title">Chart room</button>' +
      '</div></div>');
  }

  function showPaused() {
    showOverlay(
      '<div class="overlay-card"><h3>Holding the tide</h3>' +
      '<p>' + levelTitle(state.levelIndex) + ' — ' + LEVELS[state.levelIndex].reason + '</p>' +
      '<div class="overlay-buttons">' +
      '<button class="big-button" data-action="resume">Keep walking</button>' +
      '<button class="big-button" data-action="retry">Restart lock</button>' +
      '</div></div>');
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function updateHud() {
    if (!state.maze) return;
    document.getElementById('hud-time').textContent = formatTime(state.runTime);
    document.getElementById('hud-steps').textContent = String(state.keeper.steps);
    const ready = state.maze.sluices.filter((w) => !w.used).length;
    document.getElementById('hud-sluices').textContent =
      ready + ' ready' + (state.tide.heldFor > 0 ? ' · held' : '');
    const fraction = T.tide.floodedFraction(state.tide);
    document.getElementById('tide-fill').style.width = (fraction * 100).toFixed(1) + '%';
    document.getElementById('tide-marker').style.left = (fraction * 100).toFixed(1) + '%';
    document.getElementById('hud-tide').textContent = Math.round(fraction * 100) + '%';
    const charted = T.chartMap.chartedFraction(state.chart, state.maze);
    document.getElementById('chart-pct').textContent = Math.round(charted * 100) + '% charted';
    const soak = state.keeper.soak;
    document.getElementById('soak-fill').style.width = (soak * 100).toFixed(0) + '%';
    document.getElementById('soak-text').textContent =
      soak <= 0.02 ? 'dry' : soak < 0.45 ? 'wet socks' : soak < 0.8 ? 'boots filling' : 'nearly under';
  }

  function nearestWheel() {
    return state.maze.sluices.find((wheel) => !wheel.used &&
      Math.abs(state.keeper.cellX - wheel.x) + Math.abs(state.keeper.cellY - wheel.y) <= 1);
  }

  function turnNearestWheel() {
    const wheel = nearestWheel();
    if (!wheel) {
      showToast('No sluice wheel within reach — stand beside one and press E');
      return false;
    }
    const drained = T.tide.turnSluiceWheel(state.tide, wheel);
    wheel.spin += Math.PI * 2;
    T.audio.sluiceGrind(state.audio);
    showToast('Sluice turned: quarter drained, tide held ' + T.tide.SLUICE_HOLD_SECONDS + 's');
    document.getElementById('keeper-log').textContent =
      'The wheel grinds, ' + drained + ' corridors drain, and the whole tide ' +
      'holds its breath. The dry window just moved — use it.';
    updateHud();
    return true;
  }

  function clearLevel() {
    state.phase = 'cleared';
    state.campaignTime += state.runTime;
    state.campaignSteps += state.keeper.steps;
    if (state.levelIndex + 2 > state.unlocked && state.levelIndex + 1 < LEVELS.length) {
      state.unlocked = state.levelIndex + 2;
      saveUnlocked();
    } else if (state.levelIndex === LEVELS.length - 1) {
      state.unlocked = LEVELS.length;
      saveUnlocked();
    }
    T.audio.gateChime(state.audio);
    buildLevelGrid();
    showCleared();
  }

  function drown() {
    state.phase = 'drowned';
    T.audio.drownedCue(state.audio);
    showDrowned();
  }

  function inputVector() {
    let dx = 0, dy = 0;
    if (state.keys.has('arrowleft') || state.keys.has('a')) dx -= 1;
    if (state.keys.has('arrowright') || state.keys.has('d')) dx += 1;
    if (state.keys.has('arrowup') || state.keys.has('w')) dy -= 1;
    if (state.keys.has('arrowdown') || state.keys.has('s')) dy += 1;
    if (dx || dy) {
      state.keeper.course = [];
      state.keeper.courseTarget = null;
      return { dx, dy };
    }
    if (state.pointerHold) {
      const cell = pointerCell(state.pointerHold);
      if (cell) {
        const vx = cell.x + 0.5 - state.keeper.x;
        const vy = cell.y + 0.5 - state.keeper.y;
        if (Math.abs(vx) > 0.12 || Math.abs(vy) > 0.12) return { dx: vx, dy: vy };
      }
    }
    return T.player.followCourse(state.keeper);
  }

  function pointerCell(event) {
    if (!state.geometry) return null;
    const rect = board.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (board.width / rect.width);
    const py = (event.clientY - rect.top) * (board.height / rect.height);
    const x = Math.floor((px - state.geometry.ox) / state.geometry.cell);
    const y = Math.floor((py - state.geometry.oy) / state.geometry.cell);
    if (!T.mazeGen.inBounds(state.maze, x, y)) return null;
    return { x, y };
  }

  function stepPlaying(dt) {
    state.runTime += dt;
    T.tide.tideStep(state.tide, dt);
    const vector = inputVector();
    if (vector) {
      const entered = T.player.moveKeeper(
        state.maze, state.tide, state.keeper, vector.dx, vector.dy, dt);
      if (entered) {
        T.chartMap.chartAround(state.chart, state.maze, state.keeper.cellX, state.keeper.cellY);
        const wet = T.tide.isWet(state.tide, state.keeper.cellX, state.keeper.cellY);
        T.audio.splashStep(state.audio, wet);
      }
    } else {
      state.keeper.moving = false;
    }
    for (const wheel of state.maze.sluices) {
      if (wheel.spin > 0) wheel.spin = Math.max(0, wheel.spin - dt * 3);
    }
    if (T.player.soakStep(state.tide, state.keeper, dt) === 'drowned') { drown(); return; }
    if (state.keeper.cellX === state.maze.gate.x && state.keeper.cellY === state.maze.gate.y) {
      clearLevel();
      return;
    }
    // Keeper's log warnings: the moments a run turns.
    const gateSeconds = T.tide.secondsUntilFlood(state.tide, state.keeper.cellX, state.keeper.cellY);
    if (!state.warnedGate && gateSeconds < 6 && gateSeconds > 0 &&
        T.tide.floodedFraction(state.tide) > 0.25) {
      state.warnedGate = true;
      document.getElementById('keeper-log').textContent =
        'Water at your heels. A dead end now costs more than pride — ' +
        'the chart-map shows every corridor you have inked.';
      T.audio.warningCue(state.audio);
    }
    T.audio.setWaterLevel(state.audio, T.tide.floodedFraction(state.tide));
    updateHud();
  }

  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (state.phase === 'playing') stepPlaying(dt);
    if (state.maze) {
      board._mazeCols = state.maze.cols;
      board._mazeRows = state.maze.rows;
      T.render.drawBoard(boardCtx, state, now);
      T.chartMap.drawChartMap(chartCtx, state.maze, state.tide, state.chart,
        state.keeper, chartCanvas.width, chartCanvas.height);
    }
    if (state.toastUntil && now > state.toastUntil) {
      toast.classList.remove('shown');
      state.toastUntil = 0;
    }
    requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
    T.audio.startAudio(state.audio);
    if (key === 'p' || key === 'escape') {
      if (state.phase === 'playing') { state.phase = 'paused'; showPaused(); }
      else if (state.phase === 'paused') { state.phase = 'playing'; hideOverlay(); }
      return;
    }
    if (key === 'r' && state.phase !== 'title') { startLevel(state.levelIndex, 'playing'); return; }
    if (key === 'm') { toggleMute(); return; }
    if ((key === 'e' || key === ' ') && state.phase === 'playing') { turnNearestWheel(); return; }
    if (key === 'enter') {
      if (state.phase === 'title' || state.phase === 'cleared' || state.phase === 'drowned') {
        handleAction(state.phase === 'cleared' ? 'next' : state.phase === 'drowned' ? 'retry' : 'start');
      }
      return;
    }
    state.keys.add(key);
  });
  window.addEventListener('keyup', (event) => state.keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => state.keys.clear());

  board.addEventListener('pointerdown', (event) => {
    T.audio.startAudio(state.audio);
    if (state.phase !== 'playing') return;
    const cell = pointerCell(event);
    if (!cell) return;
    const wheel = state.maze.sluices.find((w) => !w.used && w.x === cell.x && w.y === cell.y);
    if (wheel && Math.abs(state.keeper.cellX - wheel.x) + Math.abs(state.keeper.cellY - wheel.y) <= 1) {
      turnNearestWheel();
      return;
    }
    if (T.player.chartCourse(state.maze, state.tide, state.keeper, cell.x, cell.y)) {
      showToast('Course charted — ' + state.keeper.course.length + ' corridors');
    }
    state.pointerHold = event;
  });
  board.addEventListener('pointermove', (event) => {
    if (state.pointerHold) state.pointerHold = event;
  });
  window.addEventListener('pointerup', () => { state.pointerHold = null; });

  function toggleMute() {
    const muted = !state.audio.muted;
    T.audio.setMuted(state.audio, muted);
    document.getElementById('btn-mute').textContent = muted ? 'Sound off' : 'Sound on';
  }
  document.getElementById('btn-pause').addEventListener('click', () => {
    if (state.phase === 'playing') { state.phase = 'paused'; showPaused(); }
    else if (state.phase === 'paused') { state.phase = 'playing'; hideOverlay(); }
  });
  document.getElementById('btn-restart').addEventListener('click', () => {
    T.audio.startAudio(state.audio);
    startLevel(state.levelIndex, 'playing');
  });
  document.getElementById('btn-mute').addEventListener('click', () => {
    T.audio.startAudio(state.audio);
    toggleMute();
  });

  /* ---------- screenshot staging (?shot=1..4) ----------
     Real renders of the real game, posed mid-run so the contact sheet
     shows the flood, a wheel, the gate, and the chart room. Normal play
     never reads these parameters. */
  function stageShot(shot) {
    const setups = {
      1: { level: 3, along: 0.46, tideLag: 0.5 }, // cover: flood behind, gate ahead
      2: { level: 4, along: 0.55, tideLag: 0.5, wheel: true },
      3: { level: 6, along: 0.93, tideLag: 0 },   // near the gate, high tide
      4: { level: 0, title: true },
    };
    const setup = setups[shot] || setups[1];
    state.unlocked = LEVELS.length;
    startLevel(setup.level, setup.title ? 'title' : 'playing');
    if (setup.title) { showTitle(); return; }
    const path = state.maze.solution;
    const at = Math.min(path.length - 2, Math.floor(path.length * setup.along));
    for (let i = 0; i <= at; i++) {
      T.chartMap.chartAround(state.chart, state.maze, path[i].x, path[i].y);
    }
    // A few charted detours so the map looks honestly explored.
    for (let i = 0; i < path.length; i += 3) {
      for (const n of T.mazeGen.openNeighbours(state.maze, path[i].x, path[i].y)) {
        T.chartMap.chartAround(state.chart, state.maze, n.x, n.y);
      }
    }
    state.keeper.x = path[at].x + 0.5;
    state.keeper.y = path[at].y + 0.5;
    state.keeper.cellX = path[at].x;
    state.keeper.cellY = path[at].y;
    state.keeper.steps = at + 14;
    state.keeper.moving = true;
    state.keeper.walkPhase = 2.1;
    state.runTime = at * 0.34 + 6;
    state.tide.waterTime = Math.max(0, state.runTime - setup.tideLag);
    state.tide.clock = state.runTime;
    if (setup.wheel && state.maze.sluices.length) {
      const wheel = state.maze.sluices[0];
      state.keeper.x = wheel.x + 0.5;
      state.keeper.y = wheel.y + 0.5;
      state.keeper.cellX = wheel.x;
      state.keeper.cellY = wheel.y;
      T.chartMap.chartAround(state.chart, state.maze, wheel.x, wheel.y);
      turnNearestWheel();
      showToast('Sluice turned: quarter drained, tide held 4s');
    }
    updateHud();
  }

  const params = new URLSearchParams(window.location.search);
  if (params.has('shot')) {
    stageShot(parseInt(params.get('shot'), 10) || 1);
  } else if (params.has('level')) {
    const index = Math.max(0, Math.min(LEVELS.length - 1, parseInt(params.get('level'), 10) - 1 || 0));
    state.unlocked = Math.max(state.unlocked, index + 1);
    startLevel(index, 'playing');
  } else {
    startLevel(0, 'title');
    showTitle();
  }
  requestAnimationFrame(frame);

  // Exposed for headless playtests; not used by the game itself.
  window.TIDELOCK.state = state;
  window.TIDELOCK.startLevel = startLevel;
})();

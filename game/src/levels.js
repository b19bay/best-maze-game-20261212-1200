'use strict';
/* The nine locks. Each is harder for a stated reason: a bigger maze, a
   faster tide, more sluice wheels to spend, a narrower dry window. The
   tide pace is seconds for the flood front to advance one corridor cell. */
window.TIDELOCK = window.TIDELOCK || {};

const LEVELS = [
  { name: 'Gullwing Sluice',  cols: 13, rows: 10, tidePace: 0.34, sluices: 2, loops: 3,
    reason: 'A gentle first tide. Learn what the water does to the way back.' },
  { name: 'Saltmarsh Gate',   cols: 15, rows: 11, tidePace: 0.32, sluices: 1, loops: 4,
    reason: 'One wheel only. Spend it where the maze forks, not where it flatters.' },
  { name: 'The Drowned Stair', cols: 16, rows: 12, tidePace: 0.30, sluices: 2, loops: 5,
    reason: 'Longer dead ends, and the tide is learning your pace.' },
  { name: 'Herringbone Lock', cols: 18, rows: 13, tidePace: 0.285, sluices: 2, loops: 6,
    reason: 'The flood now takes the short cuts you were saving for later.' },
  { name: 'Widow\'s Channel', cols: 19, rows: 14, tidePace: 0.27, sluices: 2, loops: 7,
    reason: 'Two wheels, four quarters of maze. Choose which quarter drowns.' },
  { name: 'The Long Pound',   cols: 21, rows: 15, tidePace: 0.255, sluices: 2, loops: 8,
    reason: 'A big pound of water and a small dry window at the far end.' },
  { name: 'Eelgrass Narrows', cols: 22, rows: 16, tidePace: 0.24, sluices: 1, loops: 9,
    reason: 'One wheel against the fastest tide yet. Every wrong turn is wet.' },
  { name: 'Storm Surge Lock', cols: 24, rows: 17, tidePace: 0.23, sluices: 2, loops: 10,
    reason: 'Surge water: the front arrives before the sound of it does.' },
  { name: 'The Last Lock-Keeper', cols: 26, rows: 18, tidePace: 0.215, sluices: 2, loops: 12,
    reason: 'The whole estuary through one maze. Keep the gate lit.' },
];

function totalSluiceWheels() {
  return LEVELS.reduce((sum, level) => sum + level.sluices, 0);
}

function levelTitle(index) {
  return 'Lock ' + (index + 1) + ' of ' + LEVELS.length + ' · ' + LEVELS[index].name;
}

window.TIDELOCK.levels = { LEVELS, totalSluiceWheels, levelTitle };

'use strict';
/* Seeded randomness: every lock is the same maze on every visit, so a run
   can be learned, raced, and compared. Nothing in the game uses Math.random. */
window.TIDELOCK = window.TIDELOCK || {};

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seedText) {
  let state = hashSeed(seedText) || 1;
  function nextFloat() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  }
  function nextInt(bound) { return Math.floor(nextFloat() * bound); }
  function pick(list) { return list[nextInt(list.length)]; }
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = nextInt(i + 1);
      const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    }
    return list;
  }
  return { nextFloat, nextInt, pick, shuffle };
}

/* A stable 0..1 value per cell, for stone speckle and water shimmer that
   never flickers between frames. */
function cellNoise(x, y, salt) {
  let h = hashSeed(salt + ':' + x + ',' + y);
  h ^= h >> 15; h = Math.imul(h, 2246822519);
  h ^= h >> 13;
  return (h >>> 0) / 4294967296;
}

window.TIDELOCK.random = { hashSeed, makeRng, cellNoise };

// Screenshot staging. ?shot=cover|market|observatory|complete builds a state that looks like a real
// moment mid-run: a few differences found, a plausible timer, a live hint ring, or the set-complete
// card. The render loop freezes the clock in shot mode and sets window.__shotReady after the first
// painted frame, so a headless browser can wait for a stable picture.

import { completeSet, startSet } from './game-state.js';

export const SHOT_NAMES = ['cover', 'market', 'observatory', 'complete'];

// Greedy maximin pick: start from the first difference, then repeatedly take the candidate farthest
// from everything already chosen. Deterministic, and it spreads staged markers over the panel
// instead of stacking the first N of the list in one corner.
function spreadDiffs(diffs, count) {
  if (count >= diffs.length) return diffs.slice();
  const pool = diffs.slice();
  const picked = [pool.shift()];
  while (picked.length < count && pool.length > 0) {
    let bestIndex = 0;
    let bestDistance = -1;
    for (let i = 0; i < pool.length; i++) {
      let nearest = Infinity;
      for (const chosen of picked) {
        nearest = Math.min(nearest, Math.hypot(pool[i].x - chosen.x, pool[i].y - chosen.y));
      }
      if (nearest > bestDistance) {
        bestDistance = nearest;
        bestIndex = i;
      }
    }
    picked.push(pool.splice(bestIndex, 1)[0]);
  }
  return picked;
}

function stageFound(state, count, at = -2) {
  const foundDiffs = spreadDiffs(state.diffs, count);
  state.found = foundDiffs.map((diff) => ({ id: diff.id, at }));
  state.foundIds = new Set(state.found.map((entry) => entry.id));
  state.totalFound = count;
  const last = foundDiffs[foundDiffs.length - 1];
  state.message = {
    text: last === undefined ? 'Find the differences.' : `Found: ${last.label}`,
    kind: 'good',
    at,
  };
}

export function applyShot(state, name) {
  if (!SHOT_NAMES.includes(name)) return false;

  if (name === 'cover') {
    // Set 1 with three finds already made: "4 to find", 1:47 left, a x3 streak and a live message.
    startSet(state, 0, state.seed);
    stageFound(state, 3);
    state.timer = 107;
    state.score = 340;
    state.setScore = 340;
    state.streak = 3;
    state.bestStreak = 3;
    state.hintsLeft = 3;
    state.mistakes = 1;
    state.totalMistakes = 1;
    return true;
  }

  if (name === 'market') {
    // Set 2, four of nine found, under a minute left, with a hint ring showing the next one.
    startSet(state, 1, state.seed);
    stageFound(state, 4);
    state.timer = 58;
    state.score = 470;
    state.setScore = 470;
    state.streak = 2;
    state.bestStreak = 3;
    state.hintsLeft = 2;
    state.mistakes = 2;
    state.totalMistakes = 2;
    const target = state.diffs[5];
    if (target !== undefined) {
      state.hint = { diffId: target.id, at: -1, until: 1e9 };
      state.message = { text: `Hint: ${target.label}`, kind: 'hint', at: -1 };
    }
    return true;
  }

  if (name === 'observatory') {
    // Set 3, six of eleven found, the clock at 2:12.
    startSet(state, 2, state.seed);
    stageFound(state, 6);
    state.timer = 132;
    state.score = 980;
    state.setScore = 980;
    state.streak = 4;
    state.bestStreak = 4;
    state.hintsLeft = 1;
    state.mistakes = 3;
    state.totalMistakes = 3;
    return true;
  }

  // complete: set 1 fully found, then the real set-complete transition so the card shows its own maths.
  startSet(state, 0, state.seed);
  stageFound(state, state.diffs.length);
  state.timer = 92;
  state.score = 1100;
  state.setScore = 1100;
  state.streak = 5;
  state.bestStreak = 5;
  state.hintsLeft = 2;
  completeSet(state);
  return true;
}

export function markShotReady(target = globalThis) {
  if (target !== null && typeof target === 'object') {
    target.__shotReady = true;
  }
}

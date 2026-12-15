// The rules of The Twin Conservatory, kept free of the DOM so node can test them and the browser can
// only ever paint what this file decides. One state object moves through the screens; every function
// here mutates it and returns a small result the input layer can act on.

import { DEFAULT_SEED, HINTS_PER_SET, SCORING, TIMING } from './config.js';
import { SCENES } from './scene-data.js';
import {
  buildRightScene,
  chooseDifferences,
  cloneScene,
  hitTestDifference,
} from './differences.js';
import { mulberry32 } from './random.js';

// Each set gets its own stream derived from the player's seed, so ?seed=7 always paints the same
// three pairs while the sets still differ from one another.
function seedForSet(seed, index) {
  return (seed + index * 7919) >>> 0;
}

export function createGame(options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed : DEFAULT_SEED;
  const state = {
    screen: 'title',
    seed,
    setIndex: 0,
    scene: null,
    rightScene: null,
    diffs: [],
    found: [],
    foundIds: new Set(),
    hint: null,
    wrongMarks: [],
    timer: 0,
    timeLimit: 0,
    score: 0,
    setScore: 0,
    streak: 0,
    bestStreak: 0,
    mistakes: 0,
    totalFound: 0,
    totalMistakes: 0,
    hintsLeft: HINTS_PER_SET,
    message: { text: '', kind: 'info', at: 0 },
    clock: 0,
    results: [],
    grade: null,
    events: [],
  };
  startSet(state, 0, seed);
  // The title screen already holds a built pair, so its dimmed backdrop is the real first room.
  state.screen = 'title';
  return state;
}

export function startSet(state, index, seed = state.seed) {
  const clamped = Math.max(0, Math.min(SCENES.length - 1, index));
  const base = SCENES[clamped];
  const scene = cloneScene(base);
  const diffs = chooseDifferences(scene, scene.diffCount, mulberry32(seedForSet(seed, clamped)));

  state.seed = seed;
  state.setIndex = clamped;
  state.scene = scene;
  state.diffs = diffs;
  state.rightScene = buildRightScene(scene, diffs);
  state.found = [];
  state.foundIds = new Set();
  state.hint = null;
  state.wrongMarks = [];
  state.timeLimit = base.timeLimit;
  state.timer = base.timeLimit;
  state.streak = 0;
  state.mistakes = 0;
  state.hintsLeft = HINTS_PER_SET;
  state.setScore = 0;
  state.message = {
    text: `Find ${base.diffCount} differences between the two paintings.`,
    kind: 'info',
    at: state.clock,
  };
  state.screen = 'playing';
  return state;
}

export function remaining(state) {
  return Math.max(0, state.diffs.length - state.found.length);
}

export function guess(state, panelX, panelY, panel = null) {
  if (state.screen !== 'playing') return { result: 'ignored' };

  // Test unfound differences first: a found marker can sit near a live one, and the live one is what
  // the player still needs. The second pass only tells us "already found".
  const unfound = state.diffs.filter((diff) => !state.foundIds.has(diff.id));
  const live = hitTestDifference(unfound, panelX, panelY);
  const hit = live ?? hitTestDifference(state.diffs, panelX, panelY);

  if (hit === null) {
    state.mistakes += 1;
    state.totalMistakes += 1;
    state.streak = 0;
    state.timer = Math.max(0, state.timer - SCORING.wrongTimePenalty);
    state.wrongMarks.push({ x: panelX, y: panelY, at: state.clock, panel });
    if (state.wrongMarks.length > 16) state.wrongMarks.shift();
    state.message = { text: 'Not a difference — look again.', kind: 'wrong', at: state.clock };
    state.events.push({ type: 'wrong' });
    if (state.timer <= 0) timeOut(state);
    return { result: 'wrong' };
  }

  if (state.foundIds.has(hit.id)) {
    state.message = { text: 'Already found — look for another.', kind: 'info', at: state.clock };
    return { result: 'already', diff: hit };
  }

  const points = SCORING.base + Math.min(state.streak, SCORING.streakMax) * SCORING.streakStep;
  state.found.push({ id: hit.id, at: state.clock });
  state.foundIds.add(hit.id);
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  state.score += points;
  state.setScore += points;
  state.totalFound += 1;
  state.message = { text: `Found: ${hit.label}`, kind: 'good', at: state.clock };
  state.events.push({ type: 'find' });

  if (state.found.length >= state.diffs.length) completeSet(state);
  return { result: 'correct', diff: hit, points };
}

export function useHint(state) {
  if (state.screen !== 'playing') return null;
  if (state.hintsLeft <= 0) {
    state.message = { text: 'No hints left in this room.', kind: 'info', at: state.clock };
    return null;
  }
  const target = state.diffs.find((diff) => !state.foundIds.has(diff.id));
  if (target === undefined) return null;

  state.hintsLeft -= 1;
  state.score = Math.max(0, state.score - SCORING.hintCost);
  state.setScore = Math.max(0, state.setScore - SCORING.hintCost);
  state.hint = {
    diffId: target.id,
    at: state.clock,
    until: state.clock + TIMING.hintDuration,
  };
  state.message = { text: `Hint: ${target.label}`, kind: 'hint', at: state.clock };
  state.events.push({ type: 'hint' });
  return target;
}

export function tick(state, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return state;
  state.clock += dt;
  if (state.screen !== 'playing') return state;

  const before = state.timer;
  state.timer = Math.max(0, before - dt);

  // A soft tick on each of the last ten whole seconds, so the pressure is audible before it is fatal.
  if (state.timer <= 10 && Math.floor(before) !== Math.floor(state.timer) && state.timer > 0) {
    state.events.push({ type: 'tick' });
  }
  if (state.timer <= 0) timeOut(state);
  return state;
}

export function completeSet(state) {
  const total = state.diffs.length;
  const bonus = Math.round(state.timer) * SCORING.timeBonusPerSecond;
  state.score += bonus;
  state.results.push({
    index: state.setIndex,
    name: state.scene.name,
    found: state.found.length,
    total,
    timeLeft: state.timer,
    bonus,
    score: state.score,
  });
  state.screen = 'set-complete';
  state.message = {
    text: `All ${total} found with ${formatTime(state.timer)} to spare!`,
    kind: 'good',
    at: state.clock,
  };
  state.events.push({ type: 'set-complete' });
}

function timeOut(state) {
  state.timer = 0;
  state.screen = 'time-out';
  state.message = {
    text: `Time's up — ${state.found.length} of ${state.diffs.length} found.`,
    kind: 'wrong',
    at: state.clock,
  };
  state.events.push({ type: 'time-out' });
}

export function nextSet(state) {
  if (state.screen !== 'set-complete') return state;
  if (state.setIndex + 1 < SCENES.length) {
    startSet(state, state.setIndex + 1, state.seed);
  } else {
    state.screen = 'final';
    state.grade = computeGrade(state.score);
    state.message = { text: 'All three rooms complete — the conservatory is yours.', kind: 'good', at: state.clock };
    state.events.push({ type: 'final' });
  }
  return state;
}

export function retrySet(state) {
  return startSet(state, state.setIndex, state.seed);
}

export function restartGame(state) {
  state.score = 0;
  state.results = [];
  state.totalFound = 0;
  state.totalMistakes = 0;
  state.bestStreak = 0;
  state.grade = null;
  return startSet(state, 0, state.seed);
}

export function pauseGame(state) {
  if (state.screen === 'playing') {
    state.screen = 'paused';
    state.message = { text: 'Paused — the clock is stopped.', kind: 'info', at: state.clock };
  }
  return state;
}

export function resumeGame(state) {
  if (state.screen === 'paused') {
    state.screen = 'playing';
    state.message = { text: 'Back to the paintings.', kind: 'info', at: state.clock };
  }
  return state;
}

export function togglePause(state) {
  if (state.screen === 'playing') return pauseGame(state);
  if (state.screen === 'paused') return resumeGame(state);
  return state;
}

export function accuracy(state) {
  const total = state.totalFound + state.totalMistakes;
  if (total === 0) return 1;
  return state.totalFound / total;
}

export function computeGrade(score) {
  for (const entry of SCORING.grades) {
    if (score >= entry.min) return entry.grade;
  }
  return 'C';
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

// The render loop drains this once a frame; audio turns the names into sound.
export function takeEvents(state) {
  if (state.events.length === 0) return [];
  return state.events.splice(0, state.events.length);
}

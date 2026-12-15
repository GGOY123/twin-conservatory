// Turns a scene into a pair: choose fair mutations for the right-hand panel, apply them, and answer
// "did the player click a difference?". Pure data work, so the tests can run it under node.

import { randRange, shuffle } from './random.js';

const MIN_OBJECT_SIZE = 34;
const MIN_SEPARATION = 72;
const SEPARATION_STEPS = [84, 72, 60, 48, 42];

const STRUCTURAL_TYPES = new Set(['shelf', 'table']);

const FLIPPABLE_TYPES = new Set([
  'cat',
  'teapot',
  'wateringCan',
  'cup',
  'boat',
  'fish',
  'bird',
  'butterfly',
  'telescope',
  'cactus',
  'clock',
  'frame',
  'sign',
  'globe',
  'chart',
  'bucket',
]);

const PATTERN_TYPES = new Set(['pot', 'rug', 'cushion', 'awning', 'teapot', 'sign']);
const COUNT_TYPES = new Set(['crate', 'basket', 'bookStack']);

const COLOR_NAMES = {
  '#4f8a5a': 'green',
  '#7fae6a': 'leaf green',
  '#5b8f4e': 'green',
  '#8cba6c': 'leaf green',
  '#4a7d52': 'deep green',
  '#78a862': 'leaf green',
  '#5f9458': 'green',
  '#93bf74': 'leaf green',
  '#c26a4a': 'terracotta',
  '#3f8f84': 'teal',
  '#6fa05a': 'leaf green',
  '#8a5a3c': 'walnut',
  '#f0e0c0': 'cream',
  '#b46b3a': 'copper',
  '#ffd98a': 'warm gold',
  '#f6ecd8': 'ivory',
  '#b8453c': 'crimson',
  '#e8d6b0': 'linen',
  '#e8b34a': 'honey',
  '#4a7fb5': 'blue',
  '#e0a23c': 'amber',
  '#7b5ea7': 'violet',
  '#d97a9a': 'rose',
  '#a85a3c': 'rust',
  '#c9a24a': 'brass',
  '#8a4b78': 'plum',
  '#b85c3f': 'clay',
  '#7a9a6a': 'sage',
  '#e2604c': 'coral',
  '#4a5560': 'slate',
  '#8fb7c9': 'sky blue',
  '#5c3a28': 'dark walnut',
  '#3a2a20': 'umber',
  '#2e3f66': 'navy',
  '#dfe7f2': 'moon white',
  '#f4e8b8': 'starlight',
  '#3a3a4a': 'charcoal',
  '#d98b2b': 'ginger',
  '#5b7f4a': 'moss',
};

const RECOLOR_OPTIONS = [
  { hex: '#3f8f84', name: 'teal' },
  { hex: '#b8453c', name: 'crimson' },
  { hex: '#4a7fb5', name: 'blue' },
  { hex: '#e0a23c', name: 'amber' },
  { hex: '#7b5ea7', name: 'violet' },
  { hex: '#4f8a5a', name: 'green' },
  { hex: '#d97a9a', name: 'rose' },
  { hex: '#e2604c', name: 'coral' },
  { hex: '#8a4b78', name: 'plum' },
  { hex: '#c9a24a', name: 'brass' },
  { hex: '#2e3f66', name: 'navy' },
  { hex: '#d98b2b', name: 'ginger' },
];

const ADD_POOLS = {
  greenhouse: [
    { type: 'butterfly', name: 'butterfly', size: 36, color: '#e0a23c', accent: '#b8453c', floating: true },
    { type: 'bird', name: 'little bird', size: 34, color: '#4a7fb5', accent: '#e0a23c', floating: true },
    { type: 'jar', name: 'glass jar', size: 36, color: '#4f8a5a', accent: '#e8d6b0' },
    { type: 'mushroom', name: 'mushroom', size: 34, color: '#b8453c', accent: '#f0e0c0' },
    { type: 'cup', name: 'teacup', size: 34, color: '#f0e0c0', accent: '#3f8f84' },
    { type: 'candle', name: 'candle', size: 34, color: '#f0e0c0', accent: '#e0a23c' },
    { type: 'shell', name: 'shell', size: 34, color: '#e8d6b0', accent: '#d97a9a' },
    { type: 'pot', name: 'tiny pot', size: 44, color: '#c26a4a', accent: '#4f8a5a' },
  ],
  harbor: [
    { type: 'fish', name: 'fish', size: 36, color: '#8fb7c9', accent: '#4a5560' },
    { type: 'bird', name: 'gull', size: 34, color: '#f0e0c0', accent: '#4a5560', floating: true },
    { type: 'star', name: 'starfish', size: 34, color: '#e2604c', accent: '#e0a23c' },
    { type: 'shell', name: 'shell', size: 34, color: '#e8d6b0', accent: '#d97a9a' },
    { type: 'jar', name: 'glass jar', size: 36, color: '#e8b34a', accent: '#e8d6b0' },
    { type: 'cup', name: 'enamel cup', size: 34, color: '#f0e0c0', accent: '#b8453c' },
    { type: 'candle', name: 'candle', size: 34, color: '#f0e0c0', accent: '#e0a23c' },
    { type: 'bucket', name: 'small bucket', size: 42, color: '#4a5560', accent: '#8fb7c9' },
  ],
  observatory: [
    { type: 'star', name: 'star', size: 36, color: '#f4e8b8', accent: '#e0a23c', floating: true },
    { type: 'candle', name: 'candle', size: 34, color: '#f0e0c0', accent: '#e0a23c' },
    { type: 'jar', name: 'glass jar', size: 36, color: '#4a7fb5', accent: '#e8d6b0' },
    { type: 'cup', name: 'teacup', size: 34, color: '#e8d6b0', accent: '#7b5ea7' },
    { type: 'shell', name: 'shell', size: 34, color: '#e8d6b0', accent: '#8fb7c9' },
    { type: 'butterfly', name: 'pale moth', size: 34, color: '#dfe7f2', accent: '#8a4b78', floating: true },
    { type: 'chart', name: 'loose chart', size: 48, color: '#e8d6b0', accent: '#8a4b78' },
    { type: 'bookStack', name: 'loose books', size: 48, color: '#3f8f84', accent: '#f0e0c0', count: 2 },
  ],
};

export function cloneScene(scene) {
  return JSON.parse(JSON.stringify(scene));
}

export function colorName(hex) {
  return COLOR_NAMES[String(hex).toLowerCase()] ?? 'a new colour';
}

function radiusFor(obj) {
  return Math.max(24, Math.min(44, obj.size * 0.5));
}

function centerDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function hexToRgb(hex) {
  const value = String(hex).replace('#', '');
  if (value.length !== 6) return null;
  const n = Number.parseInt(value, 16);
  if (!Number.isFinite(n)) return null;
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

function rgbToHsl({ r, g, b }) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s, l };
}

function hueDistance(a, b) {
  const one = hexToRgb(a);
  const two = hexToRgb(b);
  if (one === null || two === null) return 360;
  const ha = rgbToHsl(one);
  const hb = rgbToHsl(two);
  if (ha.s < 0.12 || hb.s < 0.12) return Math.abs(ha.l - hb.l) * 360;
  const raw = Math.abs(ha.h - hb.h);
  return Math.min(raw, 360 - raw);
}

function chooseRecolor(rng, current) {
  const options = RECOLOR_OPTIONS.filter((option) => option.hex.toLowerCase() !== String(current).toLowerCase());
  const strong = options.filter((option) => hueDistance(current, option.hex) >= 32);
  const pool = strong.length > 0 ? strong : options;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

function nextPattern(pattern) {
  if (pattern === 'stripes') return 'dots';
  if (pattern === 'dots') return 'checks';
  if (pattern === 'checks') return 'stripes';
  return 'dots';
}

function makeCandidate(kind, objects, x, y, mutation, label, points) {
  const main = objects[0];
  const radius = points === undefined ? radiusFor(main) : Math.max(radiusFor(objects[0]), radiusFor(objects[1]));
  // A swap's midpoint sits between two objects; the extra centre point keeps the stated centre clickable.
  const hitPoints = points === undefined
    ? [{ x, y, r: radius }]
    : [...points, { x, y, r: radius }];
  return {
    kind,
    objectIds: objects.map((obj) => obj.id),
    x,
    y,
    radius,
    points: hitPoints,
    mutation,
    label,
  };
}

function buildCandidates(scene, rng) {
  const candidates = [];
  const objects = scene.objects.filter((obj) => obj.size >= MIN_OBJECT_SIZE);

  for (const obj of objects) {
    if (obj.color) {
      const alt = chooseRecolor(rng, obj.color);
      candidates.push(makeCandidate(
        'recolor',
        [obj],
        obj.x,
        obj.y,
        { kind: 'recolor', objectId: obj.id, color: alt.hex },
        `the ${obj.name} turned ${alt.name}!`,
      ));
    }

    if (!STRUCTURAL_TYPES.has(obj.type)) {
      candidates.push(makeCandidate(
        'remove',
        [obj],
        obj.x,
        obj.y,
        { kind: 'remove', objectId: obj.id },
        `the ${obj.name} disappeared!`,
      ));
    }

    if (FLIPPABLE_TYPES.has(obj.type)) {
      candidates.push(makeCandidate(
        'flip',
        [obj],
        obj.x,
        obj.y,
        { kind: 'flip', objectId: obj.id, flipX: !obj.flipX },
        `the ${obj.name} flipped!`,
      ));
    }

    if (obj.pattern && PATTERN_TYPES.has(obj.type)) {
      const pattern = nextPattern(obj.pattern);
      candidates.push(makeCandidate(
        'pattern',
        [obj],
        obj.x,
        obj.y,
        { kind: 'pattern', objectId: obj.id, pattern },
        `the ${obj.name}'s pattern changed!`,
      ));
    }

    if (COUNT_TYPES.has(obj.type) && Number.isInteger(obj.count) && obj.count >= 2) {
      const count = obj.count > 2 ? obj.count - 1 : obj.count + 1;
      const grew = count > obj.count;
      candidates.push(makeCandidate(
        'count',
        [obj],
        obj.x,
        obj.y,
        { kind: 'count', objectId: obj.id, count },
        `the ${obj.name} ${grew ? 'gained' : 'lost'} one!`,
      ));
    }

    if (!STRUCTURAL_TYPES.has(obj.type) && obj.size >= 44) {
      const scale = rng() < 0.5 ? 1.35 : 0.72;
      candidates.push(makeCandidate(
        'resize',
        [obj],
        obj.x,
        obj.y,
        { kind: 'resize', objectId: obj.id, scale },
        `the ${obj.name} ${scale > 1 ? 'grew' : 'shrank'}!`,
      ));
    }
  }

  // A colour swap touches two objects, so only nearby pairs keep one readable hotspot.
  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];
      if (!a.color || !b.color) continue;
      if (a.color.toLowerCase() === b.color.toLowerCase()) continue;
      if (STRUCTURAL_TYPES.has(a.type) || STRUCTURAL_TYPES.has(b.type)) continue;
      if (centerDistance(a, b) > 128) continue;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      const radius = centerDistance(a, b) / 2 + Math.max(radiusFor(a), radiusFor(b));
      candidates.push(makeCandidate(
        'swap',
        [a, b],
        x,
        y,
        { kind: 'swap', objectIds: [a.id, b.id] },
        `the ${a.name} and ${b.name} swapped colours!`,
        [
          { x: a.x, y: a.y, r: radiusFor(a) },
          { x: b.x, y: b.y, r: radiusFor(b) },
        ],
      ));
    }
  }

  // Additions are sampled into open air/floor, so the new object is not buried inside another one.
  const pool = ADD_POOLS[scene.setting] ?? ADD_POOLS.greenhouse;
  for (let attempt = 0; attempt < 18; attempt++) {
    const template = pool[Math.floor(rng() * pool.length) % pool.length];
    const spot = findAddSpot(scene, template, rng);
    if (spot === null) continue;
    const added = {
      ...template,
      id: `add-${attempt}-${Math.floor(rng() * 100000)}`,
      x: Math.round(spot.x),
      y: Math.round(spot.y),
      name: template.name,
    };
    delete added.floating;
    candidates.push(makeCandidate(
      'add',
      [added],
      added.x,
      added.y,
      { kind: 'add', object: added },
      `a ${added.name} appeared!`,
    ));
  }

  return candidates;
}

function findAddSpot(scene, template, rng) {
  for (let tries = 0; tries < 70; tries++) {
    const x = randRange(rng, 38, 562);
    const y = template.floating ? randRange(rng, 66, 310) : randRange(rng, 350, 482);
    let clear = true;
    for (const obj of scene.objects) {
      const minGap = (template.size + obj.size) * 0.24 + 10;
      if (centerDistance({ x, y }, obj) < minGap) {
        clear = false;
        break;
      }
    }
    if (clear) return { x, y };
  }
  return null;
}

function selectCandidates(candidates, count, minSeparation) {
  const accepted = [];
  const used = new Set();
  for (const candidate of candidates) {
    if (accepted.length >= count) break;
    if (candidate.objectIds.some((id) => used.has(id))) continue;
    const clash = accepted.some((other) => centerDistance(candidate, other) < minSeparation);
    if (clash) continue;
    accepted.push(candidate);
    for (const id of candidate.objectIds) used.add(id);
  }
  return accepted;
}

export function chooseDifferences(scene, count, rng) {
  const candidates = shuffle(rng, buildCandidates(scene, rng));
  for (const separation of SEPARATION_STEPS) {
    const accepted = selectCandidates(candidates, count, separation);
    if (accepted.length === count) {
      return accepted.map((diff, index) => ({ ...diff, id: `diff-${index}` }));
    }
  }
  // The scene data is dense enough that this should never fire; throwing beats a short round.
  throw new Error(`chooseDifferences: could only place fewer than ${count} fair differences`);
}

export function applyMutation(scene, diff) {
  const mutation = diff.mutation;
  if (mutation.kind === 'add') {
    scene.objects.push({ ...mutation.object });
    return scene;
  }
  if (mutation.kind === 'remove') {
    scene.objects = scene.objects.filter((obj) => obj.id !== mutation.objectId);
    return scene;
  }
  if (mutation.kind === 'swap') {
    const [firstId, secondId] = mutation.objectIds;
    const first = scene.objects.find((obj) => obj.id === firstId);
    const second = scene.objects.find((obj) => obj.id === secondId);
    if (first !== undefined && second !== undefined) {
      const color = first.color;
      first.color = second.color;
      second.color = color;
    }
    return scene;
  }
  const object = scene.objects.find((obj) => obj.id === mutation.objectId);
  if (object === undefined) return scene;
  if (mutation.kind === 'recolor') object.color = mutation.color;
  else if (mutation.kind === 'flip') object.flipX = mutation.flipX;
  else if (mutation.kind === 'pattern') object.pattern = mutation.pattern;
  else if (mutation.kind === 'count') object.count = mutation.count;
  else if (mutation.kind === 'resize') object.scale = mutation.scale;
  return scene;
}

export function buildRightScene(scene, diffs) {
  const right = cloneScene(scene);
  for (const diff of diffs) applyMutation(right, diff);
  return right;
}

export function hitTestDifference(diffs, x, y) {
  // Prefer the closest ring, not the first one: two generous hit areas may touch, but the marker the
  // player aimed at is the one whose centre is nearest.
  let best = null;
  let bestScore = Infinity;
  for (const diff of diffs) {
    for (const point of diff.points ?? [{ x: diff.x, y: diff.y, r: diff.radius }]) {
      const distance = Math.hypot(x - point.x, y - point.y);
      if (distance > point.r) continue;
      const score = distance / Math.max(1, point.r);
      if (score < bestScore) {
        best = diff;
        bestScore = score;
      }
    }
  }
  return best;
}

export function mutationChangesObject(scene, diff) {
  const before = cloneScene(scene);
  const after = cloneScene(scene);
  applyMutation(after, diff);
  if (diff.mutation.kind === 'add') return after.objects.length === before.objects.length + 1;
  if (diff.mutation.kind === 'remove') return after.objects.length === before.objects.length - 1;
  for (const id of diff.objectIds) {
    const one = before.objects.find((obj) => obj.id === id);
    const two = after.objects.find((obj) => obj.id === id);
    if (one === undefined || two === undefined) return false;
    if (JSON.stringify(one) === JSON.stringify(two)) return false;
  }
  return true;
}

export const DIFFERENCE_LIMITS = {
  minObjectSize: MIN_OBJECT_SIZE,
  minSeparation: MIN_SEPARATION,
};

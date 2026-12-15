// Everything the player sees that is not a painted object: the HUD bar, the timer, the panel frames,
// the found markers, the hint ring, the keyboard crosshair, the bottom strip and every overlay. The
// scene itself is painted by painter.js between drawBack() and drawFront(), so the markers can sit on
// top of the paintings while the frames and counters stay above them.

import {
  BOTTOM_HEIGHT,
  BOTTOM_Y,
  FONT,
  HUD_HEIGHT,
  PALETTE,
  PANEL_FRAME,
  PANEL_HEIGHT,
  PANEL_RADIUS,
  PANEL_WIDTH,
  PANEL_X,
  PANEL_Y,
  TIMER_BAR_HEIGHT,
  TIMER_STRIP_HEIGHT,
  TIMING,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { SCENES } from './scene-data.js';
import { accuracy, formatTime, remaining } from './game-state.js';

const TAU = Math.PI * 2;
const PANELS = PANEL_X.map((x, index) => ({
  x,
  y: PANEL_Y,
  w: PANEL_WIDTH,
  h: PANEL_HEIGHT,
  label: index === 0 ? 'A' : 'B',
}));

// Shared hit rectangles. The overlays draw from these and input.js tests against them, so a button
// cannot look one size and be clickable at another.
export const BUTTONS = {
  hint: { x: 1148, y: 18, w: 108, h: 48 },
  start: { x: 540, y: 480, w: 200, h: 56 },
  resume: { x: 540, y: 386, w: 200, h: 52 },
  restart: { x: 540, y: 452, w: 200, h: 44 },
  next: { x: 520, y: 430, w: 240, h: 56 },
  retry: { x: 520, y: 378, w: 240, h: 54 },
  again: { x: 540, y: 480, w: 200, h: 56 },
};

export function buttonRects(state) {
  const rects = [];
  if (state.screen === 'playing') {
    rects.push({ id: 'hint', action: 'hint', label: 'Hint', ...BUTTONS.hint, disabled: state.hintsLeft <= 0 });
  } else if (state.screen === 'paused') {
    rects.push({ id: 'hint', action: 'hint', label: 'Hint', ...BUTTONS.hint, disabled: true });
  }
  if (state.screen === 'title') rects.push({ id: 'start', action: 'start', label: 'Begin', ...BUTTONS.start });
  if (state.screen === 'paused') {
    rects.push({ id: 'resume', action: 'resume', label: 'Resume', ...BUTTONS.resume });
    rects.push({ id: 'restart', action: 'restart', label: 'Restart run', ...BUTTONS.restart, secondary: true });
  }
  if (state.screen === 'set-complete') rects.push({ id: 'next', action: 'next', label: 'Next set', ...BUTTONS.next });
  if (state.screen === 'time-out') rects.push({ id: 'retry', action: 'retry', label: 'Retry set', ...BUTTONS.retry });
  if (state.screen === 'final') rects.push({ id: 'again', action: 'again', label: 'Play again', ...BUTTONS.again });
  return rects;
}

// ---------------------------------------------------------------- small shape and text helpers

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, fill) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeRoundRect(ctx, x, y, w, h, r, stroke, width) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function linear(ctx, x0, y0, x1, y1, stops) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function radial(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const gradient = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function label(ctx, text, x, y, options = {}) {
  const {
    size = 16,
    family = FONT.sans,
    weight = '400',
    color = PALETTE.paper,
    align = 'left',
    baseline = 'alphabetic',
    alpha = 1,
    spacing = 0,
  } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawButton(ctx, rect, text, options = {}) {
  const { primary = true, disabled = false, secondary = false, size = 18 } = options;
  ctx.save();
  ctx.globalAlpha = disabled ? 0.45 : 1;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  const fill = primary
    ? linear(ctx, rect.x, rect.y, rect.x, rect.y + rect.h, [
      [0, '#ffe3a0'],
      [0.45, PALETTE.gold],
      [1, '#d7a33c'],
    ])
    : linear(ctx, rect.x, rect.y, rect.x, rect.y + rect.h, [
      [0, secondary ? '#3a2c22' : '#2c221b'],
      [1, '#1b1410'],
    ]);
  fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, fill);
  ctx.restore();

  strokeRoundRect(
    ctx,
    rect.x,
    rect.y,
    rect.w,
    rect.h,
    12,
    primary ? 'rgba(255, 246, 214, 0.75)' : 'rgba(244, 201, 93, 0.38)',
    1.5,
  );
  label(ctx, text, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, {
    size,
    weight: '700',
    color: primary ? '#241a0d' : PALETTE.paper,
    align: 'center',
    baseline: 'middle',
    alpha: disabled ? 0.6 : 1,
  });
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const p = t - 1;
  return 1 + c3 * p * p * p + c1 * p * p;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function timerColor(state) {
  if (state.timer <= 15) return '#e2564d';
  if (state.timer < 60) return '#e0a23c';
  return PALETTE.gold;
}

function timerAlpha(state) {
  if (state.timer > 15) return 1;
  return 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(state.clock * (TAU / TIMING.redPulse)));
}

function pips(ctx, found, total, centerX, y) {
  if (total <= 0) return;
  const gap = 8;
  const size = 10;
  const width = total * size + (total - 1) * gap;
  let x = centerX - width / 2 + size / 2;
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, TAU);
    if (i < found) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fill();
      ctx.strokeStyle = 'rgba(60, 40, 12, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(246, 236, 216, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    x += size + gap;
  }
}

// ---------------------------------------------------------------- background, HUD, timer, panels

export function drawBack(ctx, state) {
  // The room behind the paintings: a warm dark wall with two soft lamps over the panels.
  ctx.fillStyle = linear(ctx, 0, 0, 0, VIEW_HEIGHT, [
    [0, '#2a211b'],
    [0.55, '#1a1512'],
    [1, '#100d0b'],
  ]);
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  for (const panel of PANELS) {
    ctx.fillStyle = radial(ctx, panel.x + panel.w / 2, panel.y + panel.h * 0.35, 30, panel.x + panel.w / 2, panel.y + panel.h * 0.35, panel.w * 0.8, [
      [0, 'rgba(244, 201, 93, 0.07)'],
      [1, 'rgba(244, 201, 93, 0)'],
    ]);
    ctx.fillRect(panel.x - 40, panel.y - 40, panel.w + 80, panel.h + 80);
  }

  drawHudBar(ctx, state);
  drawTimerStrip(ctx, state);
  drawPanelBeds(ctx);
}

function drawHudBar(ctx, state) {
  ctx.fillStyle = linear(ctx, 0, 0, 0, HUD_HEIGHT, [
    [0, PALETTE.hudTop],
    [1, PALETTE.hudBottom],
  ]);
  ctx.fillRect(0, 0, VIEW_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = 'rgba(244, 201, 93, 0.35)';
  ctx.fillRect(0, HUD_HEIGHT - 1, VIEW_WIDTH, 1);

  label(ctx, 'THE TWIN CONSERVATORY', 24, 31, {
    size: 13,
    weight: '700',
    color: PALETTE.cream,
    spacing: 2.4,
    alpha: 0.92,
  });
  const scene = SCENES[state.setIndex] ?? SCENES[0];
  label(ctx, `${scene.name} · ${scene.setLabel}`, 24, 53, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.62)',
  });

  const left = remaining(state);
  label(ctx, `${left} to find`, VIEW_WIDTH / 2, 51, {
    size: 44,
    family: FONT.display,
    weight: '700',
    color: left === 0 ? PALETTE.gold : PALETTE.cream,
    align: 'center',
  });
  pips(ctx, state.found.length, state.diffs.length, VIEW_WIDTH / 2, 70);

  label(ctx, 'SCORE', 1120, 26, {
    size: 10,
    weight: '700',
    color: 'rgba(246, 236, 216, 0.45)',
    align: 'right',
    spacing: 2,
  });
  label(ctx, String(state.score), 1120, 54, {
    size: 26,
    family: FONT.mono,
    weight: '700',
    color: PALETTE.gold,
    align: 'right',
  });
  const streakText = state.streak > 0 ? `streak x${state.streak}` : 'no streak';
  label(ctx, streakText, 1120, 72, {
    size: 12,
    color: state.streak > 1 ? '#ffd98a' : 'rgba(246, 236, 216, 0.5)',
    align: 'right',
  });

  // Hint button, drawn from the same rect input tests against.
  const hintRect = BUTTONS.hint;
  const disabled = state.hintsLeft <= 0 || state.screen !== 'playing';
  drawButton(ctx, hintRect, 'Hint', { primary: false, disabled, size: 16 });
  ctx.beginPath();
  ctx.arc(hintRect.x + hintRect.w - 18, hintRect.y + 15, 11, 0, TAU);
  ctx.fillStyle = disabled ? 'rgba(244, 201, 93, 0.22)' : PALETTE.gold;
  ctx.fill();
  label(ctx, String(state.hintsLeft), hintRect.x + hintRect.w - 18, hintRect.y + 16, {
    size: 12,
    weight: '700',
    color: disabled ? 'rgba(36, 26, 13, 0.7)' : '#241a0d',
    align: 'center',
    baseline: 'middle',
  });
}

function drawTimerStrip(ctx, state) {
  const top = HUD_HEIGHT;
  ctx.fillStyle = linear(ctx, 0, top, 0, top + TIMER_STRIP_HEIGHT, [
    [0, 'rgba(10, 8, 7, 0.72)'],
    [1, 'rgba(18, 14, 11, 0.9)'],
  ]);
  ctx.fillRect(0, top, VIEW_WIDTH, TIMER_STRIP_HEIGHT);
  ctx.fillStyle = 'rgba(244, 201, 93, 0.18)';
  ctx.fillRect(0, top, VIEW_WIDTH, 1);

  const barX = 24;
  const barY = top + 14;
  const barW = 1080;
  const radius = TIMER_BAR_HEIGHT / 2;
  fillRoundRect(ctx, barX, barY, barW, TIMER_BAR_HEIGHT, radius, 'rgba(255, 255, 255, 0.08)');

  const ratio = state.timeLimit > 0 ? clamp01(state.timer / state.timeLimit) : 0;
  const color = timerColor(state);
  const alpha = timerAlpha(state);
  if (ratio > 0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    fillRoundRect(ctx, barX, barY, Math.max(TIMER_BAR_HEIGHT, barW * ratio), TIMER_BAR_HEIGHT, radius, linear(ctx, barX, 0, barX + barW, 0, [
      [0, color],
      [1, color === PALETTE.gold ? '#ffe3a0' : color],
    ]));
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  label(ctx, formatTime(state.timer), 1256, top + 27, {
    size: 22,
    family: FONT.mono,
    weight: '700',
    color,
    align: 'right',
  });
  ctx.restore();
}

function drawPanelBeds(ctx) {
  for (const panel of PANELS) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    fillRoundRect(
      ctx,
      panel.x - 6,
      panel.y - 6,
      panel.w + 12,
      panel.h + 12,
      PANEL_RADIUS + 4,
      '#171210',
    );
    ctx.restore();
    fillRoundRect(ctx, panel.x, panel.y, panel.w, panel.h, PANEL_RADIUS, '#100d0b');
  }
}

// ---------------------------------------------------------------- markers, hint, crosshair, strip

export function drawFront(ctx, state, cursor = null) {
  for (const panel of PANELS) drawPanelFrame(ctx, panel);
  drawFoundMarkers(ctx, state);
  drawHintRing(ctx, state);
  drawWrongMarks(ctx, state);
  drawCursor(ctx, state, cursor);
  drawBottomStrip(ctx, state);
  drawOverlay(ctx, state);
}

function drawPanelFrame(ctx, panel) {
  strokeRoundRect(
    ctx,
    panel.x + PANEL_FRAME / 2,
    panel.y + PANEL_FRAME / 2,
    panel.w - PANEL_FRAME,
    panel.h - PANEL_FRAME,
    PANEL_RADIUS - 2,
    PALETTE.panelFrame,
    PANEL_FRAME,
  );
  strokeRoundRect(
    ctx,
    panel.x + 8,
    panel.y + 8,
    panel.w - 16,
    panel.h - 16,
    PANEL_RADIUS - 5,
    'rgba(244, 201, 93, 0.16)',
    1,
  );

  ctx.beginPath();
  ctx.arc(panel.x + 25, panel.y + 25, 15, 0, TAU);
  ctx.fillStyle = 'rgba(14, 11, 9, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 201, 93, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  label(ctx, panel.label, panel.x + 25, panel.y + 26, {
    size: 13,
    weight: '700',
    color: PALETTE.cream,
    align: 'center',
    baseline: 'middle',
  });
}

function markerPoints(diff) {
  return diff.points ?? [{ x: diff.x, y: diff.y, r: diff.radius }];
}

function foundMarkerRadius(diff) {
  // One marker per found difference, sized from the diff itself and capped so a swap or a count
  // difference cannot draw a ring big enough to read as a second marker.
  return Math.min(27, Math.max(15, diff.radius * 0.55));
}

function drawFoundMarkers(ctx, state) {
  for (const found of state.found) {
    const diff = state.diffs.find((entry) => entry.id === found.id);
    if (diff === undefined) continue;
    const progress = clamp01((state.clock - found.at) / TIMING.markerPop);
    if (progress <= 0) continue;
    const scale = Math.max(0.05, easeOutBack(progress));
    const radius = foundMarkerRadius(diff);
    for (const panel of PANELS) {
      drawMarker(ctx, panel.x + diff.x, panel.y + diff.y, radius, scale, progress);
    }
  }
}

function drawMarker(ctx, cx, cy, radius, scale, progress) {
  const outer = radius * scale;
  const alpha = 0.9 * clamp01(progress * 2);

  ctx.save();
  ctx.globalAlpha = alpha * 0.55;
  ctx.fillStyle = radial(ctx, cx, cy, outer * 0.2, cx, cy, outer * 1.9, [
    [0, 'rgba(244, 201, 93, 0.35)'],
    [1, 'rgba(244, 201, 93, 0)'],
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 1.9, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#8a5c14';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 0.72, 0, TAU);
  ctx.stroke();

  // The tick inside the double ring.
  const tick = outer * 0.52;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, outer * 0.17);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - tick * 0.62, cy + tick * 0.02);
  ctx.lineTo(cx - tick * 0.1, cy + tick * 0.52);
  ctx.lineTo(cx + tick * 0.7, cy - tick * 0.56);
  ctx.stroke();
  ctx.restore();
}

function drawHintRing(ctx, state) {
  if (state.hint === null) return;
  if (state.clock > state.hint.until) return;
  const diff = state.diffs.find((entry) => entry.id === state.hint.diffId);
  if (diff === undefined) return;

  const pulse = 0.5 + 0.5 * Math.sin(state.clock * 6);
  for (const panel of PANELS) {
    for (const point of markerPoints(diff)) {
      const radius = Math.min(44, Math.max(22, point.r * 0.95) + pulse * 4);
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.35 * pulse;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -state.clock * 22;
      ctx.beginPath();
      ctx.arc(panel.x + point.x, panel.y + point.y, radius, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.16 + 0.1 * pulse;
      ctx.fillStyle = 'rgba(255, 233, 168, 0.5)';
      ctx.beginPath();
      ctx.arc(panel.x + point.x, panel.y + point.y, radius, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawWrongMarks(ctx, state) {
  for (const mark of state.wrongMarks) {
    const age = state.clock - mark.at;
    if (age < 0 || age > 1.6) continue;
    const t = clamp01(age / TIMING.wrongRipple);
    const alpha = 1 - clamp01(t);
    const panels = Number.isInteger(mark.panel) ? [PANELS[mark.panel]] : PANELS;
    for (const panel of panels) {
      if (panel === undefined) continue;
      const cx = panel.x + mark.x;
      const cy = panel.y + mark.y;
      const radius = 14 + 30 * t;
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = '#e2564d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.stroke();
      const arm = 9 + 7 * t;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - arm, cy - arm);
      ctx.lineTo(cx + arm, cy + arm);
      ctx.moveTo(cx + arm, cy - arm);
      ctx.lineTo(cx - arm, cy + arm);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawCursor(ctx, state, cursor) {
  if (cursor === null || cursor === undefined || !cursor.active) return;
  if (state.screen !== 'playing' && state.screen !== 'paused') return;
  const panel = PANELS[cursor.panel] ?? PANELS[0];
  const cx = panel.x + cursor.x;
  const cy = panel.y + cursor.y;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(10, 8, 6, 0.65)';
  ctx.lineWidth = 5;
  crosshairPath(ctx, cx, cy);
  ctx.stroke();
  ctx.strokeStyle = '#fff4d6';
  ctx.lineWidth = 2;
  crosshairPath(ctx, cx, cy);
  ctx.stroke();
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function crosshairPath(ctx, cx, cy) {
  const inner = 5;
  const outer = 14;
  ctx.beginPath();
  ctx.moveTo(cx - outer, cy);
  ctx.lineTo(cx - inner, cy);
  ctx.moveTo(cx + inner, cy);
  ctx.lineTo(cx + outer, cy);
  ctx.moveTo(cx, cy - outer);
  ctx.lineTo(cx, cy - inner);
  ctx.moveTo(cx, cy + inner);
  ctx.lineTo(cx, cy + outer);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, TAU);
  ctx.stroke();
}

function messageColor(kind) {
  if (kind === 'good') return PALETTE.gold;
  if (kind === 'wrong') return '#e88a82';
  if (kind === 'hint') return '#ffe9a8';
  return 'rgba(246, 236, 216, 0.82)';
}

function drawBottomStrip(ctx, state) {
  ctx.fillStyle = linear(ctx, 0, BOTTOM_Y, 0, BOTTOM_Y + BOTTOM_HEIGHT, [
    [0, '#191310'],
    [1, '#0e0b09'],
  ]);
  ctx.fillRect(0, BOTTOM_Y, VIEW_WIDTH, BOTTOM_HEIGHT);
  ctx.fillStyle = 'rgba(244, 201, 93, 0.28)';
  ctx.fillRect(0, BOTTOM_Y, VIEW_WIDTH, 1);

  label(ctx, 'Click a difference  ·  Arrows / WASD move  ·  Tab switches panel  ·  Enter guesses', 24, BOTTOM_Y + 24, {
    size: 13,
    color: 'rgba(246, 236, 216, 0.58)',
  });
  label(ctx, 'H hint  ·  P pause  ·  R restart  ·  M mute', 24, BOTTOM_Y + 44, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.4)',
  });

  label(ctx, `Mistakes ${state.mistakes}`, 1256, BOTTOM_Y + 24, {
    size: 13,
    color: state.mistakes === 0 ? 'rgba(246, 236, 216, 0.58)' : '#e88a82',
    align: 'right',
  });
  label(ctx, `${state.found.length} of ${state.diffs.length} found`, 1256, BOTTOM_Y + 44, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.4)',
    align: 'right',
  });

  const message = state.message;
  const age = state.clock - message.at;
  const alpha = age > TIMING.messageHold ? 0.55 : 1;
  // Baseline stays above 706 so descenders are not clipped by the 720px canvas edge.
  label(ctx, message.text, 24, BOTTOM_Y + 62, {
    size: 16,
    family: FONT.display,
    weight: '600',
    color: messageColor(message.kind),
    alpha,
  });
}

// ---------------------------------------------------------------- overlays

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(9, 7, 6, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function card(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 20;
  fillRoundRect(ctx, x, y, w, h, 22, linear(ctx, 0, y, 0, y + h, [
    [0, '#271f19'],
    [0.6, '#1c1612'],
    [1, '#15100d'],
  ]));
  ctx.restore();
  strokeRoundRect(ctx, x, y, w, h, 22, 'rgba(244, 201, 93, 0.42)', 2);
  strokeRoundRect(ctx, x + 7, y + 7, w - 14, h - 14, 17, 'rgba(244, 201, 93, 0.12)', 1);
}

function eyebrow(ctx, text, x, y) {
  label(ctx, text, x, y, {
    size: 11,
    weight: '700',
    color: 'rgba(244, 201, 93, 0.75)',
    align: 'center',
    spacing: 3,
  });
}

function drawOverlay(ctx, state) {
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'paused') drawPause(ctx, state);
  else if (state.screen === 'set-complete') drawSetComplete(ctx, state);
  else if (state.screen === 'time-out') drawTimeOut(ctx, state);
  else if (state.screen === 'final') drawFinal(ctx, state);
}

function drawTitle(ctx, state) {
  dim(ctx, 0.55);
  // A translucent column rather than an opaque card, so the dimmed dawn pair still reads behind it.
  ctx.save();
  ctx.globalAlpha = 0.82;
  card(ctx, 300, 90, 680, 540);
  ctx.restore();

  eyebrow(ctx, 'MAKE.FUN · SPOT THE DIFFERENCE', VIEW_WIDTH / 2, 130);
  label(ctx, 'The Twin Conservatory', VIEW_WIDTH / 2, 188, {
    size: 52,
    family: FONT.display,
    weight: '700',
    color: PALETTE.cream,
    align: 'center',
  });
  label(ctx, 'Three painted rooms. One twin of each, subtly changed.', VIEW_WIDTH / 2, 220, {
    size: 17,
    color: 'rgba(246, 236, 216, 0.72)',
    align: 'center',
  });
  ctx.fillStyle = 'rgba(244, 201, 93, 0.35)';
  ctx.fillRect(500, 240, 280, 1);

  const howTo = [
    'Two paintings hang side by side. Click the spot that differs in either one.',
    'Find every difference before the light fades. A wrong guess costs five seconds.',
    'Three hints per room. Chain finds for a streak bonus; speed earns the rest.',
  ];
  howTo.forEach((line, index) => {
    label(ctx, line, VIEW_WIDTH / 2, 280 + index * 26, {
      size: 16,
      color: 'rgba(246, 236, 216, 0.84)',
      align: 'center',
    });
  });

  eyebrow(ctx, 'THREE ROOMS', VIEW_WIDTH / 2, 366);
  SCENES.forEach((scene, index) => {
    const dotColors = ['#8fce9a', '#e0a23c', '#8fb7c9'];
    ctx.beginPath();
    ctx.arc(392, 386 + index * 28, 4, 0, TAU);
    ctx.fillStyle = dotColors[index] ?? PALETTE.gold;
    ctx.fill();
    label(ctx, `${index + 1}. ${scene.name} — ${scene.diffCount} differences`, 410, 390 + index * 28, {
      size: 15,
      color: 'rgba(246, 236, 216, 0.82)',
    });
  });

  drawButton(ctx, BUTTONS.start, 'Begin', { size: 20 });
  label(ctx, 'Press Enter or click Begin', VIEW_WIDTH / 2, 562, {
    size: 13,
    color: 'rgba(246, 236, 216, 0.55)',
    align: 'center',
  });
  label(ctx, `Seed ${state.seed} · every pair is reproducible`, VIEW_WIDTH / 2, 596, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.36)',
    align: 'center',
  });
}

function drawPause(ctx, state) {
  dim(ctx, 0.55);
  card(ctx, 400, 190, 480, 380);

  label(ctx, 'Paused', VIEW_WIDTH / 2, 246, {
    size: 44,
    family: FONT.display,
    weight: '700',
    color: PALETTE.cream,
    align: 'center',
  });
  label(ctx, 'The clock is stopped.', VIEW_WIDTH / 2, 274, {
    size: 15,
    color: 'rgba(246, 236, 216, 0.62)',
    align: 'center',
  });

  const lines = [
    'Arrows or WASD move the crosshair',
    'Tab switches panel · Enter guesses',
    'H hint · R restart · M mute',
  ];
  lines.forEach((line, index) => {
    label(ctx, line, VIEW_WIDTH / 2, 310 + index * 24, {
      size: 14,
      color: 'rgba(246, 236, 216, 0.78)',
      align: 'center',
    });
  });

  drawButton(ctx, BUTTONS.resume, 'Resume', { size: 18 });
  drawButton(ctx, BUTTONS.restart, 'Restart run', { primary: false, secondary: true, size: 14 });
  label(ctx, 'Press P or Enter to resume', VIEW_WIDTH / 2, 524, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.45)',
    align: 'center',
  });
}

function drawSetComplete(ctx, state) {
  dim(ctx, 0.5);
  card(ctx, 320, 140, 640, 400);
  const last = state.results[state.results.length - 1];
  const total = last?.total ?? state.diffs.length;
  const found = last?.found ?? state.found.length;
  const bonus = last?.bonus ?? 0;
  const timeLeft = last?.timeLeft ?? state.timer;
  const isLast = state.setIndex + 1 >= SCENES.length;

  eyebrow(ctx, 'SET COMPLETE', VIEW_WIDTH / 2, 178);
  label(ctx, state.scene.name, VIEW_WIDTH / 2, 218, {
    size: 36,
    family: FONT.display,
    weight: '700',
    color: PALETTE.cream,
    align: 'center',
  });
  label(ctx, `Found ${found} of ${total}`, VIEW_WIDTH / 2, 264, {
    size: 20,
    color: PALETTE.gold,
    align: 'center',
  });
  label(ctx, `Time left ${formatTime(timeLeft)} · time bonus +${bonus}`, VIEW_WIDTH / 2, 296, {
    size: 15,
    color: 'rgba(246, 236, 216, 0.72)',
    align: 'center',
  });
  label(ctx, `Score ${state.score}`, VIEW_WIDTH / 2, 342, {
    size: 32,
    family: FONT.mono,
    weight: '700',
    color: PALETTE.cream,
    align: 'center',
  });
  label(ctx, `Accuracy ${Math.round(accuracy(state) * 100)}% · best streak x${state.bestStreak}`, VIEW_WIDTH / 2, 372, {
    size: 14,
    color: 'rgba(246, 236, 216, 0.55)',
    align: 'center',
  });

  drawButton(ctx, BUTTONS.next, isLast ? 'See results' : 'Next set', { size: 18 });
  label(ctx, isLast ? 'Press Enter for the results' : 'Press Enter for the next room', VIEW_WIDTH / 2, 512, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.45)',
    align: 'center',
  });
}

function drawTimeOut(ctx, state) {
  dim(ctx, 0.55);
  card(ctx, 360, 190, 560, 320);

  label(ctx, "Time's up", VIEW_WIDTH / 2, 252, {
    size: 44,
    family: FONT.display,
    weight: '700',
    color: '#f0b0a6',
    align: 'center',
  });
  label(ctx, `You found ${state.found.length} of ${state.diffs.length} differences.`, VIEW_WIDTH / 2, 292, {
    size: 17,
    color: 'rgba(246, 236, 216, 0.82)',
    align: 'center',
  });
  label(ctx, 'The room will look the same next time — the differences are seeded.', VIEW_WIDTH / 2, 320, {
    size: 13,
    color: 'rgba(246, 236, 216, 0.5)',
    align: 'center',
  });

  drawButton(ctx, BUTTONS.retry, 'Retry set', { size: 18 });
  label(ctx, 'Press Enter to retry the set', VIEW_WIDTH / 2, 462, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.45)',
    align: 'center',
  });
}

function gradeColor(grade) {
  if (grade === 'S') return '#f4c95d';
  if (grade === 'A') return '#8fce9a';
  if (grade === 'B') return '#e0a23c';
  return '#d98a82';
}

function drawFinal(ctx, state) {
  dim(ctx, 0.62);
  card(ctx, 290, 100, 700, 470);
  const grade = state.grade ?? 'C';
  const color = gradeColor(grade);

  eyebrow(ctx, 'THE CONSERVATORY IS YOURS', VIEW_WIDTH / 2, 138);
  label(ctx, 'All three rooms complete', VIEW_WIDTH / 2, 176, {
    size: 34,
    family: FONT.display,
    weight: '700',
    color: PALETTE.cream,
    align: 'center',
  });

  label(ctx, 'TOTAL SCORE', 350, 214, {
    size: 10,
    weight: '700',
    color: 'rgba(246, 236, 216, 0.45)',
    spacing: 2,
  });
  label(ctx, String(state.score), 350, 258, {
    size: 44,
    family: FONT.mono,
    weight: '700',
    color: PALETTE.gold,
  });

  if (state.results.length === 0) {
    label(ctx, 'No rooms completed.', 350, 306, {
      size: 14,
      color: 'rgba(246, 236, 216, 0.6)',
    });
  } else {
    state.results.forEach((result, index) => {
      label(ctx, `${index + 1}. ${result.name} — ${result.found}/${result.total} · ${result.score} pts`, 350, 304 + index * 28, {
        size: 14,
        color: 'rgba(246, 236, 216, 0.78)',
      });
    });
  }

  label(ctx, `Accuracy ${Math.round(accuracy(state) * 100)}% · best streak x${state.bestStreak}`, 350, 400, {
    size: 13,
    color: 'rgba(246, 236, 216, 0.55)',
  });

  // Grade seal on the right.
  label(ctx, 'GRADE', 830, 224, {
    size: 10,
    weight: '700',
    color: 'rgba(246, 236, 216, 0.45)',
    align: 'center',
    spacing: 2,
  });
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(830, 318, 80, 0, TAU);
  ctx.fillStyle = radial(ctx, 810, 296, 10, 830, 318, 80, [
    [0, 'rgba(244, 201, 93, 0.22)'],
    [1, 'rgba(30, 22, 16, 0.9)'],
  ]);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(830, 318, 80, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(830, 318, 69, 0, TAU);
  ctx.strokeStyle = 'rgba(244, 201, 93, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  label(ctx, grade, 830, 320, {
    size: 100,
    family: FONT.display,
    weight: '700',
    color,
    align: 'center',
    baseline: 'middle',
  });

  drawButton(ctx, BUTTONS.again, 'Play again', { size: 18 });
  label(ctx, 'Press Enter to play again', VIEW_WIDTH / 2, 556, {
    size: 12,
    color: 'rgba(246, 236, 216, 0.45)',
    align: 'center',
  });
}

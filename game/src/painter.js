// The illustrator. Every object type gets layered shapes, gradients, shadows and small highlights so
// the pair reads as a painted room rather than coloured blocks. Pure canvas 2D, no images, no fonts
// beyond the platform's own.

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- small colour and shape helpers

function hexToRgb(hex) {
  const value = String(hex).replace('#', '');
  if (value.length !== 6) return { r: 0, g: 0, b: 0 };
  const n = Number.parseInt(value, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function mix(a, b, amount) {
  const one = hexToRgb(a);
  const two = hexToRgb(b);
  return rgbToHex({
    r: one.r + (two.r - one.r) * amount,
    g: one.g + (two.g - one.g) * amount,
    b: one.b + (two.b - one.b) * amount,
  });
}

function lighten(color, amount) {
  return mix(color, '#ffffff', amount);
}

function darken(color, amount) {
  return mix(color, '#000000', amount);
}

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

function fillEllipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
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

function shadow(ctx, x, y, rx, ry, alpha = 0.2) {
  fillEllipse(ctx, x, y, rx, ry, `rgba(24, 15, 10, ${alpha})`);
}

function glow(ctx, x, y, radius, color, alpha = 0.5) {
  const gradient = radial(ctx, x, y, 0, x, y, radius, [
    [0, color],
    [0.45, `${color}88`],
    [1, `${color}00`],
  ]);
  fillEllipse(ctx, x, y, radius, radius, gradient);
}

function withObject(ctx, obj, draw) {
  ctx.save();
  ctx.translate(obj.x, obj.y);
  const scale = obj.scale ?? 1;
  if (scale !== 1) ctx.scale(scale, scale);
  if (obj.rotation) ctx.rotate(obj.rotation);
  if (obj.flipX) ctx.scale(-1, 1);
  draw();
  ctx.restore();
}

function drawPatternOverlay(ctx, x, y, w, h, radius, pattern, accent, alpha = 0.9) {
  if (!pattern || pattern === 'plain') return;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;

  if (pattern === 'stripes') {
    const band = Math.max(7, w / 11);
    for (let i = -h; i < w + h; i += band * 2) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + band, y);
      ctx.lineTo(x + i + band - h, y + h);
      ctx.lineTo(x + i - h, y + h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'dots') {
    const step = Math.max(11, w / 8);
    for (let row = y + step * 0.5; row < y + h; row += step) {
      for (let col = x + step * 0.5; col < x + w; col += step) {
        ctx.beginPath();
        ctx.arc(col, row, Math.max(1.6, step * 0.13), 0, TAU);
        ctx.fill();
      }
    }
  } else if (pattern === 'checks') {
    const step = Math.max(10, w / 7);
    for (let row = y; row < y + h; row += step) {
      for (let col = x; col < x + w; col += step) {
        if ((Math.round((row - y) / step) + Math.round((col - x) / step)) % 2 === 0) continue;
        ctx.fillRect(col, row, step, step);
      }
    }
  } else {
    ctx.lineWidth = 2;
    for (let row = y + 8; row < y + h; row += 14) {
      ctx.beginPath();
      for (let col = x; col <= x + w; col += 4) {
        const yy = row + Math.sin((col - x) / 12) * 3;
        if (col === x) ctx.moveTo(col, yy);
        else ctx.lineTo(col, yy);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- panel backgrounds

function drawGreenhouseBackdrop(ctx, scene) {
  const p = scene.palette;
  ctx.fillStyle = linear(ctx, 0, 0, 0, 520, [
    [0, p.skyTop],
    [0.32, p.skyMid],
    [0.58, p.skyBottom],
    [1, p.floorDark],
  ]);
  ctx.fillRect(0, 0, 600, 520);

  // Soft dawn haze behind the glass.
  ctx.fillStyle = radial(ctx, 190, 110, 10, 190, 110, 330, [
    [0, 'rgba(255, 246, 210, 0.55)'],
    [1, 'rgba(255, 246, 210, 0)'],
  ]);
  ctx.fillRect(0, 0, 600, 520);

  // Distant foliage, painted in loose overlapping arcs.
  ctx.fillStyle = 'rgba(73, 112, 70, 0.42)';
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 68;
    const y = 318 + Math.sin(i * 1.7) * 12;
    ctx.beginPath();
    ctx.ellipse(x, y, 44, 30, 0, 0, TAU);
    ctx.fill();
  }

  // Glass roof: diagonal panes and a warm sun edge.
  ctx.strokeStyle = p.glassLine;
  ctx.lineWidth = 2;
  for (let i = -180; i < 780; i += 52) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 150, 158);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 150, 0);
    ctx.lineTo(i, 158);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 158);
  ctx.lineTo(600, 158);
  ctx.stroke();

  // Back wall mullions.
  ctx.strokeStyle = 'rgba(92, 84, 62, 0.40)';
  ctx.lineWidth = 3;
  for (let x = 40; x < 600; x += 78) {
    ctx.beginPath();
    ctx.moveTo(x, 158);
    ctx.lineTo(x, 356);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 240);
  ctx.lineTo(600, 240);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 318);
  ctx.lineTo(600, 318);
  ctx.stroke();

  // Terracotta floor with perspective joints.
  ctx.fillStyle = linear(ctx, 0, 340, 0, 520, [
    [0, p.floor],
    [0.55, p.floorLight],
    [1, p.floorDark],
  ]);
  ctx.fillRect(0, 340, 600, 180);
  ctx.strokeStyle = 'rgba(92, 48, 30, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = 348 + i * i * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(600, y);
    ctx.stroke();
  }
  for (let i = -4; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(300 + i * 42, 340);
    ctx.lineTo(300 + i * 96, 520);
    ctx.stroke();
  }

  // Sunbeams.
  ctx.fillStyle = p.beam;
  for (const [x, width] of [[92, 90], [272, 70], [438, 110]]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + width, 0);
    ctx.lineTo(x + width * 2.1, 500);
    ctx.lineTo(x + width * 0.4, 500);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHarborBackdrop(ctx, scene) {
  const p = scene.palette;
  ctx.fillStyle = linear(ctx, 0, 0, 0, 300, [
    [0, p.skyTop],
    [0.55, p.skyMid],
    [1, p.skyBottom],
  ]);
  ctx.fillRect(0, 0, 600, 520);

  // The low sun and its reflections.
  glow(ctx, 462, 142, 94, '#ffd08a', 0.55);
  fillEllipse(ctx, 462, 142, 34, 34, p.sun);
  fillEllipse(ctx, 452, 132, 12, 9, 'rgba(255, 255, 240, 0.55)');

  // Clouds, slightly violet at dusk.
  ctx.fillStyle = 'rgba(255, 212, 170, 0.30)';
  for (const [x, y, s] of [[90, 108, 46], [180, 92, 30], [300, 120, 54], [390, 86, 26], [540, 104, 36]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.34, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + s * 0.45, y - 6, s * 0.55, s * 0.28, 0, 0, TAU);
    ctx.fill();
  }

  // Distant harbour silhouettes: masts, roofs and gulls.
  ctx.fillStyle = 'rgba(48, 52, 72, 0.55)';
  for (let i = 0; i < 8; i++) {
    const x = 34 + i * 78;
    ctx.fillRect(x, 214 - (i % 3) * 8, 22, 34 + (i % 3) * 8);
    ctx.beginPath();
    ctx.moveTo(x + 11, 196 - (i % 3) * 8);
    ctx.lineTo(x + 20, 214 - (i % 3) * 8);
    ctx.lineTo(x + 2, 214 - (i % 3) * 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(48, 52, 72, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = 70 + i * 118;
    ctx.beginPath();
    ctx.moveTo(x, 224);
    ctx.lineTo(x, 158 + (i % 2) * 14);
    ctx.stroke();
  }

  // Water.
  ctx.fillStyle = linear(ctx, 0, 246, 0, 392, [
    [0, p.water],
    [0.6, p.waterLight],
    [1, p.water],
  ]);
  ctx.fillRect(0, 246, 600, 146);
  ctx.fillStyle = 'rgba(255, 206, 140, 0.20)';
  for (let i = 0; i < 22; i++) {
    const y = 252 + i * 6.3;
    const w = 26 + Math.sin(i * 1.9) * 24;
    ctx.fillRect(430 - w / 2, y, w, 2);
  }
  ctx.strokeStyle = 'rgba(220, 246, 255, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const y = 252 + i * 7.8;
    const x = 20 + ((i * 71) % 480);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34 + (i % 4) * 12, y);
    ctx.stroke();
  }

  // Boardwalk with staggered planks.
  ctx.fillStyle = linear(ctx, 0, 390, 0, 520, [
    [0, p.boardwalk],
    [1, p.boardwalkDark],
  ]);
  ctx.fillRect(0, 390, 600, 130);
  ctx.strokeStyle = 'rgba(52, 30, 18, 0.55)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 6; row++) {
    const y = 394 + row * 21;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(600, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 46;
    for (let x = offset; x < 600; x += 92) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y + 21);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255, 210, 150, 0.08)';
  ctx.fillRect(0, 390, 600, 10);
}

function drawObservatoryBackdrop(ctx, scene) {
  const p = scene.palette;
  ctx.fillStyle = linear(ctx, 0, 0, 0, 520, [
    [0, p.skyTop],
    [0.42, p.skyMid],
    [0.72, p.skyBottom],
    [1, p.floorDark],
  ]);
  ctx.fillRect(0, 0, 600, 520);

  // A deterministic star field: the same seed-independent sky on every load.
  let seed = 0x1f2e3d4c;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i++) {
    const x = next() * 600;
    const y = next() * 330;
    const r = 0.5 + next() * 1.5;
    ctx.fillStyle = `rgba(235, 240, 255, ${0.25 + next() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  // Moon.
  glow(ctx, 474, 108, 84, '#cfe0ff', 0.42);
  fillEllipse(ctx, 474, 108, 32, 32, p.moon);
  ctx.fillStyle = 'rgba(150, 168, 198, 0.35)';
  for (const [x, y, r] of [[466, 100, 5], [484, 118, 7], [462, 122, 3]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  // Dome ribs frame a slit of sky in the middle.
  ctx.fillStyle = 'rgba(24, 32, 54, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 330);
  ctx.quadraticCurveTo(150, 250, 210, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(600, 0);
  ctx.lineTo(600, 330);
  ctx.quadraticCurveTo(450, 250, 390, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 112, 152, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const x = 30 + i * 28;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(112 + i * 8, 262 - i * 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(600 - x, 0);
    ctx.lineTo(488 - i * 8, 262 - i * 12);
    ctx.stroke();
  }

  // Wooden floor with warm candlelight pooling on it.
  ctx.fillStyle = linear(ctx, 0, 360, 0, 520, [
    [0, p.floor],
    [0.55, p.floorLight],
    [1, p.floorDark],
  ]);
  ctx.fillRect(0, 360, 600, 160);
  ctx.strokeStyle = 'rgba(28, 16, 12, 0.55)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 6; row++) {
    const y = 364 + row * 26;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(600, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 58;
    for (let x = offset; x < 600; x += 118) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5, y + 26);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255, 198, 110, 0.07)';
  ctx.beginPath();
  ctx.ellipse(320, 432, 210, 64, 0, 0, TAU);
  ctx.fill();
}

export function drawPanelBackground(ctx, scene) {
  ctx.save();
  if (scene.setting === 'harbor') drawHarborBackdrop(ctx, scene);
  else if (scene.setting === 'observatory') drawObservatoryBackdrop(ctx, scene);
  else drawGreenhouseBackdrop(ctx, scene);
  ctx.restore();
}

// ---------------------------------------------------------------- object painters

function potBody(ctx, w, h, color, pattern, accent) {
  const top = -h * 0.06;
  const bottom = h * 0.42;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, top);
  ctx.lineTo(w * 0.36, top);
  ctx.lineTo(w * 0.28, bottom - 6);
  ctx.quadraticCurveTo(0, bottom + 8, -w * 0.28, bottom - 6);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.36, top, w * 0.36, bottom, [
    [0, lighten(color, 0.22)],
    [0.42, color],
    [1, darken(color, 0.32)],
  ]);
  ctx.fill();

  // Pattern is clipped to the same pot silhouette so it follows the taper.
  if (pattern) {
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, -w * 0.4, top, w * 0.8, bottom - top, 4, pattern, accent, 0.75);
    ctx.restore();
  }

  // Rim, soil and a quiet highlight.
  fillRoundRect(ctx, -w * 0.42, top - h * 0.07, w * 0.84, h * 0.11, 4, linear(ctx, 0, top, 0, top + h * 0.1, [
    [0, lighten(color, 0.32)],
    [1, darken(color, 0.18)],
  ]));
  fillEllipse(ctx, 0, top - h * 0.015, w * 0.32, h * 0.035, '#3a271c');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.19, top + h * 0.14, w * 0.07, h * 0.13, -0.2, 0, TAU);
  ctx.fill();
}

function leaf(ctx, x, y, angle, length, width, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.45, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.45, width, 0, 0);
  ctx.fillStyle = linear(ctx, 0, 0, length, 0, [
    [0, darken(color, 0.18)],
    [0.55, color],
    [1, lighten(color, 0.22)],
  ]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 40, 20, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(length * 0.86, 0);
  ctx.stroke();
  ctx.restore();
}

function drawPot(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.16;
  shadow(ctx, 0, h * 0.44, w * 0.36, w * 0.09, 0.22);
  const foliage = obj.accent || '#4f8a5a';
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i - 2) * 0.52 + Math.sin(i * 2.1) * 0.08;
    const length = w * (0.42 + (i % 3) * 0.08);
    ctx.strokeStyle = darken(foliage, 0.18);
    ctx.lineWidth = Math.max(2, w * 0.035);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.05);
    ctx.quadraticCurveTo(Math.cos(angle) * length * 0.5, -h * 0.38, Math.cos(angle) * length, -h * 0.46 + Math.sin(angle) * 8);
    ctx.stroke();
    leaf(ctx, Math.cos(angle) * length * 0.55, -h * 0.3, angle + 0.4, length * 0.55, length * 0.22, foliage);
    leaf(ctx, Math.cos(angle) * length * 0.8, -h * 0.4, angle - 0.4, length * 0.48, length * 0.2, lighten(foliage, 0.1));
  }
  if (obj.size > 70) {
    fillEllipse(ctx, -w * 0.12, -h * 0.48, w * 0.09, w * 0.09, lighten(obj.accent || '#4f8a5a', 0.25));
    fillEllipse(ctx, w * 0.16, -h * 0.44, w * 0.07, w * 0.07, lighten(obj.accent || '#4f8a5a', 0.35));
  }
  potBody(ctx, w, h, obj.color, obj.pattern, obj.accent);
}

function drawFern(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.3;
  shadow(ctx, 0, h * 0.42, w * 0.38, w * 0.1, 0.22);
  const green = obj.accent || '#4f8a5a';
  for (let i = 0; i < 8; i++) {
    const angle = -Math.PI / 2 + (i - 3.5) * 0.36;
    const length = w * (0.5 + (i % 3) * 0.12);
    const tipX = Math.cos(angle) * length;
    const tipY = -h * 0.16 + Math.sin(angle) * length * 0.8;
    ctx.strokeStyle = darken(green, 0.15);
    ctx.lineWidth = Math.max(1.5, w * 0.018);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.08);
    ctx.quadraticCurveTo(tipX * 0.4, -h * 0.38, tipX, tipY);
    ctx.stroke();
    for (let k = 1; k < 7; k++) {
      const t = k / 7;
      const x = tipX * t;
      const y = -h * 0.08 + (tipY + h * 0.08) * t;
      leaf(ctx, x, y, angle + (k % 2 === 0 ? 0.9 : -0.9), w * 0.16, w * 0.06, k % 2 === 0 ? green : lighten(green, 0.12));
    }
  }
  potBody(ctx, w * 0.82, h * 0.62, obj.color, obj.pattern, obj.accent);
}

function drawCactus(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.2;
  shadow(ctx, 0, h * 0.42, w * 0.3, w * 0.08, 0.2);
  const body = obj.color || '#3f8f84';
  const stemW = w * 0.2;
  fillRoundRect(ctx, -stemW / 2, -h * 0.42, stemW, h * 0.5, stemW / 2, linear(ctx, -stemW / 2, 0, stemW / 2, 0, [
    [0, darken(body, 0.22)],
    [0.45, lighten(body, 0.2)],
    [1, darken(body, 0.3)],
  ]));
  fillRoundRect(ctx, -w * 0.3, -h * 0.18, w * 0.26, h * 0.14, w * 0.09, darken(body, 0.05));
  fillRoundRect(ctx, -w * 0.33, -h * 0.32, w * 0.1, h * 0.2, w * 0.05, darken(body, 0.05));
  fillRoundRect(ctx, w * 0.08, -h * 0.26, w * 0.24, h * 0.12, w * 0.08, darken(body, 0.08));
  fillRoundRect(ctx, w * 0.22, -h * 0.38, w * 0.09, h * 0.2, w * 0.045, darken(body, 0.08));

  ctx.strokeStyle = 'rgba(20, 50, 40, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const x = -w * 0.16 + (i % 4) * w * 0.1;
    const y = -h * 0.36 + Math.floor(i / 4) * h * 0.12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (i % 2 === 0 ? 4 : -4), y - 3);
    ctx.stroke();
  }
  fillEllipse(ctx, 0, -h * 0.44, w * 0.11, w * 0.07, obj.accent || '#d97a9a');
  fillEllipse(ctx, 0, -h * 0.455, w * 0.05, w * 0.035, lighten(obj.accent || '#d97a9a', 0.4));
  potBody(ctx, w * 0.78, h * 0.56, '#b85c3f', obj.pattern, obj.accent);
}

function drawHangingPlant(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.45;
  ctx.strokeStyle = '#6b5138';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.5);
  ctx.lineTo(0, -h * 0.18);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.22, -h * 0.02);
  ctx.quadraticCurveTo(-w * 0.15, -h * 0.2, 0, -h * 0.18);
  ctx.quadraticCurveTo(w * 0.15, -h * 0.2, w * 0.22, -h * 0.02);
  ctx.stroke();
  const green = obj.accent || '#4f8a5a';
  for (const direction of [-1, 1]) {
    for (let i = 1; i <= 4; i++) {
      const x = direction * w * (0.12 + i * 0.08);
      const y = h * (0.05 + i * 0.11);
      ctx.strokeStyle = darken(green, 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.05);
      ctx.quadraticCurveTo(x * 0.4, y * 0.4, x, y);
      ctx.stroke();
      leaf(ctx, x, y, direction > 0 ? 0.4 : Math.PI - 0.4, w * 0.16, w * 0.06, i % 2 === 0 ? green : lighten(green, 0.12));
    }
  }
  potBody(ctx, w * 0.62, h * 0.52, obj.color, obj.pattern, obj.accent);
}

function drawVine(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.6;
  const green = obj.accent || '#7fae6a';
  for (let s = 0; s < 3; s++) {
    const x0 = -w * 0.3 + s * w * 0.3;
    const sway = Math.sin(s * 2.4) * w * 0.12;
    ctx.strokeStyle = darken(obj.color, 0.15);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, -h * 0.5);
    ctx.bezierCurveTo(x0 + sway, -h * 0.1, x0 - sway, h * 0.2, x0 + sway * 0.5, h * 0.5);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const t = (i + 1) / 6;
      const x = x0 + Math.sin(t * Math.PI * 2 + s) * w * 0.1;
      const y = -h * 0.5 + h * t;
      leaf(ctx, x, y, i % 2 === 0 ? 0.5 : Math.PI - 0.5, w * 0.18, w * 0.07, i % 2 === 0 ? green : obj.color);
    }
  }
}

function drawCat(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.15;
  shadow(ctx, 0, h * 0.46, w * 0.38, w * 0.09, 0.24);
  const fur = obj.color;
  const stripe = obj.accent || darken(fur, 0.25);

  // Tail curls behind the body.
  ctx.strokeStyle = darken(fur, 0.12);
  ctx.lineWidth = w * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.2, h * 0.25);
  ctx.bezierCurveTo(w * 0.5, h * 0.34, w * 0.52, h * 0.05, w * 0.34, h * 0.02);
  ctx.stroke();
  ctx.lineCap = 'butt';

  fillEllipse(ctx, 0, h * 0.2, w * 0.3, h * 0.3, linear(ctx, 0, h * 0.02, 0, h * 0.48, [
    [0, lighten(fur, 0.2)],
    [0.55, fur],
    [1, darken(fur, 0.28)],
  ]));
  fillEllipse(ctx, 0, -h * 0.2, w * 0.23, h * 0.19, linear(ctx, 0, -h * 0.36, 0, -h * 0.04, [
    [0, lighten(fur, 0.24)],
    [1, fur],
  ]));

  // Ears.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.1, -h * 0.33);
    ctx.lineTo(side * w * 0.23, -h * 0.48);
    ctx.lineTo(side * w * 0.24, -h * 0.26);
    ctx.closePath();
    ctx.fillStyle = fur;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(side * w * 0.13, -h * 0.32);
    ctx.lineTo(side * w * 0.2, -h * 0.43);
    ctx.lineTo(side * w * 0.2, -h * 0.29);
    ctx.closePath();
    ctx.fillStyle = lighten(stripe, 0.25);
    ctx.fill();
  }

  // Stripes.
  ctx.strokeStyle = stripe;
  ctx.lineWidth = Math.max(2, w * 0.035);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-w * 0.06, -h * 0.26 + i * h * 0.07, w * 0.16, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, h * 0.06 + i * h * 0.1);
    ctx.quadraticCurveTo(0, h * 0.13 + i * h * 0.1, w * 0.22, h * 0.04 + i * h * 0.1);
    ctx.stroke();
  }

  // Face.
  fillEllipse(ctx, -w * 0.08, -h * 0.22, w * 0.045, h * 0.045, '#2a2622');
  fillEllipse(ctx, w * 0.08, -h * 0.22, w * 0.045, h * 0.045, '#2a2622');
  fillEllipse(ctx, -w * 0.07, -h * 0.235, w * 0.016, h * 0.016, '#f6ecd8');
  fillEllipse(ctx, w * 0.09, -h * 0.235, w * 0.016, h * 0.016, '#f6ecd8');
  ctx.fillStyle = '#b8453c';
  ctx.beginPath();
  ctx.moveTo(-w * 0.025, -h * 0.14);
  ctx.lineTo(w * 0.025, -h * 0.14);
  ctx.lineTo(0, -h * 0.11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 15, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.11);
  ctx.lineTo(-w * 0.03, -h * 0.08);
  ctx.moveTo(0, -h * 0.11);
  ctx.lineTo(w * 0.03, -h * 0.08);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 20, 15, 0.35)';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(side * w * 0.04, -h * 0.1);
      ctx.lineTo(side * w * 0.23, -h * (0.13 + i * 0.035));
      ctx.stroke();
    }
  }
  fillEllipse(ctx, -w * 0.16, h * 0.44, w * 0.09, h * 0.035, lighten(fur, 0.12));
  fillEllipse(ctx, w * 0.16, h * 0.44, w * 0.09, h * 0.035, lighten(fur, 0.12));
}

function drawLantern(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.3;
  const light = obj.accent || '#ffd98a';
  glow(ctx, 0, -h * 0.05, w * 0.9, light, 0.5);
  ctx.strokeStyle = darken(obj.color, 0.2);
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.beginPath();
  ctx.arc(0, -h * 0.38, w * 0.18, Math.PI, 0);
  ctx.stroke();

  fillRoundRect(ctx, -w * 0.24, -h * 0.32, w * 0.48, h * 0.1, 3, linear(ctx, 0, -h * 0.32, 0, -h * 0.22, [
    [0, lighten(obj.color, 0.2)],
    [1, darken(obj.color, 0.2)],
  ]));
  fillRoundRect(ctx, -w * 0.2, -h * 0.22, w * 0.4, h * 0.5, 5, linear(ctx, -w * 0.2, 0, w * 0.2, 0, [
    [0, 'rgba(255, 246, 200, 0.55)'],
    [0.5, light],
    [1, 'rgba(255, 246, 200, 0.55)'],
  ]));
  // Flame.
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.12);
  ctx.quadraticCurveTo(w * 0.11, h * 0.02, 0, h * 0.09);
  ctx.quadraticCurveTo(-w * 0.11, h * 0.02, 0, -h * 0.12);
  ctx.fillStyle = '#fff2b0';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.04);
  ctx.quadraticCurveTo(w * 0.05, h * 0.02, 0, h * 0.05);
  ctx.quadraticCurveTo(-w * 0.05, h * 0.02, 0, -h * 0.04);
  ctx.fillStyle = '#e08a2a';
  ctx.fill();

  // Frame bars.
  ctx.strokeStyle = darken(obj.color, 0.18);
  ctx.lineWidth = Math.max(1.5, w * 0.035);
  for (const x of [-w * 0.2, 0, w * 0.2]) {
    ctx.beginPath();
    ctx.moveTo(x, -h * 0.22);
    ctx.lineTo(x, h * 0.28);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, h * 0.06);
  ctx.lineTo(w * 0.2, h * 0.06);
  ctx.stroke();
  fillRoundRect(ctx, -w * 0.28, h * 0.27, w * 0.56, h * 0.08, 3, linear(ctx, 0, h * 0.27, 0, h * 0.35, [
    [0, lighten(obj.color, 0.2)],
    [1, darken(obj.color, 0.25)],
  ]));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(-w * 0.16, -h * 0.2, w * 0.03, h * 0.42);
}

function drawTeapot(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.92;
  shadow(ctx, 0, h * 0.42, w * 0.34, w * 0.08, 0.22);
  const body = obj.color;
  // Handle.
  ctx.strokeStyle = darken(body, 0.12);
  ctx.lineWidth = Math.max(3, w * 0.07);
  ctx.beginPath();
  ctx.arc(w * 0.34, 0, w * 0.18, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  // Spout.
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h * 0.02);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.1, -w * 0.46, -h * 0.28);
  ctx.quadraticCurveTo(-w * 0.38, -h * 0.22, -w * 0.32, -h * 0.14);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.5, 0, -w * 0.28, 0, [
    [0, lighten(body, 0.22)],
    [1, body],
  ]);
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.34, h * 0.34, 0, 0, TAU);
  ctx.fillStyle = linear(ctx, 0, -h * 0.34, 0, h * 0.34, [
    [0, lighten(body, 0.28)],
    [0.45, body],
    [1, darken(body, 0.3)],
  ]);
  ctx.fill();
  if (obj.pattern) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.34, h * 0.34, 0, 0, TAU);
    ctx.clip();
    drawPatternOverlay(ctx, -w * 0.34, -h * 0.34, w * 0.68, h * 0.68, 0, obj.pattern, obj.accent, 0.55);
    ctx.restore();
  }
  // Lid and knob.
  fillEllipse(ctx, 0, -h * 0.33, w * 0.24, h * 0.07, darken(body, 0.12));
  fillEllipse(ctx, 0, -h * 0.36, w * 0.24, h * 0.07, lighten(body, 0.16));
  fillEllipse(ctx, 0, -h * 0.43, w * 0.055, h * 0.055, obj.accent || '#f0e0c0');
  // Highlight and accent band.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.15, -h * 0.12, w * 0.07, h * 0.13, -0.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = obj.accent || '#f0e0c0';
  ctx.lineWidth = Math.max(1.5, w * 0.025);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.31, h * 0.29, 0, 0.25, Math.PI - 0.25);
  ctx.stroke();
}

function drawCup(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.82;
  shadow(ctx, 0, h * 0.36, w * 0.36, w * 0.06, 0.2);
  fillEllipse(ctx, 0, h * 0.22, w * 0.46, h * 0.12, linear(ctx, 0, h * 0.1, 0, h * 0.34, [
    [0, lighten(obj.color, 0.2)],
    [1, darken(obj.color, 0.2)],
  ]));
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.14);
  ctx.lineTo(w * 0.3, -h * 0.14);
  ctx.lineTo(w * 0.22, h * 0.2);
  ctx.quadraticCurveTo(0, h * 0.3, -w * 0.22, h * 0.2);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.3, 0, w * 0.3, 0, [
    [0, lighten(obj.color, 0.22)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.24)],
  ]);
  ctx.fill();
  ctx.strokeStyle = darken(obj.color, 0.15);
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.beginPath();
  ctx.arc(w * 0.3, 0, w * 0.12, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  fillEllipse(ctx, 0, -h * 0.14, w * 0.3, h * 0.07, obj.accent || '#3f8f84');
  ctx.strokeStyle = obj.accent || '#3f8f84';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h * 0.03);
  ctx.lineTo(w * 0.28, -h * 0.03);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  for (const x of [-w * 0.12, w * 0.1]) {
    ctx.beginPath();
    ctx.moveTo(x, -h * 0.42);
    ctx.bezierCurveTo(x - w * 0.08, -h * 0.55, x + w * 0.08, -h * 0.6, x, -h * 0.74);
    ctx.stroke();
  }
}

function drawBookStack(ctx, obj) {
  const w = obj.size;
  const count = Math.max(1, obj.count ?? 3);
  const bookH = w * 0.2;
  const h = count * bookH + w * 0.1;
  shadow(ctx, 0, h * 0.44, w * 0.42, w * 0.07, 0.2);
  const colors = [obj.color, obj.accent, lighten(obj.color, 0.22), darken(obj.accent, 0.12), '#3f8f84'];
  for (let i = 0; i < count; i++) {
    const y = h * 0.34 - i * bookH;
    const offset = (i % 2 === 0 ? -1 : 1) * w * 0.04;
    const bookColor = colors[i % colors.length];
    fillRoundRect(ctx, -w * 0.44 + offset, y - bookH, w * 0.88, bookH, 3, linear(ctx, -w * 0.44, 0, w * 0.44, 0, [
      [0, lighten(bookColor, 0.16)],
      [1, darken(bookColor, 0.22)],
    ]));
    ctx.fillStyle = 'rgba(255, 248, 225, 0.8)';
    ctx.fillRect(-w * 0.38 + offset, y - bookH * 0.55, w * 0.76, bookH * 0.22);
    ctx.fillStyle = darken(bookColor, 0.3);
    ctx.fillRect(-w * 0.32 + offset, y - bookH * 0.82, w * 0.18, bookH * 0.14);
    ctx.fillRect(w * 0.16 + offset, y - bookH * 0.82, w * 0.16, bookH * 0.14);
  }
}

function drawJar(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.2;
  shadow(ctx, 0, h * 0.46, w * 0.32, w * 0.07, 0.2);
  fillRoundRect(ctx, -w * 0.32, -h * 0.28, w * 0.64, h * 0.68, w * 0.16, 'rgba(230, 244, 240, 0.55)');
  // Contents.
  ctx.save();
  roundRectPath(ctx, -w * 0.3, -h * 0.16, w * 0.6, h * 0.54, w * 0.13);
  ctx.clip();
  ctx.fillStyle = linear(ctx, 0, -h * 0.16, 0, h * 0.38, [
    [0, lighten(obj.color, 0.16)],
    [1, darken(obj.color, 0.2)],
  ]);
  ctx.fillRect(-w * 0.3, -h * 0.16, w * 0.6, h * 0.54);
  for (let i = 0; i < 6; i++) {
    fillEllipse(ctx, -w * 0.18 + (i % 3) * w * 0.17, -h * 0.04 + Math.floor(i / 3) * h * 0.16, w * 0.065, h * 0.05, lighten(obj.color, 0.28));
  }
  ctx.restore();
  // Lid and label.
  fillRoundRect(ctx, -w * 0.35, -h * 0.36, w * 0.7, h * 0.12, 4, linear(ctx, 0, -h * 0.36, 0, -h * 0.24, [
    [0, lighten(obj.accent || '#c9a24a', 0.2)],
    [1, darken(obj.accent || '#c9a24a', 0.25)],
  ]));
  fillRoundRect(ctx, -w * 0.2, h * 0.04, w * 0.4, h * 0.2, 2, '#f6ecd8');
  ctx.strokeStyle = 'rgba(90, 70, 50, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.14, h * 0.11);
  ctx.lineTo(w * 0.14, h * 0.11);
  ctx.moveTo(-w * 0.14, h * 0.17);
  ctx.lineTo(w * 0.08, h * 0.17);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(-w * 0.26, -h * 0.2, w * 0.05, h * 0.46);
}

function drawClock(ctx, obj) {
  const w = obj.size;
  const r = w / 2;
  shadow(ctx, 0, r * 0.9, r * 0.72, r * 0.12, 0.18);
  fillEllipse(ctx, 0, 0, r, r, linear(ctx, 0, -r, 0, r, [
    [0, lighten(obj.color, 0.25)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.3)],
  ]));
  fillEllipse(ctx, 0, 0, r * 0.82, r * 0.82, obj.accent || '#f6ecd8');
  ctx.strokeStyle = 'rgba(80, 60, 40, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TAU;
    const long = i % 3 === 0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * (long ? 0.58 : 0.66), Math.sin(angle) * r * (long ? 0.58 : 0.66));
    ctx.lineTo(Math.cos(angle) * r * 0.72, Math.sin(angle) * r * 0.72);
    ctx.stroke();
  }
  ctx.strokeStyle = darken(obj.color, 0.45);
  ctx.lineWidth = Math.max(2, w * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(-Math.PI * 0.33) * r * 0.42, Math.sin(-Math.PI * 0.33) * r * 0.42);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(Math.PI * 0.08) * r * 0.58, Math.sin(Math.PI * 0.08) * r * 0.58);
  ctx.stroke();
  ctx.lineCap = 'butt';
  fillEllipse(ctx, 0, 0, r * 0.06, r * 0.06, darken(obj.color, 0.5));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.4, -r * 0.42, r * 0.2, r * 0.1, -0.7, 0, TAU);
  ctx.fill();
}

function drawRug(ctx, obj) {
  const w = obj.size;
  const rx = w / 2;
  const ry = w * 0.17;
  shadow(ctx, 0, ry * 0.55, rx * 0.9, ry * 0.55, 0.18);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = linear(ctx, 0, -ry, 0, ry, [
    [0, lighten(obj.color, 0.16)],
    [0.55, obj.color],
    [1, darken(obj.color, 0.3)],
  ]);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.94, ry * 0.88, 0, 0, TAU);
  ctx.clip();
  drawPatternOverlay(ctx, -rx, -ry, rx * 2, ry * 2, 0, obj.pattern, obj.accent, 0.45);
  ctx.restore();
  ctx.strokeStyle = obj.accent;
  ctx.lineWidth = Math.max(1.5, w * 0.012);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.94, ry * 0.88, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.8, ry * 0.72, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = darken(obj.color, 0.3);
  for (let i = -7; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(i * rx * 0.12, ry * 0.82);
    ctx.lineTo(i * rx * 0.12 - 3, ry * 1.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * rx * 0.12, -ry * 0.82);
    ctx.lineTo(i * rx * 0.12 - 3, -ry * 1.05);
    ctx.stroke();
  }
}

function drawWateringCan(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.9;
  shadow(ctx, 0, h * 0.42, w * 0.34, w * 0.08, 0.22);
  fillRoundRect(ctx, -w * 0.32, -h * 0.18, w * 0.58, h * 0.56, w * 0.12, linear(ctx, 0, -h * 0.18, 0, h * 0.38, [
    [0, lighten(obj.color, 0.24)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.3)],
  ]));
  fillEllipse(ctx, -w * 0.03, -h * 0.18, w * 0.29, h * 0.08, lighten(obj.color, 0.18));
  // Spout.
  ctx.beginPath();
  ctx.moveTo(w * 0.2, -h * 0.04);
  ctx.quadraticCurveTo(w * 0.52, -h * 0.24, w * 0.48, -h * 0.44);
  ctx.lineTo(w * 0.38, -h * 0.42);
  ctx.quadraticCurveTo(w * 0.38, -h * 0.2, w * 0.12, h * 0.04);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, w * 0.1, 0, w * 0.5, 0, [
    [0, obj.color],
    [1, lighten(obj.color, 0.24)],
  ]);
  ctx.fill();
  fillEllipse(ctx, w * 0.44, -h * 0.45, w * 0.09, h * 0.06, obj.accent || '#c9a24a');
  ctx.strokeStyle = darken(obj.color, 0.2);
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.arc(-w * 0.18, -h * 0.18, w * 0.22, Math.PI, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.15, 0, w * 0.06, h * 0.16, -0.2, 0, TAU);
  ctx.fill();
}

function drawButterfly(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.82;
  const wing = obj.color;
  const spot = obj.accent;
  ctx.save();
  ctx.globalAlpha = 0.9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * w * 0.2, -h * 0.1, w * 0.25, h * 0.24, side * 0.45, 0, TAU);
    ctx.fillStyle = linear(ctx, side * w * 0.2, -h * 0.3, side * w * 0.2, h * 0.2, [
      [0, lighten(wing, 0.28)],
      [0.55, wing],
      [1, darken(wing, 0.2)],
    ]);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * w * 0.16, h * 0.18, w * 0.18, h * 0.16, side * 0.2, 0, TAU);
    ctx.fillStyle = linear(ctx, side * w * 0.16, h * 0.02, side * w * 0.16, h * 0.34, [
      [0, lighten(wing, 0.12)],
      [1, darken(wing, 0.28)],
    ]);
    ctx.fill();
    fillEllipse(ctx, side * w * 0.22, -h * 0.12, w * 0.055, h * 0.055, spot);
    fillEllipse(ctx, side * w * 0.14, h * 0.18, w * 0.04, h * 0.04, lighten(spot, 0.3));
    ctx.strokeStyle = 'rgba(40, 25, 20, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(side * w * 0.16, 0, w * 0.08, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  fillEllipse(ctx, 0, 0, w * 0.035, h * 0.28, '#2a2622');
  ctx.strokeStyle = '#2a2622';
  ctx.lineWidth = 1.5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.2);
    ctx.quadraticCurveTo(side * w * 0.1, -h * 0.38, side * w * 0.18, -h * 0.44);
    ctx.stroke();
    fillEllipse(ctx, side * w * 0.18, -h * 0.44, 2, 2, '#2a2622');
  }
  ctx.restore();
}

function drawMushroom(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.95;
  shadow(ctx, 0, h * 0.4, w * 0.3, w * 0.06, 0.18);
  fillRoundRect(ctx, -w * 0.1, -h * 0.08, w * 0.2, h * 0.44, w * 0.07, linear(ctx, 0, 0, 0, h * 0.36, [
    [0, '#f6ecd8'],
    [1, '#d8c39a'],
  ]));
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.08, w * 0.42, h * 0.28, 0, Math.PI, TAU);
  ctx.fillStyle = linear(ctx, 0, -h * 0.36, 0, -h * 0.05, [
    [0, lighten(obj.color, 0.24)],
    [0.6, obj.color],
    [1, darken(obj.color, 0.28)],
  ]);
  ctx.fill();
  fillEllipse(ctx, 0, -h * 0.075, w * 0.42, h * 0.07, darken(obj.color, 0.15));
  for (const [x, y, r] of [[-w * 0.18, -h * 0.22, w * 0.06], [w * 0.1, -h * 0.27, w * 0.05], [w * 0.24, -h * 0.16, w * 0.04]]) {
    fillEllipse(ctx, x, y, r, r * 0.75, obj.accent || '#f0e0c0');
  }
  ctx.strokeStyle = '#4f7a44';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w * 0.18, h * 0.38);
    ctx.quadraticCurveTo(i * w * 0.24, h * 0.45, i * w * 0.28, h * 0.5);
    ctx.stroke();
  }
}

function drawCrate(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.8;
  const count = Math.max(1, obj.count ?? 3);
  shadow(ctx, 0, h * 0.42, w * 0.42, w * 0.08, 0.22);
  // Fruit first, so the crate front overlaps them.
  for (let i = 0; i < count; i++) {
    const x = -w * 0.26 + (i % 3) * w * 0.22;
    const y = -h * 0.12 - Math.floor(i / 3) * w * 0.14;
    fillEllipse(ctx, x, y, w * 0.1, w * 0.1, linear(ctx, x, y - w * 0.1, x, y + w * 0.1, [
      [0, lighten(obj.accent, 0.3)],
      [1, darken(obj.accent, 0.25)],
    ]));
    fillEllipse(ctx, x - w * 0.025, y - w * 0.03, w * 0.03, w * 0.025, 'rgba(255,255,255,0.5)');
    ctx.strokeStyle = '#4f7a44';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - w * 0.1);
    ctx.lineTo(x + 2, y - w * 0.14);
    ctx.stroke();
  }
  // Crate body.
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.1);
  ctx.lineTo(w * 0.42, -h * 0.1);
  ctx.lineTo(w * 0.34, h * 0.36);
  ctx.lineTo(-w * 0.34, h * 0.36);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.42, 0, w * 0.42, 0, [
    [0, lighten(obj.color, 0.2)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.25)],
  ]);
  ctx.fill();
  ctx.strokeStyle = darken(obj.color, 0.32);
  ctx.lineWidth = Math.max(1.5, w * 0.018);
  for (let i = 1; i < 4; i++) {
    const y = -h * 0.1 + (h * 0.46 * i) / 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, y);
    ctx.lineTo(w * 0.4, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 230, 190, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h * 0.02);
  ctx.lineTo(-w * 0.3, h * 0.3);
  ctx.stroke();
}

function drawBarrel(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.96;
  shadow(ctx, 0, h * 0.44, w * 0.4, w * 0.08, 0.22);
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, -h * 0.32);
  ctx.quadraticCurveTo(-w * 0.42, 0, -w * 0.32, h * 0.34);
  ctx.quadraticCurveTo(0, h * 0.45, w * 0.32, h * 0.34);
  ctx.quadraticCurveTo(w * 0.42, 0, w * 0.32, -h * 0.32);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.4, 0, w * 0.4, 0, [
    [0, lighten(obj.color, 0.22)],
    [0.45, obj.color],
    [1, darken(obj.color, 0.3)],
  ]);
  ctx.fill();
  fillEllipse(ctx, 0, -h * 0.32, w * 0.32, h * 0.08, lighten(obj.color, 0.18));
  fillEllipse(ctx, 0, -h * 0.33, w * 0.28, h * 0.06, darken(obj.color, 0.15));
  ctx.strokeStyle = obj.accent || '#c9a24a';
  ctx.lineWidth = Math.max(2, w * 0.035);
  for (const y of [-h * 0.22, 0, h * 0.24]) {
    ctx.beginPath();
    ctx.ellipse(0, y, w * (y === 0 ? 0.4 : 0.35), h * 0.05, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(40, 24, 16, 0.3)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w * 0.12, -h * 0.3);
    ctx.quadraticCurveTo(i * w * 0.15, 0, i * w * 0.12, h * 0.32);
    ctx.stroke();
  }
}

function drawStool(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.85;
  shadow(ctx, 0, h * 0.44, w * 0.34, w * 0.07, 0.2);
  const leg = darken(obj.color, 0.25);
  ctx.strokeStyle = leg;
  ctx.lineWidth = Math.max(2, w * 0.05);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.24, -h * 0.02);
    ctx.lineTo(side * w * 0.3, h * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * w * 0.12, -h * 0.02);
    ctx.lineTo(side * w * 0.18, h * 0.4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-w * 0.27, h * 0.22);
  ctx.lineTo(w * 0.27, h * 0.22);
  ctx.stroke();
  fillEllipse(ctx, 0, -h * 0.08, w * 0.38, h * 0.14, linear(ctx, 0, -h * 0.2, 0, h * 0.06, [
    [0, lighten(obj.color, 0.25)],
    [0.55, obj.color],
    [1, darken(obj.color, 0.24)],
  ]));
  ctx.strokeStyle = obj.accent || darken(obj.color, 0.3);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.08, w * 0.28, h * 0.1, 0, 0, TAU);
  ctx.stroke();
}

function drawTable(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.8;
  shadow(ctx, 0, h * 0.46, w * 0.42, w * 0.08, 0.22);
  const leg = darken(obj.color, 0.28);
  ctx.strokeStyle = leg;
  ctx.lineWidth = Math.max(2, w * 0.04);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.3, -h * 0.02);
    ctx.lineTo(side * w * 0.34, h * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * w * 0.16, -h * 0.02);
    ctx.lineTo(side * w * 0.2, h * 0.42);
    ctx.stroke();
  }
  fillRoundRect(ctx, -w * 0.45, -h * 0.16, w * 0.9, h * 0.16, 5, linear(ctx, 0, -h * 0.16, 0, 0, [
    [0, lighten(obj.color, 0.28)],
    [0.55, obj.color],
    [1, darken(obj.color, 0.25)],
  ]));
  ctx.fillStyle = obj.accent || '#f0e0c0';
  ctx.globalAlpha = 0.5;
  ctx.fillRect(-w * 0.44, -h * 0.12, w * 0.88, h * 0.035);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -h * 0.08);
  ctx.lineTo(w * 0.4, -h * 0.08);
  ctx.stroke();
}

function drawCandle(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.35;
  glow(ctx, 0, -h * 0.42, w * 0.9, '#ffcf7a', 0.4);
  fillEllipse(ctx, 0, h * 0.42, w * 0.36, w * 0.08, darken(obj.color, 0.35));
  fillRoundRect(ctx, -w * 0.18, -h * 0.2, w * 0.36, h * 0.62, 4, linear(ctx, -w * 0.18, 0, w * 0.18, 0, [
    [0, lighten(obj.color, 0.2)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.22)],
  ]));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.fillRect(-w * 0.1, -h * 0.14, w * 0.04, h * 0.5);
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.2);
  ctx.lineTo(0, -h * 0.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.13, -h * 0.36, 0, -h * 0.28);
  ctx.quadraticCurveTo(-w * 0.13, -h * 0.36, 0, -h * 0.52);
  ctx.fillStyle = linear(ctx, 0, -h * 0.54, 0, -h * 0.28, [
    [0, '#fff6c8'],
    [0.55, '#ffd06a'],
    [1, '#e08a2a'],
  ]);
  ctx.fill();
  fillEllipse(ctx, 0, -h * 0.38, w * 0.035, h * 0.08, '#fffbe0');
}

function drawFish(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.5;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.moveTo(-w * 0.45, 0);
  ctx.lineTo(-w * 0.28, -h * 0.42);
  ctx.lineTo(-w * 0.28, h * 0.42);
  ctx.closePath();
  ctx.fillStyle = darken(obj.accent, 0.12);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.34, h * 0.46, 0, 0, TAU);
  ctx.fillStyle = linear(ctx, 0, -h * 0.46, 0, h * 0.46, [
    [0, lighten(obj.color, 0.3)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.3)],
  ]);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.36);
  ctx.quadraticCurveTo(w * 0.08, -h * 0.6, w * 0.2, -h * 0.3);
  ctx.fillStyle = darken(obj.color, 0.12);
  ctx.fill();
  ctx.strokeStyle = obj.accent;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.02 + i * w * 0.09, 0, h * 0.3, -0.9, 0.9);
    ctx.stroke();
  }
  fillEllipse(ctx, w * 0.18, -h * 0.12, w * 0.04, h * 0.07, '#f6ecd8');
  fillEllipse(ctx, w * 0.19, -h * 0.12, w * 0.02, h * 0.035, '#2a2622');
  ctx.beginPath();
  ctx.arc(w * 0.3, h * 0.08, h * 0.12, 0.2, 1.2);
  ctx.strokeStyle = darken(obj.color, 0.3);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBoat(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.86;
  // Reflection first.
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, h * 0.18);
  ctx.quadraticCurveTo(0, h * 0.4, w * 0.42, h * 0.18);
  ctx.lineTo(w * 0.34, h * 0.3);
  ctx.quadraticCurveTo(0, h * 0.48, -w * 0.34, h * 0.3);
  ctx.closePath();
  ctx.fillStyle = obj.color;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Hull.
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, 0);
  ctx.quadraticCurveTo(0, h * 0.26, w * 0.44, 0);
  ctx.lineTo(w * 0.32, h * 0.16);
  ctx.quadraticCurveTo(0, h * 0.36, -w * 0.32, h * 0.16);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.44, 0, w * 0.44, h * 0.2, [
    [0, lighten(obj.color, 0.25)],
    [0.55, obj.color],
    [1, darken(obj.color, 0.3)],
  ]);
  ctx.fill();
  ctx.strokeStyle = obj.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, h * 0.06);
  ctx.quadraticCurveTo(0, h * 0.24, w * 0.4, h * 0.06);
  ctx.stroke();
  // Mast and sail.
  ctx.strokeStyle = '#5c3a28';
  ctx.lineWidth = Math.max(2, w * 0.025);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -h * 0.62);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.02, -h * 0.6);
  ctx.quadraticCurveTo(w * 0.38, -h * 0.34, w * 0.28, -h * 0.04);
  ctx.lineTo(w * 0.02, -h * 0.04);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -h * 0.6, w * 0.3, 0, [
    [0, lighten(obj.accent, 0.25)],
    [1, obj.accent],
  ]);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w * 0.02, -h * 0.55);
  ctx.lineTo(-w * 0.22, -h * 0.08);
  ctx.lineTo(-w * 0.02, -h * 0.08);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 236, 216, 0.8)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.62);
  ctx.lineTo(w * 0.12, -h * 0.56);
  ctx.lineTo(0, -h * 0.5);
  ctx.closePath();
  ctx.fillStyle = '#b8453c';
  ctx.fill();
}

function drawAwning(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.48;
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#1d1a17';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.48, w * 0.42, h * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.28);
  ctx.quadraticCurveTo(0, -h * 0.5, w * 0.46, -h * 0.28);
  ctx.lineTo(w * 0.42, h * 0.1);
  ctx.quadraticCurveTo(0, h * 0.26, -w * 0.42, h * 0.1);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -h * 0.5, 0, h * 0.2, [
    [0, lighten(obj.color, 0.2)],
    [0.6, obj.color],
    [1, darken(obj.color, 0.22)],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, -w * 0.46, -h * 0.5, w * 0.92, h * 0.76, 0, obj.pattern, obj.accent, 0.75);
  ctx.restore();
  // Scalloped fringe.
  ctx.fillStyle = obj.accent;
  const scallops = 9;
  for (let i = 0; i < scallops; i++) {
    const x = -w * 0.42 + (i + 0.5) * (w * 0.84 / scallops);
    ctx.beginPath();
    ctx.arc(x, h * 0.11, w * 0.84 / scallops / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = darken(obj.color, 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -h * 0.26);
  ctx.quadraticCurveTo(0, -h * 0.46, w * 0.44, -h * 0.26);
  ctx.stroke();
}

function drawSign(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.66;
  ctx.strokeStyle = '#6b5138';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.24, -h * 0.72);
    ctx.lineTo(side * w * 0.2, -h * 0.26);
    ctx.stroke();
  }
  fillRoundRect(ctx, -w * 0.44, -h * 0.3, w * 0.88, h * 0.62, 6, linear(ctx, 0, -h * 0.3, 0, h * 0.32, [
    [0, lighten(obj.color, 0.24)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.28)],
  ]));
  fillRoundRect(ctx, -w * 0.36, -h * 0.2, w * 0.72, h * 0.42, 4, obj.accent);
  // A little painted leaf: generic enough for every room.
  ctx.strokeStyle = darken(obj.color, 0.2);
  ctx.lineWidth = Math.max(1.5, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(-w * 0.1, h * 0.08);
  ctx.quadraticCurveTo(w * 0.04, -h * 0.18, w * 0.2, -h * 0.02);
  ctx.quadraticCurveTo(w * 0.02, h * 0.06, -w * 0.1, h * 0.08);
  ctx.stroke();
  ctx.fillStyle = '#4f8a5a';
  ctx.beginPath();
  ctx.ellipse(w * 0.08, -h * 0.04, w * 0.08, h * 0.1, -0.5, 0, TAU);
  ctx.fill();
  fillEllipse(ctx, -w * 0.3, -h * 0.14, 2, 2, '#3a2a20');
  fillEllipse(ctx, w * 0.3, -h * 0.14, 2, 2, '#3a2a20');
}

function drawGlobe(ctx, obj) {
  const w = obj.size;
  const r = w * 0.34;
  ctx.strokeStyle = obj.accent || '#c9a24a';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.arc(0, -w * 0.08, r * 1.1, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -w * 0.02);
  ctx.lineTo(0, w * 0.28);
  ctx.stroke();
  fillEllipse(ctx, 0, w * 0.32, w * 0.28, w * 0.07, darken(obj.accent || '#c9a24a', 0.2));
  fillEllipse(ctx, 0, -w * 0.08, r, r, linear(ctx, -r, -w * 0.08 - r, r, -w * 0.08 + r, [
    [0, lighten(obj.color, 0.3)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.3)],
  ]));
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -w * 0.08, r, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(245, 236, 216, 0.45)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.08, r * (0.4 + Math.abs(i) * 0.25), r, 0, 0, TAU);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.08 + i * r * 0.35, r, r * 0.25, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = obj.accent || '#c9a24a';
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -w * 0.18, r * 0.3, r * 0.22, 0.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(r * 0.22, -w * 0.02, r * 0.24, r * 0.3, -0.2, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -w * 0.08 - r * 0.38, r * 0.2, r * 0.1, -0.8, 0, TAU);
  ctx.fill();
}

function drawTelescope(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.9;
  const metal = obj.color;
  // Tripod.
  ctx.strokeStyle = obj.accent || '#4a5560';
  ctx.lineWidth = Math.max(2, w * 0.025);
  for (const side of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.02);
    ctx.lineTo(side * w * 0.28, h * 0.46);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-w * 0.18, h * 0.3);
  ctx.lineTo(w * 0.18, h * 0.3);
  ctx.stroke();
  // Tube.
  ctx.save();
  ctx.translate(0, -h * 0.16);
  ctx.rotate(-0.38);
  fillRoundRect(ctx, -w * 0.38, -h * 0.1, w * 0.76, h * 0.2, h * 0.1, linear(ctx, 0, -h * 0.1, 0, h * 0.1, [
    [0, lighten(metal, 0.35)],
    [0.4, metal],
    [1, darken(metal, 0.35)],
  ]));
  fillRoundRect(ctx, w * 0.3, -h * 0.13, w * 0.1, h * 0.26, h * 0.05, darken(metal, 0.2));
  fillRoundRect(ctx, -w * 0.42, -h * 0.12, w * 0.08, h * 0.24, h * 0.05, darken(metal, 0.3));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h * 0.04);
  ctx.lineTo(w * 0.26, -h * 0.04);
  ctx.stroke();
  ctx.restore();
  fillEllipse(ctx, 0, 0, w * 0.08, h * 0.05, darken(metal, 0.35));
  // Finder scope.
  ctx.save();
  ctx.translate(-w * 0.12, -h * 0.3);
  ctx.rotate(-0.38);
  fillRoundRect(ctx, -w * 0.12, -h * 0.025, w * 0.24, h * 0.05, h * 0.025, lighten(metal, 0.1));
  ctx.restore();
}

function drawChart(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 1.15;
  ctx.save();
  ctx.rotate(-0.08);
  shadow(ctx, 0, h * 0.42, w * 0.3, w * 0.05, 0.16);
  fillRoundRect(ctx, -w * 0.38, -h * 0.4, w * 0.76, h * 0.8, 4, linear(ctx, 0, -h * 0.4, 0, h * 0.4, [
    [0, lighten(obj.color, 0.22)],
    [1, darken(obj.color, 0.12)],
  ]));
  ctx.strokeStyle = obj.accent;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-w * 0.32, -h * 0.34, w * 0.64, h * 0.68);
  // Constellation.
  ctx.strokeStyle = 'rgba(74, 127, 181, 0.6)';
  ctx.lineWidth = 1;
  const dots = [
    [-w * 0.2, -h * 0.2],
    [-w * 0.08, -h * 0.1],
    [w * 0.04, -h * 0.18],
    [w * 0.16, -h * 0.02],
    [w * 0.08, h * 0.14],
    [-w * 0.1, h * 0.2],
  ];
  ctx.beginPath();
  for (let i = 0; i < dots.length; i++) {
    const [x, y] = dots[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    ctx.fillStyle = obj.accent;
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, TAU);
    ctx.fill();
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 70, 50, 0.35)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, h * 0.28 + i * 5);
    ctx.lineTo(w * 0.3, h * 0.28 + i * 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(ctx, obj) {
  const w = obj.size;
  const r = w * 0.5;
  glow(ctx, 0, 0, r * 1.7, obj.color, 0.35);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.44;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -r, 0, r, [
    [0, lighten(obj.color, 0.4)],
    [0.55, obj.color],
    [1, darken(obj.accent, 0.1)],
  ]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  fillEllipse(ctx, 0, 0, r * 0.16, r * 0.16, '#fffbe0');
}

function drawCushion(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.82;
  shadow(ctx, 0, h * 0.44, w * 0.4, w * 0.06, 0.18);
  fillRoundRect(ctx, -w * 0.44, -h * 0.36, w * 0.88, h * 0.76, w * 0.18, linear(ctx, 0, -h * 0.36, 0, h * 0.4, [
    [0, lighten(obj.color, 0.22)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.3)],
  ]));
  drawPatternOverlay(ctx, -w * 0.4, -h * 0.32, w * 0.8, h * 0.68, w * 0.15, obj.pattern, obj.accent, 0.55);
  strokeRoundRect(ctx, -w * 0.44, -h * 0.36, w * 0.88, h * 0.76, w * 0.18, darken(obj.color, 0.25), 1.5);
  fillEllipse(ctx, 0, 0, w * 0.045, w * 0.045, obj.accent);
  for (const [x, y] of [[-w * 0.4, -h * 0.32], [w * 0.4, -h * 0.32], [-w * 0.4, h * 0.34], [w * 0.4, h * 0.34]]) {
    fillEllipse(ctx, x, y, 2, 2, darken(obj.color, 0.3));
  }
}

function drawBird(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.78;
  const body = obj.color;
  fillEllipse(ctx, 0, h * 0.08, w * 0.3, h * 0.26, linear(ctx, 0, -h * 0.1, 0, h * 0.34, [
    [0, lighten(body, 0.25)],
    [0.6, body],
    [1, darken(body, 0.25)],
  ]));
  fillEllipse(ctx, w * 0.24, -h * 0.14, w * 0.18, h * 0.18, lighten(body, 0.1));
  ctx.beginPath();
  ctx.moveTo(w * 0.4, -h * 0.16);
  ctx.lineTo(w * 0.56, -h * 0.1);
  ctx.lineTo(w * 0.4, -h * 0.05);
  ctx.closePath();
  ctx.fillStyle = obj.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, h * 0.04);
  ctx.lineTo(-w * 0.48, -h * 0.02);
  ctx.lineTo(-w * 0.28, h * 0.16);
  ctx.closePath();
  ctx.fillStyle = darken(body, 0.2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-w * 0.04, h * 0.04, w * 0.16, h * 0.1, -0.25, 0, TAU);
  ctx.fillStyle = obj.accent;
  ctx.fill();
  fillEllipse(ctx, w * 0.28, -h * 0.17, w * 0.035, h * 0.035, '#2a2622');
  ctx.strokeStyle = '#8a5a3c';
  ctx.lineWidth = 2;
  for (const x of [-w * 0.08, w * 0.08]) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.3);
    ctx.lineTo(x - 2, h * 0.46);
    ctx.stroke();
  }
}

function drawBasket(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.86;
  const count = Math.max(1, obj.count ?? 3);
  shadow(ctx, 0, h * 0.42, w * 0.36, w * 0.07, 0.2);
  for (let i = 0; i < count; i++) {
    const x = -w * 0.22 + (i % 3) * w * 0.22;
    const y = -h * 0.08 - Math.floor(i / 3) * w * 0.12;
    fillEllipse(ctx, x, y, w * 0.09, w * 0.09, linear(ctx, x, y - w * 0.09, x, y + w * 0.09, [
      [0, lighten(obj.accent, 0.3)],
      [1, darken(obj.accent, 0.25)],
    ]));
    fillEllipse(ctx, x - w * 0.02, y - w * 0.03, w * 0.025, w * 0.02, 'rgba(255,255,255,0.5)');
  }
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.1);
  ctx.lineTo(w * 0.42, -h * 0.1);
  ctx.lineTo(w * 0.32, h * 0.36);
  ctx.lineTo(-w * 0.32, h * 0.36);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.42, 0, w * 0.42, 0, [
    [0, lighten(obj.color, 0.2)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.28)],
  ]);
  ctx.fill();
  ctx.strokeStyle = darken(obj.color, 0.25);
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.4 + i * w * 0.02, -h * 0.08 + i * h * 0.1);
    ctx.lineTo(w * 0.4 - i * w * 0.02, -h * 0.08 + i * h * 0.1);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w * 0.14, -h * 0.08);
    ctx.lineTo(i * w * 0.11, h * 0.34);
    ctx.stroke();
  }
  ctx.strokeStyle = darken(obj.color, 0.2);
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.arc(0, -h * 0.1, w * 0.28, Math.PI, TAU);
  ctx.stroke();
  fillRoundRect(ctx, -w * 0.44, -h * 0.16, w * 0.88, h * 0.08, 3, lighten(obj.color, 0.15));
}

function drawFrame(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.82;
  shadow(ctx, 0, h * 0.5, w * 0.36, w * 0.05, 0.16);
  fillRoundRect(ctx, -w * 0.46, -h * 0.42, w * 0.92, h * 0.84, 4, linear(ctx, 0, -h * 0.42, 0, h * 0.42, [
    [0, lighten(obj.color, 0.28)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.3)],
  ]));
  fillRoundRect(ctx, -w * 0.38, -h * 0.34, w * 0.76, h * 0.68, 2, obj.accent);
  // A tiny painted landscape.
  ctx.save();
  roundRectPath(ctx, -w * 0.38, -h * 0.34, w * 0.76, h * 0.68, 2);
  ctx.clip();
  ctx.fillStyle = linear(ctx, 0, -h * 0.34, 0, h * 0.34, [
    [0, lighten(obj.accent, 0.4)],
    [1, darken(obj.accent, 0.15)],
  ]);
  ctx.fillRect(-w * 0.38, -h * 0.34, w * 0.76, h * 0.68);
  fillEllipse(ctx, w * 0.16, -h * 0.14, w * 0.09, w * 0.09, '#f4c95d');
  ctx.fillStyle = '#4f7a55';
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, h * 0.1);
  ctx.quadraticCurveTo(-w * 0.1, -h * 0.1, w * 0.2, h * 0.12);
  ctx.quadraticCurveTo(w * 0.3, h * 0.02, w * 0.38, h * 0.08);
  ctx.lineTo(w * 0.38, h * 0.34);
  ctx.lineTo(-w * 0.38, h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, -h * 0.34);
  ctx.lineTo(w * 0.1, -h * 0.34);
  ctx.lineTo(-w * 0.38, h * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  fillEllipse(ctx, 0, -h * 0.44, 2, 2, darken(obj.color, 0.3));
}

function drawShell(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.86;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.34);
  ctx.quadraticCurveTo(-w * 0.5, h * 0.18, -w * 0.42, -h * 0.28);
  ctx.quadraticCurveTo(-w * 0.2, -h * 0.5, 0, -h * 0.2);
  ctx.quadraticCurveTo(w * 0.2, -h * 0.5, w * 0.42, -h * 0.28);
  ctx.quadraticCurveTo(w * 0.5, h * 0.18, 0, h * 0.34);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -h * 0.4, 0, h * 0.3, [
    [0, lighten(obj.color, 0.34)],
    [0.6, obj.color],
    [1, darken(obj.color, 0.22)],
  ]);
  ctx.fill();
  ctx.strokeStyle = darken(obj.accent, 0.05);
  ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.3);
    ctx.quadraticCurveTo(i * w * 0.1, 0, i * w * 0.16, -h * 0.28);
    ctx.stroke();
  }
  fillEllipse(ctx, 0, h * 0.28, w * 0.08, h * 0.05, obj.accent);
}

function drawRopeCoil(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.7;
  shadow(ctx, 0, h * 0.34, w * 0.34, w * 0.05, 0.16);
  ctx.strokeStyle = obj.color;
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = Math.max(2, w * 0.07 - i * 2);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.02 + i * h * 0.08, w * 0.32 - i * w * 0.05, h * 0.18, 0, 0, TAU);
    ctx.strokeStyle = i % 2 === 0 ? obj.color : obj.accent;
    ctx.stroke();
  }
  ctx.strokeStyle = obj.color;
  ctx.lineWidth = Math.max(1.5, w * 0.04);
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.08);
  ctx.quadraticCurveTo(w * 0.4, h * 0.2, w * 0.42, h * 0.36);
  ctx.stroke();
}

function drawBucket(ctx, obj) {
  const w = obj.size;
  const h = obj.size * 0.88;
  shadow(ctx, 0, h * 0.42, w * 0.32, w * 0.06, 0.2);
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, -h * 0.16);
  ctx.lineTo(w * 0.32, -h * 0.16);
  ctx.lineTo(w * 0.24, h * 0.36);
  ctx.lineTo(-w * 0.24, h * 0.36);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -w * 0.32, 0, w * 0.32, 0, [
    [0, lighten(obj.color, 0.28)],
    [0.5, obj.color],
    [1, darken(obj.color, 0.32)],
  ]);
  ctx.fill();
  fillEllipse(ctx, 0, -h * 0.16, w * 0.32, h * 0.08, lighten(obj.color, 0.18));
  fillEllipse(ctx, 0, -h * 0.15, w * 0.27, h * 0.06, obj.accent);
  ctx.strokeStyle = darken(obj.color, 0.25);
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.arc(0, -h * 0.16, w * 0.3, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.fillRect(-w * 0.16, -h * 0.08, w * 0.04, h * 0.36);
}

const PAINTERS = {
  pot: drawPot,
  fern: drawFern,
  cactus: drawCactus,
  hangingPlant: drawHangingPlant,
  vine: drawVine,
  cat: drawCat,
  lantern: drawLantern,
  teapot: drawTeapot,
  cup: drawCup,
  bookStack: drawBookStack,
  jar: drawJar,
  clock: drawClock,
  rug: drawRug,
  wateringCan: drawWateringCan,
  butterfly: drawButterfly,
  mushroom: drawMushroom,
  crate: drawCrate,
  barrel: drawBarrel,
  stool: drawStool,
  table: drawTable,
  candle: drawCandle,
  fish: drawFish,
  boat: drawBoat,
  awning: drawAwning,
  sign: drawSign,
  globe: drawGlobe,
  telescope: drawTelescope,
  chart: drawChart,
  star: drawStar,
  cushion: drawCushion,
  bird: drawBird,
  basket: drawBasket,
  frame: drawFrame,
  shell: drawShell,
  ropeCoil: drawRopeCoil,
  bucket: drawBucket,
};

export function drawObject(ctx, obj) {
  const paint = PAINTERS[obj.type];
  withObject(ctx, obj, () => {
    if (paint === undefined) {
      shadow(ctx, 0, obj.size * 0.3, obj.size * 0.3, obj.size * 0.06, 0.18);
      fillRoundRect(ctx, -obj.size * 0.3, -obj.size * 0.3, obj.size * 0.6, obj.size * 0.6, 6, obj.color ?? '#8a5a3c');
      return;
    }
    paint(ctx, obj);
  });
}

export function drawScene(ctx, scene) {
  ctx.save();
  drawPanelBackground(ctx, scene);
  for (const obj of scene.objects) drawObject(ctx, obj);
  // A gentle inner vignette keeps the eye inside the frame.
  ctx.fillStyle = radial(ctx, 300, 260, 180, 300, 260, 390, [
    [0, 'rgba(20, 12, 8, 0)'],
    [1, 'rgba(20, 12, 8, 0.22)'],
  ]);
  ctx.fillRect(0, 0, 600, 520);
  ctx.restore();
}

// Mouse, touch and keyboard in one place. A click is mapped from the CSS-scaled canvas back to the
// 1280 x 720 logical frame, then either to a button rectangle or to a panel-local guess. The keyboard
// drives a crosshair so the whole game can be played without a mouse.

import {
  CURSOR_MIN,
  CURSOR_STEP,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  PANEL_X,
  PANEL_Y,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { buttonRects } from './hud.js';
import {
  guess,
  nextSet,
  restartGame,
  resumeGame,
  retrySet,
  startSet,
  togglePause,
  useHint,
} from './game-state.js';

export function panelAt(x, y) {
  for (let index = 0; index < PANEL_X.length; index += 1) {
    const localX = x - PANEL_X[index];
    const localY = y - PANEL_Y;
    if (localX >= 0 && localX <= PANEL_WIDTH && localY >= 0 && localY <= PANEL_HEIGHT) {
      return {
        index,
        x: Math.max(0, Math.min(PANEL_WIDTH, localX)),
        y: Math.max(0, Math.min(PANEL_HEIGHT, localY)),
      };
    }
  }
  return null;
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

export function createInput({ canvas, game, audio }) {
  const cursor = {
    panel: 0,
    x: PANEL_WIDTH / 2,
    y: PANEL_HEIGHT / 2,
    active: false,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width === 0 ? 1 : VIEW_WIDTH / rect.width;
    const scaleY = rect.height === 0 ? 1 : VIEW_HEIGHT / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function runAction(action) {
    switch (action) {
      case 'start':
        startSet(game, 0, game.seed);
        break;
      case 'resume':
        resumeGame(game);
        break;
      case 'restart':
        restartGame(game);
        break;
      case 'hint':
        useHint(game);
        break;
      case 'next':
        nextSet(game);
        break;
      case 'retry':
        retrySet(game);
        break;
      case 'again':
        restartGame(game);
        break;
      default:
        break;
    }
  }

  function press(point) {
    for (const rect of buttonRects(game)) {
      if (rect.disabled) continue;
      if (inside(point, rect)) {
        runAction(rect.action);
        return true;
      }
    }
    return false;
  }

  function moveCursor(dx, dy, fast) {
    const step = CURSOR_STEP * (fast ? 2 : 1);
    cursor.x = Math.max(CURSOR_MIN, Math.min(PANEL_WIDTH - CURSOR_MIN, cursor.x + dx * step));
    cursor.y = Math.max(CURSOR_MIN, Math.min(PANEL_HEIGHT - CURSOR_MIN, cursor.y + dy * step));
    cursor.active = true;
  }

  function confirmGuess() {
    if (game.screen === 'playing') {
      guess(game, cursor.x, cursor.y, cursor.panel);
    }
  }

  function onPointerDown(event) {
    event.preventDefault();
    audio.unlock();
    const point = toLogical(event);
    if (press(point)) return;

    if (game.screen === 'title') {
      startSet(game, 0, game.seed);
      return;
    }
    if (game.screen !== 'playing') return;

    const panel = panelAt(point.x, point.y);
    if (panel === null) return;
    cursor.panel = panel.index;
    cursor.x = panel.x;
    cursor.y = panel.y;
    cursor.active = false;
    guess(game, panel.x, panel.y, panel.index);
  }

  function onPointerMove() {
    // A moving mouse should not leave a stale keyboard crosshair behind.
    cursor.active = false;
  }

  function onKeyDown(event) {
    const key = event.key;
    const lower = key.toLowerCase();
    const isSpace = key === ' ' || key === 'Spacebar';
    const isArrow = key.startsWith('Arrow');
    const isLetter = lower === 'w' || lower === 'a' || lower === 's' || lower === 'd'
      || lower === 'h' || lower === 'p' || lower === 'r' || lower === 'm';

    if (!isSpace && !isArrow && key !== 'Tab' && key !== 'Enter' && !isLetter) return;
    event.preventDefault();
    audio.unlock();

    if (key === 'Tab') {
      cursor.panel = cursor.panel === 0 ? 1 : 0;
      cursor.active = true;
      return;
    }

    if (isArrow || lower === 'w' || lower === 'a' || lower === 's' || lower === 'd') {
      if (game.screen !== 'playing' && game.screen !== 'paused') return;
      const fast = event.shiftKey;
      if (key === 'ArrowUp' || lower === 'w') moveCursor(0, -1, fast);
      else if (key === 'ArrowDown' || lower === 's') moveCursor(0, 1, fast);
      else if (key === 'ArrowLeft' || lower === 'a') moveCursor(-1, 0, fast);
      else if (key === 'ArrowRight' || lower === 'd') moveCursor(1, 0, fast);
      return;
    }

    if (isSpace || key === 'Enter') {
      if (game.screen === 'title') runAction('start');
      else if (game.screen === 'playing') confirmGuess();
      else if (game.screen === 'paused') runAction('resume');
      else if (game.screen === 'set-complete') runAction('next');
      else if (game.screen === 'time-out') runAction('retry');
      else if (game.screen === 'final') runAction('again');
      return;
    }

    if (lower === 'h') {
      useHint(game);
      return;
    }
    if (lower === 'p') {
      togglePause(game);
      return;
    }
    if (lower === 'r') {
      restartGame(game);
      return;
    }
    if (lower === 'm') {
      const muted = audio.toggleMute();
      game.message = {
        text: muted ? 'Sound off.' : 'Sound on.',
        kind: 'info',
        at: game.clock,
      };
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);

  return {
    cursor,
    panelAt,
  };
}

// Shared numbers for The Twin Conservatory. Keeping them here means the painter, the HUD and the
// rules cannot drift apart: one place decides how big a panel is and what a find is worth.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The top strip is deliberately tall enough for a 44px counter and a 26px timer.
export const HUD_HEIGHT = 84;
export const TIMER_STRIP_HEIGHT = 38;
export const TIMER_BAR_HEIGHT = 10;

export const PANEL_WIDTH = 600;
export const PANEL_HEIGHT = 520;
export const PANEL_Y = HUD_HEIGHT + TIMER_STRIP_HEIGHT;
export const PANEL_X = [20, 660];
export const PANEL_RADIUS = 18;
export const PANEL_FRAME = 5;

export const BOTTOM_Y = PANEL_Y + PANEL_HEIGHT;
export const BOTTOM_HEIGHT = VIEW_HEIGHT - BOTTOM_Y;

export const HINTS_PER_SET = 3;
export const CURSOR_STEP = 18;
export const CURSOR_MIN = 12;

export const DEFAULT_SEED = 7;

export const TIMING = {
  hintDuration: 2.5,
  markerPop: 0.45,
  wrongRipple: 0.85,
  vignette: 0.55,
  messageHold: 5,
  redPulse: 1.1,
};

export const SCORING = {
  base: 100,
  streakStep: 20,
  streakMax: 5,
  hintCost: 50,
  wrongTimePenalty: 5,
  timeBonusPerSecond: 5,
  // S is deliberately hard: it needs nearly every find and a fast, clean run.
  grades: [
    { grade: 'S', min: 5800 },
    { grade: 'A', min: 4400 },
    { grade: 'B', min: 3000 },
    { grade: 'C', min: 0 },
  ],
};

export const FONT = {
  display: "Georgia, 'Times New Roman', serif",
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
};

export const PALETTE = {
  ink: '#1d1a17',
  paper: '#f6ecd8',
  gold: '#f4c95d',
  goldDeep: '#c9972f',
  cream: '#fff4d6',
  red: '#c9453d',
  green: '#3f6b4a',
  hudTop: '#1f2b26',
  hudBottom: '#141b18',
  panelFrame: '#2a211b',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

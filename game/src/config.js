// Velocity GP — every tuning number and colour in one place.
// The world is measured in metres; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is 3 laps, 8 cars on the grid, 8 checkpoint gates per lap. */
export const RACE = {
  laps: 3,
  gridCars: 8,
  gatesPerLap: 8,
  points: [25, 18, 15, 12, 10, 8, 6, 4],
  countdownSeconds: 3,
  /** After the player finishes, rivals get this many seconds to finish before the results close. */
  finishGraceSeconds: 30,
};

/** The road is 26 m wide; a car is 4.4 m long and 2.0 m wide. */
export const ROAD = { halfWidth: 13, carLength: 4.4, carWidth: 2.0, carRadius: 2.3 };

export const PHYSICS = {
  /** Engine acceleration, m/s^2, at standstill; fades as speed nears the top speed. */
  engineAccel: 14.5,
  brakeDecel: 26,
  reverseTopSpeed: 12,
  /** Base drag, 1/s; grass adds its own drag on top. */
  drag: 0.06,
  grassDrag: 1.6,
  /** Top speed on grass is this fraction of the car's top speed. */
  grassTopSpeedFactor: 0.55,
  /** Steering: radians per second at full lock, scaled down as speed rises. */
  steerRate: 2.6,
  steerSpeedFalloff: 55,
  /** Hard steering at speed scrubs speed and kicks the tail out (drift). */
  driftSpeedLoss: 6,
  driftMinSpeed: 18,
};

/** Rival drivers: their top-speed factor and how much they lift for corners. */
export const AI = {
  minSkill: 0.9,
  maxSkill: 0.985,
  /** Lateral g the AI trusts through a corner, m/s^2. */
  corneringAccel: 26,
  lookaheadBase: 9,
  lookaheadPerSpeed: 0.55,
};

export const PALETTE = {
  grass: '#2e7d32',
  grassDark: '#276b2b',
  grassLight: '#358437',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  curbRed: '#d43d2f',
  curbWhite: '#f2f0e6',
  startLine: '#111111',
  startCheck: '#ffffff',
  player: '#ffb300',
  text: '#f5f7fa',
  muted: '#aab4c0',
  panel: '#171c26',
  panelEdge: '#2e3644',
  accent: '#ffb300',
  accent2: '#29b6f6',
  danger: '#ef5350',
  gold: '#ffd54f',
  silver: '#cfd8dc',
  bronze: '#d08a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where best laps and championship points are kept between visits (this browser only). */
export const BEST_KEY = 'velocity-gp.best-laps';
export const CHAMP_KEY = 'velocity-gp.championship';

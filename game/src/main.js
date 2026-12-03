// Velocity GP — boot, the fixed-step loop, the screen state machine and the menu
// wiring. The race rules live in race.js, the driving in physics.js and ai.js, the
// drawing in render.js; this file only moves between screens and feeds them input.
import { BEST_KEY, FIELD, RACE, STEP } from './config.js';
import { CARS } from './cars.js';
import { TRACKS } from './tracks.js';
import { bestLapOf, createRace, formatTime, PHASE_FINISHED, PHASE_RACING, stepRace } from './race.js';
import { createInput, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createRandom } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();

function loadBestLaps() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveBestLaps(bestLaps) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(bestLaps));
  } catch {
    // Private mode or no storage: records just do not persist.
  }
}

const world = {
  screen: 'title',
  race: null,
  particles: [],
  bestLaps: loadBestLaps(),
  selectedTrack: 0,
  selectedCar: 0,
  champMode: false,
  champTrackIndex: 0,
  champPoints: {},
  paused: false,
  muted: false,
  buttons: [],
  lastCountdown: RACE.countdownSeconds,

  toTitle() {
    this.screen = 'title';
    this.race = null;
    this.paused = false;
  },
  toTracks(selected = 0) {
    this.screen = 'tracks';
    this.selectedTrack = selected;
  },
  toCars() {
    this.screen = 'cars';
  },
  startRace(trackIndex, carIndex, seed = (Math.random() * 1e9) | 0) {
    this.selectedTrack = trackIndex;
    this.selectedCar = carIndex;
    this.race = createRace(
      TRACKS[trackIndex],
      CARS[carIndex],
      CARS,
      createRandom(seed),
      this.champMode ? this.champPoints : null,
    );
    this.particles = [];
    this.screen = 'race';
    this.paused = false;
    this.lastCountdown = RACE.countdownSeconds;
  },
  setPlayerSkill(skill) {
    if (this.race) this.race.drivers[0].driver.skill = skill;
  },
  standings() {
    return CARS.map((car) => ({ car, points: this.champPoints[car.id] ?? 0 }))
      .sort((a, b) => b.points - a.points);
  },
};

function announce(text) {
  statusEl.textContent = text;
}

/** Record the player's best lap for the current track when it improves. */
function recordBestLap() {
  if (!world.race || !world.race.results) return;
  const best = world.race.results.playerRow.bestLap;
  if (best === null) return;
  const id = world.race.track.id;
  if (world.bestLaps[id] === undefined || best < world.bestLaps[id]) {
    world.bestLaps[id] = best;
    saveBestLaps(world.bestLaps);
  }
}

function spawnParticles(dt) {
  const race = world.race;
  if (!race || race.phase !== PHASE_RACING) return;
  const player = race.drivers[0];
  const s = player.state;
  if (s.drifting || s.offTrack) {
    const backX = s.x - Math.cos(s.heading) * 2;
    const backY = s.y - Math.sin(s.heading) * 2;
    world.particles.push({
      x: backX + (Math.random() - 0.5) * 2,
      y: backY + (Math.random() - 0.5) * 2,
      vx: -Math.cos(s.heading) * 3 + (Math.random() - 0.5) * 2,
      vy: -Math.sin(s.heading) * 3 + (Math.random() - 0.5) * 2,
      life: 0.7,
      maxLife: 0.7,
      size: 1.6,
      color: s.offTrack ? '#c9a86a' : '#cfd8dc',
    });
  }
  void dt;
}

function updateParticles(dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function handleRaceStep(dt) {
  const race = world.race;
  const player = race.drivers[0];
  const control = {
    steer: input.steer(),
    throttle: input.throttle(),
    brake: input.brake(),
  };
  const events = stepRace(race, control, dt);
  // Countdown beeps: one per whole second, a high one for GO.
  const whole = Math.ceil(race.countdown);
  if (race.phase === PHASE_RACING && world.lastCountdown > 0) {
    audio.count(true);
    world.lastCountdown = 0;
  } else if (race.phase !== PHASE_RACING && whole < world.lastCountdown && whole > 0) {
    audio.count(false);
    world.lastCountdown = whole;
  }
  if (events.includes('lap')) {
    audio.lap();
    announce(`Lap ${Math.min(player.lap + 1, RACE.laps)} of ${RACE.laps}. Best lap ${formatTime(bestLapOf(player))}.`);
  }
  if (events.includes('finish')) audio.fanfare();
  if (events.includes('results')) {
    recordBestLap();
    world.screen = 'results';
    const row = race.results.playerRow;
    announce(`Finished P${row.position} of 8 in ${formatTime(row.time)}. Best lap ${formatTime(row.bestLap)}.`);
  }
  spawnParticles(dt);
  updateParticles(dt);
  audio.engine(Math.min(1, Math.abs(player.state.speed) / 72), control.throttle, race.phase === PHASE_RACING);
  audio.skid(player.state.drifting);
}

function clickButtonAt(x, y) {
  for (const b of world.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function confirmOn(screen) {
  if (screen === 'title') world.toTracks(0);
  else if (screen === 'tracks') world.toCars();
  else if (screen === 'cars') world.startRace(world.selectedTrack, world.selectedCar);
  else if (screen === 'results') world.startRace(world.selectedTrack, world.selectedCar);
  else if (screen === 'champ') world.toTitle();
}

function activateButton(id) {
  if (id === null) return;
  audio.unlock();
  if (id === 'START RACE') {
    world.champMode = false;
    world.toTracks(0);
  } else if (id === 'CHAMPIONSHIP') {
    world.champMode = true;
    world.champPoints = {};
    world.champTrackIndex = 0;
    world.selectedTrack = 0;
    world.toCars();
  } else if (id === '← BACK') {
    if (world.screen === 'tracks') world.toTitle();
    else if (world.screen === 'cars') {
      if (world.champMode) world.toTitle();
      else world.toTracks(world.selectedTrack);
    }
  } else if (id === 'START RACE →') {
    world.startRace(world.selectedTrack, world.selectedCar);
  } else if (id.startsWith('track:')) {
    world.selectedTrack = Number(id.slice(6));
    world.toCars();
  } else if (id.startsWith('car:')) {
    world.selectedCar = Number(id.slice(4));
    world.startRace(world.selectedTrack, world.selectedCar);
  } else if (id === 'NEXT TRACK →') {
    world.champTrackIndex += 1;
    world.selectedTrack = world.champTrackIndex;
    world.toCars();
  } else if (id === 'STANDINGS →') {
    world.screen = 'champ';
  } else if (id === 'RACE AGAIN') {
    world.startRace(world.selectedTrack, world.selectedCar);
  } else if (id === 'MAIN MENU') {
    world.toTitle();
  } else if (id === 'RESUME') {
    world.paused = false;
  } else if (id === 'QUIT TO MENU') {
    world.toTitle();
  }
}

/** Arrow-key selection movement on the select screens (edge-triggered). */
let lastSteer = 0;
let lastThrottle = 0;
function moveSelection() {
  const steer = input.steer();
  const throttle = input.throttle() - input.brake();
  if (world.screen === 'tracks') {
    if (steer !== 0 && steer !== lastSteer) {
      world.selectedTrack = (world.selectedTrack + steer + TRACKS.length) % TRACKS.length;
    }
  } else if (world.screen === 'cars') {
    if (steer !== 0 && steer !== lastSteer) {
      world.selectedCar = (world.selectedCar + steer + CARS.length) % CARS.length;
    }
    if (throttle !== 0 && throttle !== lastThrottle) {
      world.selectedCar = (world.selectedCar + throttle * 4 + CARS.length) % CARS.length;
    }
  }
  lastSteer = steer;
  lastThrottle = throttle;
}

function handleActions(actions) {
  if (actions & ACTION_MUTE) {
    world.muted = audio.toggleMute();
    announce(world.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (world.screen === 'race') {
    if (actions & ACTION_PAUSE) {
      world.paused = !world.paused;
      audio.engine(0, 0, false);
    }
    if (actions & ACTION_RESTART) world.startRace(world.selectedTrack, world.selectedCar);
    if (world.paused) {
      const click = input.takeClick();
      if (click) activateButton(clickButtonAt(click.x, click.y));
      else if (actions & ACTION_CONFIRM) world.paused = false;
      return;
    }
    input.takeClick();
    return;
  }
  const click = input.takeClick();
  if (click) activateButton(clickButtonAt(click.x, click.y));
  else if (actions & ACTION_CONFIRM) confirmOn(world.screen);
}

function draw() {
  const w = world;
  let out;
  if (w.screen === 'title') out = renderer.title(w.bestLaps, TRACKS[0]);
  else if (w.screen === 'tracks') out = renderer.tracks(TRACKS, w.bestLaps, w.selectedTrack);
  else if (w.screen === 'cars') out = renderer.cars(CARS, w.selectedCar, TRACKS[w.selectedTrack].name);
  else if (w.screen === 'race') {
    renderer.race(w.race, w.particles);
    out = w.paused ? renderer.paused() : { buttons: [] };
  } else if (w.screen === 'results') {
    out = renderer.results(w.race, w.champMode, w.champTrackIndex >= TRACKS.length - 1);
  } else if (w.screen === 'champ') {
    out = renderer.champ(w.standings().slice(0, 8), CARS[w.selectedCar].id);
  }
  w.buttons = out.buttons;
}

// A staged screenshot (?shot=start|select|play|finish): freeze on one frame.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  world.screen = stageShot(shot, world);
  draw();
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    moveSelection();
    if (world.screen === 'race' && !world.paused) {
      acc += dt;
      while (acc >= STEP) {
        handleRaceStep(STEP);
        acc -= STEP;
        if (world.screen !== 'race') break;
      }
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// A read-only handle for scripted playthroughs (used by the maker's own tests).
window.__velocityGP = {
  get screen() {
    return world.screen;
  },
  get race() {
    return world.race;
  },
  get selectedTrack() {
    return world.selectedTrack;
  },
  get selectedCar() {
    return world.selectedCar;
  },
  version: 'velocity-gp-1.0.0',
};

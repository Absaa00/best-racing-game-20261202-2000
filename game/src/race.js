// The race itself: countdown, laps, checkpoint gates, positions, timing, points
// and the championship table. Pure rules — no drawing, no input — so a scripted
// playthrough can run a whole race headlessly and the browser runs the same code.
//
// Positions use one continuous coordinate: each car carries an unwrapped distance
// along the track (`unwrapped`), which only grows as the car drives forward. The
// start line sits at unwrapped = track length; a lap is complete when the car
// crosses the line for the next lap having passed all 8 checkpoint gates of the
// lap in order. A car that strays more than 60 m from the road is put back on it.
import { RACE } from './config.js';
import { createCarState, separateCars, stepCar } from './physics.js';
import { createDriver, driveCar } from './ai.js';
import { trackHeading } from './tracks.js';
import { pickMany } from './random.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

// Rival skill per lineup position: the pole sitter is quickest, the player is last.
const AI_SKILL = [0.985, 0.975, 0.965, 0.955, 0.945, 0.935, 0.92, 0.905];
/** Grid order: fastest rival on pole, the player last (lineup index 0). */
const GRID_ORDER = [1, 2, 3, 4, 5, 6, 7, 0];
/** A car further than this from the centreline is put back on the road. */
const RESPAWN_DIST = 60;

/** Where each grid slot sits: two columns behind the start line, 9 m apart. */
function gridSlot(track, slot) {
  const n = track.count;
  const back = Math.round(9 / track.step);
  const index = (((n - back - Math.floor(slot / 2) * back) % n) + n) % n;
  const p = track.points[index];
  const heading = trackHeading(track, index);
  const side = slot % 2 === 0 ? -1 : 1;
  const nx = -Math.sin(heading) * side * 5.5;
  const ny = Math.cos(heading) * side * 5.5;
  return { x: p[0] + nx, y: p[1] + ny, heading, index, along: index * track.step };
}

/**
 * Start a race: `track` is built, `playerCar` is the player's pick, `cars` the 12
 * cars to draw rivals from, `random` the seeded RNG, `champPoints` the running
 * championship table (or null). The player starts last (slot 8 of 8).
 */
export function createRace(track, playerCar, cars, random, champPoints) {
  const rivals = pickMany(random, cars.filter((c) => c.id !== playerCar.id), RACE.gridCars - 1);
  const lineup = [playerCar, ...rivals];
  const drivers = lineup.map((car, i) => ({
    car,
    state: null,
    isPlayer: i === 0,
    driver: createDriver(AI_SKILL[i], random),
    lap: 0,
    nextGate: 0,
    /** Continuous distance along the track; the start line is at track.length. */
    unwrapped: 0,
    prevAlong: 0,
    along0: 0,
    /** Distance past the start line; negative on the grid, grows forever. */
    raceDistance: 0,
    finished: false,
    finishTime: null,
    lapStart: 0,
    lapTimes: [],
    position: i + 1,
  }));
  for (let slot = 0; slot < RACE.gridCars; slot += 1) {
    const entry = drivers[GRID_ORDER[slot]];
    const pose = gridSlot(track, slot);
    entry.state = createCarState(entry.car, pose.x, pose.y, pose.heading);
    entry.state.trackIndex = pose.index;
    entry.along0 = pose.along;
    entry.unwrapped = pose.along;
    entry.prevAlong = pose.along;
    entry.raceDistance = pose.along - track.length;
  }
  return {
    track,
    drivers,
    phase: PHASE_COUNTDOWN,
    countdown: RACE.countdownSeconds,
    time: 0,
    finishTimer: 0,
    champPoints,
    results: null,
  };
}

/** Gate positions, in metres along the lap, for the track's 8 checkpoint gates. */
function gatePositions(track) {
  const gates = [];
  for (let g = 0; g < RACE.gatesPerLap; g += 1) {
    gates.push(((g + 0.5) * track.length) / RACE.gatesPerLap);
  }
  return gates;
}

/**
 * Step the race by `dt` seconds. `playerControl` is {steer, throttle, brake} for
 * the player (ignored before the green light). Returns events: 'lap' (player lap),
 * 'finish' (player finished), 'results' (results are ready).
 */
export function stepRace(race, playerControl, dt) {
  const events = [];
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.time = 0;
      for (const entry of race.drivers) entry.lapStart = 0;
    }
    return events;
  }
  if (race.phase === PHASE_FINISHED) return events;

  race.time += dt;
  const gates = gatePositions(race.track);
  const trackLength = race.track.length;
  const player = race.drivers[0];

  for (const entry of race.drivers) {
    if (entry.finished) continue;
    const control = entry.isPlayer
      ? playerControl
      : driveCar(entry.driver, entry.state, race.track, race.time, dt,
        race.drivers.filter((d) => d !== entry).map((d) => d.state));
    stepCar(entry.state, control, race.track, dt);
    // A car that strayed far off the road is put back on it, speed halved.
    if (entry.state.distanceOff > RESPAWN_DIST) {
      const p = race.track.points[entry.state.trackIndex];
      entry.state.x = p[0];
      entry.state.y = p[1];
      entry.state.heading = trackHeading(race.track, entry.state.trackIndex);
      entry.state.speed *= 0.5;
      entry.state.offTrack = false;
    }
  }
  // Car-to-car contact.
  for (let i = 0; i < race.drivers.length; i += 1) {
    for (let j = i + 1; j < race.drivers.length; j += 1) {
      const a = race.drivers[i];
      const b = race.drivers[j];
      if (!a.finished && !b.finished) separateCars(a.state, b.state);
    }
  }

  // Unwrapped progress, gates and lap lines, in each car's own coordinate.
  for (const entry of race.drivers) {
    if (entry.finished) continue;
    const along = entry.state.trackIndex * race.track.step;
    let delta = along - entry.prevAlong;
    if (delta < -trackLength / 2) delta += trackLength;
    else if (delta > trackLength / 2) delta -= trackLength;
    entry.prevAlong = along;
    const prevUnwrapped = entry.unwrapped;
    entry.unwrapped += delta;
    entry.raceDistance = entry.unwrapped - trackLength;

    // Gates of the current lap, in unwrapped coordinates.
    while (entry.nextGate < RACE.gatesPerLap) {
      const offset = (((gates[entry.nextGate] - entry.along0) % trackLength) + trackLength) % trackLength;
      const target = entry.along0 + entry.lap * trackLength + offset;
      if (prevUnwrapped < target && entry.unwrapped >= target) entry.nextGate += 1;
      else break;
    }
    // The line ending the current lap.
    const lineTarget = entry.along0 + (entry.lap + 1) * trackLength;
    if (prevUnwrapped < lineTarget && entry.unwrapped >= lineTarget && entry.nextGate >= RACE.gatesPerLap) {
      entry.lap += 1;
      entry.nextGate = 0;
      entry.lapTimes.push(race.time - entry.lapStart);
      entry.lapStart = race.time;
      if (entry.isPlayer) events.push('lap');
      if (entry.lap >= RACE.laps) {
        entry.finished = true;
        entry.finishTime = race.time;
        if (entry.isPlayer) events.push('finish');
      }
    }
  }

  const ranked = race.drivers.slice().sort((a, b) => b.raceDistance - a.raceDistance);
  ranked.forEach((entry, i) => {
    entry.position = i + 1;
  });

  if (player.finished) {
    race.finishTimer += dt;
    const allDone = race.drivers.every((e) => e.finished);
    if (allDone || race.finishTimer >= RACE.finishGraceSeconds) {
      race.phase = PHASE_FINISHED;
      race.results = buildResults(race);
      events.push('results');
    }
  }
  return events;
}

/** Results table and championship update, in finishing order. */
function buildResults(race) {
  const finished = race.drivers.filter((e) => e.finished).sort((a, b) => a.finishTime - b.finishTime);
  const running = race.drivers.filter((e) => !e.finished).sort((a, b) => b.raceDistance - a.raceDistance);
  const order = [...finished, ...running];
  const rows = order.map((entry, i) => {
    const points = i < RACE.points.length ? RACE.points[i] : 0;
    if (race.champPoints) {
      race.champPoints[entry.car.id] = (race.champPoints[entry.car.id] ?? 0) + points;
    }
    return {
      position: i + 1,
      car: entry.car,
      isPlayer: entry.isPlayer,
      time: entry.finished ? entry.finishTime : null,
      bestLap: entry.lapTimes.length > 0 ? Math.min(...entry.lapTimes) : null,
      laps: entry.lap,
      points,
      totalPoints: race.champPoints ? race.champPoints[entry.car.id] : points,
    };
  });
  return { rows, playerRow: rows.find((r) => r.isPlayer) };
}

/** Best lap of a driver in seconds, or null. */
export function bestLapOf(entry) {
  return entry.lapTimes.length > 0 ? Math.min(...entry.lapTimes) : null;
}

/** Format seconds as m:ss.mmm. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Format a speed in m/s as whole km/h. */
export function formatSpeedKmh(speedMs) {
  return String(Math.max(0, Math.round(Math.abs(speedMs) * 3.6)));
}

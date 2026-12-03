// Rival drivers and the screenshot autopilot: follow the racing line, brake for
// corners, and run a touch slower or faster by skill. The player autopilot used
// for staged screenshots is the same driver with a fixed skill.
import { AI } from './config.js';
import { carTopSpeedMs } from './cars.js';
import { trackHeading } from './tracks.js';

/** A driver: a skill factor, a lateral line offset, a wobble phase, and a
 *  passing offset that swings the car to one side to overtake. */
export function createDriver(skill, random) {
  return {
    skill,
    lineOffset: (random() - 0.5) * 7,
    wobblePhase: random() * Math.PI * 2,
    wobbleSpeed: 0.35 + random() * 0.3,
    liftTimer: 0,
    passOffset: 0,
  };
}

/** Smallest signed angle from `from` to `to`, in (-PI, PI]. */
export function angleDelta(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * One step of driving for `carState` on `track`. Returns {steer, throttle, brake}.
 * `time` is the race clock, used for the driver's wobble and mistake lifts.
 * `others` are the other cars' states, used to overtake: when a car sits ahead on
 * the racing line, this driver swings to one side to pass it.
 */
export function driveCar(driver, carState, track, time, dt, others = []) {
  const n = track.count;
  const speed = Math.abs(carState.speed);
  const lookahead = AI.lookaheadBase + speed * AI.lookaheadPerSpeed;
  const lookIndex = (carState.trackIndex + Math.round(lookahead / track.step)) % n;

  // Overtake: a car within 30 m ahead and 5 m to the side blocks the line.
  let blocked = false;
  let blockSide = 0;
  const fx = Math.cos(carState.heading);
  const fy = Math.sin(carState.heading);
  for (const other of others) {
    const dx = other.x - carState.x;
    const dy = other.y - carState.y;
    const forward = dx * fx + dy * fy;
    const lateral = -dx * fy + dy * fx;
    if (forward > 2 && forward < 30 && Math.abs(lateral) < 5) {
      blocked = true;
      blockSide = lateral >= 0 ? -1 : 1;
      break;
    }
  }
  const wantPass = blocked ? blockSide * 7.5 : 0;
  driver.passOffset += (wantPass - driver.passOffset) * Math.min(1, dt * 2.5);

  // Aim at a point on the racing line: centreline plus a slow lateral wobble.
  const target = track.points[lookIndex];
  const headingHere = trackHeading(track, lookIndex);
  const nx = -Math.sin(headingHere);
  const ny = Math.cos(headingHere);
  const wobble = Math.sin(time * driver.wobbleSpeed + driver.wobblePhase) * 2.5;
  const offset = driver.lineOffset + wobble + driver.passOffset;
  const tx = target[0] + nx * offset;
  const ty = target[1] + ny * offset;
  const wantHeading = Math.atan2(ty - carState.y, tx - carState.x);
  const steer = Math.max(-1, Math.min(1, angleDelta(carState.heading, wantHeading) * 2.2));

  // Corner speed: the sharpest bend in the next 60 m sets the target speed.
  let maxCurvature = 0;
  const scan = Math.round(60 / track.step);
  for (let k = 0; k < scan; k += 1) {
    const c = track.curvature[(carState.trackIndex + k) % n];
    if (c > maxCurvature) maxCurvature = c;
  }
  const cornerSpeed = maxCurvature > 0.0005
    ? Math.sqrt(AI.corneringAccel / maxCurvature)
    : Infinity;
  const topSpeed = carTopSpeedMs(carState.car) * driver.skill;
  let targetSpeed = Math.min(topSpeed, cornerSpeed);

  // A rare mistake: lift off the throttle for a beat (a slower driver lifts more).
  if (driver.liftTimer > 0) driver.liftTimer -= dt;
  else if (Math.sin(time * 0.11 + driver.wobblePhase * 3.7) > 0.995) driver.liftTimer = 0.5;
  if (driver.liftTimer > 0) targetSpeed *= 0.55;

  let throttle = 0;
  let brake = 0;
  if (carState.speed < targetSpeed) throttle = 1;
  else if (carState.speed > targetSpeed + 2) brake = 1;
  else if (carState.speed > targetSpeed) throttle = 0.4;
  return { steer, throttle, brake };
}

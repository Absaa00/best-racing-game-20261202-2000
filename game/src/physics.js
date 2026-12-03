// Arcade car physics: one car, one fixed step. A car has a position, a heading and
// a forward speed; steering turns the heading faster at low speed, the engine pulls
// toward the top speed, grass drags, and hard steering at speed scrubs speed (drift).
import { PHYSICS, ROAD } from './config.js';
import { carAccel, carTopSpeedMs } from './cars.js';
import { nearestOnTrack } from './tracks.js';

/** A fresh car state, placed on the grid behind the start line. */
export function createCarState(car, x, y, heading) {
  return {
    car,
    x,
    y,
    heading,
    speed: 0,
    /** Index of the nearest centreline point; progress is measured from here. */
    trackIndex: 0,
    offTrack: false,
    drifting: false,
    distanceOff: 0,
  };
}

/**
 * Step one car. `control` is {steer: -1..1, throttle: 0..1, brake: 0..1};
 * `track` is the built track (or null for a menu demo with no road).
 * Returns the distance driven this step, in metres.
 */
export function stepCar(state, control, track, dt) {
  const topSpeed = carTopSpeedMs(state.car);
  const onGrass = track !== null && state.offTrack;
  const effectiveTop = onGrass ? topSpeed * PHYSICS.grassTopSpeedFactor : topSpeed;

  // Steering: full lock at low speed, gentler as speed rises.
  const steerAuthority = PHYSICS.steerRate / (1 + Math.abs(state.speed) / PHYSICS.steerSpeedFalloff);
  const steerInput = Math.max(-1, Math.min(1, control.steer));
  const reversing = state.speed < -0.5;
  const steerSign = reversing ? -1 : 1;
  state.heading += steerSign * steerInput * steerAuthority * dt * Math.min(1, Math.abs(state.speed) / 8 + 0.25);

  // Drift: hard steering at speed scrubs speed and kicks smoke.
  const hardSteer = Math.abs(steerInput) > 0.75 && Math.abs(state.speed) > PHYSICS.driftMinSpeed;
  state.drifting = hardSteer && !onGrass;
  if (state.drifting) state.speed -= Math.sign(state.speed) * PHYSICS.driftSpeedLoss * dt;

  // Engine and brakes.
  if (control.throttle > 0 && state.speed < effectiveTop) {
    const fade = 1 - Math.max(0, state.speed) / effectiveTop;
    state.speed += carAccel(state.car) * (0.35 + 0.65 * fade) * control.throttle * dt;
  }
  if (control.brake > 0) {
    if (state.speed > 0.5) state.speed -= PHYSICS.brakeDecel * control.brake * dt;
    else state.speed -= carAccel(state.car) * 0.6 * control.brake * dt; // reverse
    if (state.speed < -PHYSICS.reverseTopSpeed) state.speed = -PHYSICS.reverseTopSpeed;
  }

  // Drag (air + rolling), heavier on grass.
  const drag = PHYSICS.drag + (onGrass ? PHYSICS.grassDrag : 0);
  state.speed -= state.speed * drag * dt;
  if (Math.abs(state.speed) < 0.05 && control.throttle === 0 && control.brake === 0) state.speed = 0;

  const moved = state.speed * dt;
  state.x += Math.cos(state.heading) * moved;
  state.y += Math.sin(state.heading) * moved;

  if (track !== null) {
    const near = nearestOnTrack(track, state.x, state.y, state.trackIndex);
    state.trackIndex = near.index;
    state.distanceOff = near.dist;
    state.offTrack = near.dist > ROAD.halfWidth + 1;
  }
  return moved;
}

/** Push two overlapping cars apart (circle test on their centres). */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const min = ROAD.carRadius * 2;
  if (d2 >= min * min || d2 === 0) return;
  const d = Math.sqrt(d2);
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // A nudge costs a little speed to both.
  a.speed *= 0.985;
  b.speed *= 0.985;
}

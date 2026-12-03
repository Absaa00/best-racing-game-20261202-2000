// The screenshot scenes behind ?shot=start|select|play|finish. Each one plays the
// real rules forward from a fresh race for a fixed time, steered by the same AI
// driver the rivals use, so the frame is what a real game looks like and the same
// seed always gives the same frame.
import { STEP } from './config.js';
import { driveCar } from './ai.js';
import { stepRace, PHASE_FINISHED } from './race.js';

const FINISH_LIMIT_SECONDS = 420;
/** Drive the player's car with the AI for `seconds` of race time (or until results). */
function autopilot(world, seconds) {
  const race = world.race;
  const player = race.drivers[0];
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISHED) break;
    const others = race.drivers.filter((d) => d !== player).map((d) => d.state);
    const control = driveCar(player.driver, player.state, race.track, race.time, STEP, others);
    stepRace(race, control, STEP);
  }
}

/**
 * Drive until the player is flying (over 180 km/h) on a straight, or the cap:
 * the play shot must read as speed, not a slow corner.
 */
function autopilotFast(world, capSeconds) {
  const race = world.race;
  const player = race.drivers[0];
  const steps = Math.round(capSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISHED) break;
    const others = race.drivers.filter((d) => d !== player).map((d) => d.state);
    const control = driveCar(player.driver, player.state, race.track, race.time, STEP, others);
    stepRace(race, control, STEP);
    if (race.time > 12 && Math.abs(player.state.speed) > 50 && player.lap >= 0) break;
  }
}

/**
 * Set the world to the named scene and return the screen to draw. The world is the
 * object main.js builds: { toTitle, toTracks, startRace, setPlayerSkill, race }.
 */
export function stageShot(name, world) {
  if (name === 'select') {
    world.toTracks(2);
    return 'tracks';
  }
  if (name === 'play') {
    world.startRace(4, 0, 7);
    world.setPlayerSkill(0.97);
    autopilotFast(world, 90);
    return 'race';
  }
  if (name === 'finish') {
    world.startRace(0, 0, 7);
    world.setPlayerSkill(1.02);
    autopilot(world, FINISH_LIMIT_SECONDS);
    return 'results';
  }
  world.toTitle();
  return 'title';
}

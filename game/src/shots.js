// Staged screenshot scenes (?shot=start|night|rain|results). Each one plays
// the real race forward from a fresh start for a fixed time, steered by the
// same AI that drives the rivals, so every frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP, RACERS, TRACKS, LAPS } from './config.js';
import { createRandom } from './random.js';
import { createRace, stepRace } from './race.js';
import { createDriver, aiInput } from './ai.js';
import { upgradeMultipliers } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

/** Autopilot for the player's car: an AI driver with top skill. */
function autopilot(race) {
  const player = race.cars[race.playerIndex];
  const driver = createDriver({ ...player, racer: { ...player.racer, skill: 0.96 } }, race.rng);
  driver.car = player;
  return () => {
    let leaderAbs = 0;
    for (const car of race.cars) leaderAbs = Math.max(leaderAbs, car.abs);
    return aiInput(driver, STEP, race.track, player.abs, leaderAbs);
  };
}

/** Step a race for `seconds` of game time with the autopilot driving. */
function playForward(race, seconds) {
  const drive = autopilot(race);
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === 'done') break;
    stepRace(race, drive(), STEP);
  }
  return race;
}

function makeRace(trackId, playerId, seed, solo = false) {
  const trackDef = TRACKS.find((t) => t.id === trackId);
  const rng = createRandom(seed);
  const order = [...RACERS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const me = order.findIndex((r) => r.id === playerId);
  [order[me], order[order.length - 1]] = [order[order.length - 1], order[me]];
  const playerIndex = order.findIndex((r) => r.id === playerId);
  const mods = upgradeMultipliers({ engine: 1, tires: 1, aero: 0 });
  return createRace(trackDef, order, playerIndex, mods, rng, solo);
}

function addCallout(race, text, sub) {
  race.callouts.push({ text, sub, t: 0.2, life: 1.6 });
}

/**
 * Stage the named scene and return {race, screen} for the renderer.
 * start: Sunset Oval, lap 2, mid-pack, drifting. night: Lantern S-Curves at
 * night, boost firing. rain: Storm Coast in the rain, final lap. results:
 * a finished race and its results table.
 */
export function stageShot(name, seed) {
  if (name === 'night') {
    const race = makeRace('lantern', 'kaito', seed);
    playForward(race, 34);
    addCallout(race, 'BOOST!', '+speed on the pad');
    race.cars[race.playerIndex].boostTime = 1.2;
    return { race, screen: SCREEN_PLAY };
  }
  if (name === 'rain') {
    const race = makeRace('storm', 'ravi', seed);
    playForward(race, 46);
    addCallout(race, 'FINAL LAP!', 'One more — hold it together');
    return { race, screen: SCREEN_PLAY };
  }
  if (name === 'results') {
    const race = makeRace('sunset', 'mira', seed);
    playForward(race, 400);
    return { race, screen: SCREEN_OVER };
  }
  const race = makeRace('sunset', 'mira', seed);
  playForward(race, 26);
  addCallout(race, 'DRIFT +120', 'Keep it sideways');
  return { race, screen: SCREEN_PLAY };
}

export { LAPS };

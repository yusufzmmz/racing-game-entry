// One race: the countdown lights, laps, timing, positions, boost pads,
// collisions, callouts and the finish. The race owns the 8 cars and the
// per-race challenge counters; career.js owns what persists between races.
import { LAPS, POINTS, COINS } from './config.js';
import { createCar, stepCar, collideCars } from './physics.js';
import { createDriver, aiInput } from './ai.js';
import { buildTrack } from './track.js';

export const RACE_COUNTDOWN = 'countdown';
export const RACE_RUNNING = 'running';
export const RACE_DONE = 'done';

/** Grid slot offsets behind the start line, two columns. */
const GRID = [[-34, -24], [-34, 24], [-62, -24], [-62, 24], [-90, -24], [-90, 24], [-118, -24], [-118, 24]];

/**
 * Start a race. `racerIds` is the grid order (player first in the list is
 * placed last on the grid, like a real back-of-grid start); `playerIndex`
 * is the player's slot in that list; `mods` are the player's garage
 * multipliers; `solo` runs a Time Trial with no rivals.
 */
export function createRace(trackDef, racers, playerIndex, mods, rng, solo = false) {
  const track = buildTrack(trackDef);
  const start = track.pointAt(0);
  const cars = racers.map((racer, i) => {
    const slot = GRID[i];
    const nx = Math.cos(start.angle + Math.PI / 2);
    const ny = Math.sin(start.angle + Math.PI / 2);
    const bx = Math.cos(start.angle);
    const by = Math.sin(start.angle);
    const x = start.x + bx * slot[0] + nx * slot[1];
    const y = start.y + by * slot[0] + ny * slot[1];
    const car = createCar(racer, i === playerIndex ? mods : { top: 1, accel: 1, grip: 1 }, x, y, start.angle);
    car.progress = track.nearest(x, y).dist;
    car.abs = slot[0];
    car.gridSlot = i;
    return car;
  });
  // Every car gets a driver: rivals use theirs all race, the player only
  // after finishing, when the car cruises on by itself.
  const drivers = cars.map((car) => createDriver(car, rng));
  const pads = trackDef.pads.map((frac) => ({ at: frac * track.total, takenLap: new Map() }));
  return {
    track, trackDef, cars, drivers, playerIndex, rng, solo, pads,
    phase: RACE_COUNTDOWN, countdown: 3.2, time: 0,
    laps: LAPS, callouts: [], toasts: [],
    driftMetres: 0, wentOffTrack: false, ledLaps: 0,
    startPlace10s: null, placeAt10s: null, wasLastAtLap2: false,
    finishOrder: [], results: null, bestLap: null,
  };
}

/** A callout shown big on screen for a moment: {text, sub, t, life}. */
function callout(race, text, sub = '') {
  race.callouts.push({ text, sub, t: 0, life: 1.6 });
}

/** One fixed step of the race. `playerInput` is the keyboard input struct. */
export function stepRace(race, playerInput, dt) {
  if (race.phase === RACE_DONE) return;
  if (race.phase === RACE_COUNTDOWN) {
    race.countdown -= dt;
    const light = Math.ceil(race.countdown);
    if (race.countdown <= 0) {
      race.phase = RACE_RUNNING;
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
      callout(race, 'GO!', 'Green light — race!');
    } else if (light !== race.lastLight) {
      race.lastLight = light;
    }
    return;
  }

  race.time += dt;
  const player = race.cars[race.playerIndex];
  const playerAbs = player.abs;
  let leaderAbs = 0;
  for (const car of race.cars) leaderAbs = Math.max(leaderAbs, car.abs);

  // Perfect-start watch: place at 10 seconds.
  if (race.time >= 10 && race.placeAt10s === null) {
    updatePlaces(race);
    race.placeAt10s = player.place;
    race.startPlace10s = 8;
  }

  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    // A finished car keeps cruising past the line (slowly, out of the way)
    // instead of freezing on the road where the field would pile into it.
    if (car.finished) {
      const cruise = aiInput(race.drivers[i], dt, race.track, playerAbs, leaderAbs);
      cruise.throttle = Math.min(cruise.throttle, 0.35);
      cruise.brake = 0;
      cruise.drift = false;
      stepCar(car, cruise, dt, race.track, race.trackDef.grip);
      continue;
    }
    const input = i === race.playerIndex ? playerInput : aiInput(race.drivers[i], dt, race.track, playerAbs, leaderAbs);
    const prevAbs = car.abs;
    stepCar(car, input, dt, race.track, race.trackDef.grip);
    // Boost pads: crossing one fires a boost and a callout, once per lap.
    for (const pad of race.pads) {
      const lapStart = car.lap * race.track.total;
      const at = lapStart + pad.at;
      if (pad.takenLap.get(i) !== car.lap && prevAbs < at && car.abs >= at) {
        pad.takenLap.set(i, car.lap);
        car.boostTime = 1.6;
        if (i === race.playerIndex) callout(race, 'BOOST!', '+speed on the pad');
      }
    }
    // Lap counting: crossing the start line after the halfway checkpoint.
    if (car.passedHalf && car.abs >= (car.lap + 1) * race.track.total) {
      car.passedHalf = false;
      car.lap += 1;
      const lapMs = Math.round((race.time - car.lapStart) * 1000);
      car.lapTimes.push(lapMs);
      car.lapStart = race.time;
      if (race.bestLap === null || lapMs < race.bestLap) race.bestLap = lapMs;
      if (i === race.playerIndex) {
        if (car.lap === LAPS - 1) callout(race, 'FINAL LAP!', 'One more — hold it together');
        else if (car.lap < LAPS - 1) callout(race, `LAP ${car.lap + 1}/${LAPS}`, `Lap ${lapMs / 1000}s`);
        if (car.lap === 1) race.wasLastAtLap2 = player.place === 8;
      }
      if (car.lap >= LAPS) {
        car.finished = true;
        car.finishTime = race.time;
        race.finishOrder.push(i);
        if (race.solo || race.finishOrder.length === race.cars.length) finishRace(race);
      }
    }
    if (i === race.playerIndex) {
      if (car.offTrack) race.wentOffTrack = true;
      race.driftMetres = car.driftMetres;
      if (car.drift && car.driftScore > 60 && race.time - (race.lastDriftCall ?? -9) > 2) {
        race.lastDriftCall = race.time;
        callout(race, `DRIFT +${Math.round(car.driftScore)}`, 'Keep it sideways');
      }
    }
  }

  // Collisions between cars.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      if (collideCars(race.cars[i], race.cars[j])) {
        if (i === race.playerIndex || j === race.playerIndex) callout(race, 'SCRAPE!', 'Watch the paint');
      }
    }
  }

  // Places, gaps and the P1 callout.
  const prevPlace = player.place;
  updatePlaces(race);
  if (prevPlace !== 1 && player.place === 1 && race.time > 2) callout(race, 'P1!', 'Leading the race');
  if (player.place === 1) race.ledLaps = Math.max(race.ledLaps, player.lap);

  for (const c of race.callouts) c.t += dt;
  race.callouts = race.callouts.filter((c) => c.t < c.life);
}

/** Rank the cars: finished cars by finish order, the rest by lap progress. */
export function updatePlaces(race) {
  const order = [...race.cars.keys()].sort((a, b) => {
    const ca = race.cars[a];
    const cb = race.cars[b];
    if (ca.finished !== cb.finished) return ca.finished ? -1 : 1;
    if (ca.finished) return race.finishOrder.indexOf(a) - race.finishOrder.indexOf(b);
    return cb.abs - ca.abs;
  });
  const racing = race.cars.filter((c) => !c.finished);
  const leaderAbs = racing.length ? Math.max(...racing.map((c) => c.abs)) : Math.max(...race.cars.map((c) => c.abs));
  order.forEach((idx, rank) => {
    const car = race.cars[idx];
    car.place = rank + 1;
    car.gap = (leaderAbs - car.abs) / 10;
  });
}

/** The race is over: places, coins and the per-race challenge facts. */
function finishRace(race) {
  race.phase = RACE_DONE;
  updatePlaces(race);
  const player = race.cars[race.playerIndex];
  const coins = COINS.finish + (player.place === 1 ? COINS.win : player.place <= 3 ? COINS.podium : 0) + player.ledLaps * COINS.lapLed;
  const bestLapMs = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
  race.results = {
    place: player.place,
    coins,
    time: race.time,
    bestLapMs,
    driftMetres: Math.round(race.driftMetres),
    cleanWin: player.place === 1 && !race.wentOffTrack,
    comeback: player.place === 1 && race.wasLastAtLap2,
    perfectStart: race.placeAt10s !== null && race.placeAt10s <= 5,
    beatPar: bestLapMs !== null && bestLapMs < race.trackDef.parMs,
    order: [...race.cars.keys()].sort((a, b) => race.cars[a].place - race.cars[b].place),
  };
}

/** Race time formatted m:ss.cc */
export function formatTime(seconds) {
  const ms = Math.round(seconds * 1000);
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const c = Math.floor((ms % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

/** Speed in km/h for the readout. */
export function kmh(car) {
  return Math.round(Math.abs(car.speed) * 0.55);
}

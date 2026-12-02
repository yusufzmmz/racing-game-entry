// Car physics, shared by the player and the AI: acceleration, braking,
// speed-dependent steering, drifting on the handbrake, off-track drag and
// boost. One car is one object; the race owns the list of them.
import { angleDiff } from './track.js';

/** A car's live state. `racer` is its RACERS entry, `mods` its multipliers. */
export function createCar(racer, mods, x, y, angle) {
  return {
    racer, mods,
    x, y, angle, speed: 0,
    lap: 0, progress: 0, abs: 0, lastIndex: 0, passedHalf: false,
    offTrack: false, offTrackTime: 0,
    drift: false, driftMetres: 0, driftScore: 0, boost: 0, boostTime: 0,
    scrape: 0, finished: false, finishTime: 0, lapTimes: [], lapStart: 0,
    place: 0, gap: 0, ledLaps: 0,
  };
}

/**
 * Advance one car one step. input is {throttle 0..1, brake 0..1, steer -1..1,
 * drift bool}. Returns events: {scraped, pad} for callouts.
 */
export function stepCar(car, input, dt, track, gripScale) {
  const mods = car.mods;
  const topSpeed = car.racer.topSpeed * mods.top * (car.rubber ?? 1) * (car.boostTime > 0 ? 1.28 : 1);
  const accel = car.racer.accel * mods.accel;
  const grip = car.racer.grip * mods.grip * gripScale;
  const near = track.nearest(car.x, car.y, car.lastIndex);
  car.offTrack = near.gap > track.width / 2 - 4;
  if (car.offTrack) car.offTrackTime += dt;
  else car.offTrackTime = 0;

  // Longitudinal: throttle, brake, reverse, drag, off-track drag.
  if (input.throttle > 0 && car.speed < topSpeed) {
    car.speed += accel * input.throttle * dt * (car.offTrack ? 0.45 : 1);
  }
  if (input.brake > 0) {
    car.speed -= (car.speed > 0 ? 430 : 160) * input.brake * dt;
    if (car.speed < -120) car.speed = -120;
  }
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.12) * dt;
  if (Math.abs(car.speed) < 2 && input.throttle === 0) car.speed = 0;

  // Steering: less turn at speed, more while drifting; grip scales it.
  const speedFactor = 1 / (1 + Math.abs(car.speed) / 420);
  const turnRate = (car.drift ? 4.2 : 3.4) * speedFactor * grip;
  car.angle += input.steer * turnRate * dt * (car.speed < 0 ? -1 : 1);

  // Drift: handbrake slides the car sideways and fills the boost meter.
  car.drift = input.drift && Math.abs(car.speed) > 120;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let moveX = forwardX * car.speed;
  let moveY = forwardY * car.speed;
  if (car.drift) {
    const slip = 0.35;
    const sideX = -forwardY;
    const sideY = forwardX;
    const slide = car.speed * slip * 0.45;
    moveX += sideX * slide * Math.sign(input.steer || 1);
    moveY += sideY * slide * Math.sign(input.steer || 1);
    const metres = (Math.abs(car.speed) * dt) / 10;
    car.driftMetres += metres;
    car.driftScore += Math.abs(car.speed) * dt * 0.12;
    if (car.driftScore >= 100) {
      car.driftScore = 0;
      car.boostTime = 2.2;
    }
  }
  car.x += moveX * dt;
  car.y += moveY * dt;
  if (car.boostTime > 0) car.boostTime -= dt;
  if (car.scrape > 0) car.scrape -= dt;

  // Progress along the lap, from the nearest centreline sample. `abs` is the
  // continuous distance raced (negative behind the start line, grows past
  // each lap), so places never flip at the start-line wrap.
  const total = track.total;
  let delta = near.dist - car.progress;
  if (delta < -total / 2) delta += total;
  if (delta > total / 2) delta -= total;
  car.abs += delta;
  car.progress = near.dist;
  car.lastIndex = near.index;
  if (near.index > track.count * 0.45 && near.index < track.count * 0.55) car.passedHalf = true;
  return { near };
}

/** Push two overlapping cars apart; the slower one loses speed. Returns true on a hit. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 26;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const slower = Math.abs(a.speed) < Math.abs(b.speed) ? a : b;
  slower.speed *= 0.9;
  if (a.scrape <= 0 && b.scrape <= 0) {
    a.scrape = 0.4;
    b.scrape = 0.4;
    return true;
  }
  return false;
}

/** Signed steering needed to aim at a point ahead on the track. */
export function steerToward(car, tx, ty) {
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);
  return Math.max(-1, Math.min(1, diff * 2.2));
}

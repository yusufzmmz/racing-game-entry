// The AI drivers: each follows a racing line (its own lateral offset), brakes
// for the corner ahead, drifts the hairpins, makes small mistakes, and
// rubber-bands gently so the field stays close for a whole race.
import { steerToward } from './physics.js';

/** Per-driver racing state, seeded from the race's random source. */
export function createDriver(car, rng) {
  return {
    car, rng,
    offset: rng.range(-26, 26),
    offsetTarget: rng.range(-26, 26),
    retarget: rng.range(2, 6),
    mistake: 0,
    mistakeIn: rng.range(4, 12),
    skill: car.racer.skill,
  };
}

/**
 * One AI step. `playerAbs` is the player's absolute lap progress and
 * `leaderAbs` the leader's, for rubber-banding. Returns the input struct
 * physics.stepCar takes.
 */
export function aiInput(driver, dt, track, playerAbs, leaderAbs) {
  const car = driver.car;
  const rng = driver.rng;

  // Wander the racing line: retarget the lateral offset every few seconds.
  driver.retarget -= dt;
  if (driver.retarget <= 0) {
    driver.retarget = 3 + rng.next() * 4;
    driver.offsetTarget = (rng.next() * 2 - 1) * 26;
  }
  driver.offset += (driver.offsetTarget - driver.offset) * dt * 0.5;

  // Occasional mistake: a wobble that costs a little speed and line.
  driver.mistakeIn -= dt;
  if (driver.mistakeIn <= 0) {
    driver.mistakeIn = 6 + rng.next() * 10;
    driver.mistake = 0.9 * (1.15 - driver.skill);
  }
  if (driver.mistake > 0) driver.mistake -= dt;

  // Aim at a point ahead on the centreline, offset to this driver's line.
  const lookAhead = 110 + Math.abs(car.speed) * 0.55;
  const target = track.pointAt(car.progress + lookAhead);
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * driver.offset;
  const ty = target.y + ny * driver.offset;
  let steer = steerToward(car, tx, ty);
  if (driver.mistake > 0) steer += Math.sin(driver.mistake * 22) * 0.5;

  // Brake for the corner ahead: sharper corner, earlier braking. The target
  // speed comes from the corner's curvature: a hairpin needs ~90 px/s, a
  // sweeper ~300.
  const corner = track.cornerAhead(car.progress + 60, 260);
  const cornerSpeed = Math.max(95, 350 - corner * 1400);
  let throttle = 1;
  let brake = 0;
  if (Math.abs(car.speed) > cornerSpeed) {
    throttle = 0;
    brake = 0.9;
  }
  // Rubber-band: a car far behind the player gains a little top speed, a car
  // far ahead of the leader loses a little, so the field stays close.
  const abs = car.abs;
  let speedMul = 1;
  if (playerAbs - abs > 260) speedMul = 1.07;
  else if (playerAbs - abs > 120) speedMul = 1.03;
  if (abs - leaderAbs > 260) speedMul = 0.95;
  car.rubber = speedMul;

  // Drift the tight corners when fast enough and skilled enough.
  const drift = corner > 0.09 && Math.abs(car.speed) > 170 && driver.skill > 0.88;
  return { throttle, brake, steer: Math.max(-1, Math.min(1, steer)), drift };
}

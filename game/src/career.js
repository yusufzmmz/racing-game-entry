// What persists between races: coins, garage levels, finished challenges,
// best laps and the Grand Prix standings. Saved to localStorage; a fresh
// browser starts at zero.
import { SAVE_KEY, CHALLENGES, UPGRADES, POINTS, RACERS } from './config.js';

export function freshSave() {
  return {
    coins: 0,
    upgrades: { engine: 0, tires: 0, aero: 0 },
    challenges: {},
    bestLaps: {},
    gp: null,
  };
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const data = JSON.parse(raw);
    return { ...freshSave(), ...data, upgrades: { ...freshSave().upgrades, ...(data.upgrades ?? {}) } };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be off: the career then lasts this visit only.
  }
}

/** Buy the next level of an upgrade line. Returns true when it was bought. */
export function buyUpgrade(save, line) {
  const group = UPGRADES.find((g) => g.line === line);
  const level = save.upgrades[line] ?? 0;
  if (!group || level >= 3) return false;
  const step = group.levels[level];
  if (save.coins < step.cost) return false;
  save.coins -= step.cost;
  save.upgrades[line] = level + 1;
  storeSave(save);
  return true;
}

/**
 * Start a Grand Prix: 4 races in track order, every racer on the points
 * table, the player included.
 */
export function startGrandPrix(save) {
  save.gp = {
    raceIndex: 0,
    points: RACERS.map((r) => ({ id: r.id, points: 0 })),
    done: false,
  };
  storeSave(save);
  return save.gp;
}

/** Add one Grand Prix race's points (by finishing order of racer ids). */
export function applyGpRace(save, orderIds) {
  if (!save.gp) return;
  orderIds.forEach((id, place) => {
    const row = save.gp.points.find((p) => p.id === id);
    if (row) row.points += POINTS[place] ?? 0;
  });
  save.gp.raceIndex += 1;
  if (save.gp.raceIndex >= 4) save.gp.done = true;
  storeSave(save);
}

/** Grand Prix standings, best first. */
export function gpStandings(save) {
  if (!save.gp) return [];
  return [...save.gp.points].sort((a, b) => b.points - a.points);
}

/** The player's place in the Grand Prix standings (1-8), or null. */
export function gpPlayerPlace(save, playerId) {
  const rows = gpStandings(save);
  const idx = rows.findIndex((r) => r.id === playerId);
  return idx === -1 ? null : idx + 1;
}

/**
 * Evaluate the 12 challenges against a finished race's results plus the
 * save. Returns the newly completed challenges (each pays 50 coins).
 */
export function checkChallenges(save, results, trackId, playerId) {
  const done = [];
  for (const ch of CHALLENGES) {
    if (save.challenges[ch.id]) continue;
    let hit = false;
    if (ch.kind === 'podium') hit = results.place <= 3;
    else if (ch.kind === 'win-track') hit = results.place === 1 && trackId === ch.track;
    else if (ch.kind === 'drift-metres') hit = results.driftMetres >= ch.metres;
    else if (ch.kind === 'clean-win') hit = results.cleanWin;
    else if (ch.kind === 'comeback') hit = results.comeback;
    else if (ch.kind === 'lap-record') hit = results.beatPar;
    else if (ch.kind === 'perfect-start') hit = results.perfectStart;
    else if (ch.kind === 'coins-total') hit = save.coins >= ch.coins;
    else if (ch.kind === 'win-gp') hit = gpPlayerPlace(save, playerId) === 1 && save.gp?.done;
    if (hit) {
      save.challenges[ch.id] = true;
      save.coins += 50;
      done.push(ch);
    }
  }
  if (done.length) storeSave(save);
  return done;
}

/** Record a best lap for a track. Returns true when it is a new best. */
export function recordBestLap(save, trackId, lapMs) {
  if (lapMs === null) return false;
  const prev = save.bestLaps[trackId];
  if (prev !== undefined && prev <= lapMs) return false;
  save.bestLaps[trackId] = lapMs;
  storeSave(save);
  return true;
}

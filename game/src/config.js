// Every number the game runs on: canvas size, the 8 named racers, the 4 named
// tracks, the 12 structured challenges, the 9 garage upgrades and the points
// table. Nothing here is copied from another game: names, shapes and numbers
// are Lantern Rush's own.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const STEP = 1 / 60;
export const LAPS = 3;
export const SAVE_KEY = 'lantern-rush-save-v1';

/** Points for places 1-8 in a Grand Prix race. */
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

/** Coins paid for a race result: win / podium / finish / per lap led. */
export const COINS = { win: 100, podium: 60, finish: 30, lapLed: 15, challenge: 50 };

/**
 * The 8 racers. topSpeed is px/s before upgrades, accel px/s^2, grip scales
 * cornering, drift scales how fast the drift meter fills. shape picks the
 * car's silhouette in the renderer, so cars are told apart at a glance.
 */
export const RACERS = [
  { id: 'mira', name: 'Mira Vale', nick: 'Comet', color: '#e8443c', dark: '#8f1d18', shape: 'coupe', topSpeed: 330, accel: 265, grip: 1.0, drift: 1.0, skill: 0.92 },
  { id: 'kaito', name: 'Kaito Mori', nick: 'Drift', color: '#f07d1a', dark: '#8a4410', shape: 'hatch', topSpeed: 322, accel: 275, grip: 0.88, drift: 1.45, skill: 0.9 },
  { id: 'sana', name: 'Sana Reyes', nick: 'Bolt', color: '#f2c200', dark: '#8a6d00', shape: 'formula', topSpeed: 352, accel: 235, grip: 0.98, drift: 0.9, skill: 0.94 },
  { id: 'otto', name: 'Otto Berg', nick: 'Tank', color: '#2f7fe0', dark: '#174a8f', shape: 'truck', topSpeed: 312, accel: 250, grip: 1.14, drift: 0.8, skill: 0.86 },
  { id: 'lila', name: 'Lila Chen', nick: 'Ghost', color: '#9b5de5', dark: '#542a8f', shape: 'coupe', topSpeed: 326, accel: 290, grip: 1.02, drift: 1.05, skill: 0.9 },
  { id: 'ravi', name: 'Ravi Patel', nick: 'Monsoon', color: '#17b8a6', dark: '#0b5f56', shape: 'hatch', topSpeed: 324, accel: 262, grip: 1.08, drift: 0.95, skill: 0.88 },
  { id: 'nadia', name: 'Nadia Haddad', nick: 'Nova', color: '#ef5da8', dark: '#8f2f63', shape: 'formula', topSpeed: 340, accel: 252, grip: 1.0, drift: 1.0, skill: 0.93 },
  { id: 'finn', name: 'Finn Okafor', nick: 'Rocket', color: '#3fae4a', dark: '#1d5c26', shape: 'truck', topSpeed: 348, accel: 240, grip: 0.92, drift: 0.85, skill: 0.87 },
];

/**
 * The 4 tracks. points are the closed centreline's control points in world
 * coordinates; Catmull-Rom in track.js turns them into a smooth loop.
 * grip multiplies every car's cornering on that track; parMs is the target
 * lap for the Lap Record challenge; pads are centreline distances (fractions
 * of the lap) where a boost pad sits.
 */
export const TRACKS = [
  {
    id: 'sunset', name: 'Sunset Oval', place: 'Lantern Bay', condition: 'Dry · Day',
    theme: 'sunset', grip: 1.0, parMs: 11500,
    points: [[330, 180], [640, 150], [950, 180], [1110, 330], [1110, 490], [950, 620], [640, 640], [330, 620], [170, 490], [170, 330]],
    pads: [0.3, 0.78], deco: 'stands',
  },
  {
    id: 'ember', name: 'Ember Hairpins', place: 'Cinder Ridge', condition: 'Dry · Dusk',
    theme: 'ember', grip: 0.97, parMs: 16500,
    points: [[245, 185], [480, 150], [800, 155], [1060, 220], [1120, 400], [1010, 515], [830, 592], [640, 508], [450, 592], [290, 515], [165, 440], [210, 315]],
    pads: [0.22, 0.66], deco: 'tires',
  },
  {
    id: 'lantern', name: 'Lantern S-Curves', place: 'Old Town', condition: 'Dry · Night',
    theme: 'night', grip: 1.0, parMs: 13500,
    points: [[230, 200], [520, 160], [830, 200], [1060, 300], [1100, 480], [920, 610], [620, 640], [360, 600], [190, 500], [220, 330]],
    pads: [0.35, 0.82], deco: 'lanterns',
  },
  {
    id: 'storm', name: 'Storm Coast', place: 'Greywater Point', condition: 'Rain · Wet',
    theme: 'rain', grip: 0.86, parMs: 14000,
    points: [[200, 210], [640, 170], [1080, 200], [1130, 380], [1000, 530], [790, 620], [500, 630], [270, 560], [190, 420]],
    pads: [0.18, 0.58], deco: 'coast',
  },
];

/**
 * The 12 structured challenges. kind is evaluated by race.js / career.js:
 * win-track, win-gp, drift-metres, clean-win, comeback, lap-record,
 * perfect-start, podium, coins-total. Every challenge pays 50 coins.
 */
export const CHALLENGES = [
  { id: 'podium', name: 'First Podium', desc: 'Finish top 3 in any race', kind: 'podium' },
  { id: 'sunset-win', name: 'Sunset Champion', desc: 'Win a race at Sunset Oval', kind: 'win-track', track: 'sunset' },
  { id: 'ember-win', name: 'Hairpin Hero', desc: 'Win a race at Ember Hairpins', kind: 'win-track', track: 'ember' },
  { id: 'lantern-win', name: 'Night Owl', desc: 'Win a race at Lantern S-Curves', kind: 'win-track', track: 'lantern' },
  { id: 'storm-win', name: 'Storm Tamer', desc: 'Win a race at Storm Coast in the rain', kind: 'win-track', track: 'storm' },
  { id: 'drift-250', name: 'Drift King', desc: 'Drift 250 m in a single race', kind: 'drift-metres', metres: 250 },
  { id: 'clean-win', name: 'Clean Racer', desc: 'Win a race without leaving the track', kind: 'clean-win' },
  { id: 'comeback', name: 'Comeback Kid', desc: 'Win after starting lap 2 in last place', kind: 'comeback' },
  { id: 'gp-champ', name: 'Grand Prix Champion', desc: 'Win the Lantern Rush Grand Prix', kind: 'win-gp' },
  { id: 'lap-record', name: 'Lap Record', desc: 'Beat a track par lap time', kind: 'lap-record' },
  { id: 'perfect-start', name: 'Perfect Start', desc: 'Gain 3 places in the first 10 seconds', kind: 'perfect-start' },
  { id: 'coins-500', name: 'Coin Collector', desc: 'Hold 500 coins at once', kind: 'coins-total', coins: 500 },
];

/** Garage upgrades: 3 lines x 3 levels. level is 0-3 owned per line. */
export const UPGRADES = [
  { line: 'engine', name: 'Engine', levels: [
    { name: 'Stage 1 Turbo', cost: 80, top: 1.06, accel: 1.05 },
    { name: 'Stage 2 Turbo', cost: 160, top: 1.12, accel: 1.1 },
    { name: 'Stage 3 Turbo', cost: 280, top: 1.18, accel: 1.16 },
  ] },
  { line: 'tires', name: 'Tires', levels: [
    { name: 'Soft Compound', cost: 70, grip: 1.07 },
    { name: 'Race Slicks', cost: 140, grip: 1.14 },
    { name: 'Lantern Grip+', cost: 240, grip: 1.21 },
  ] },
  { line: 'aero', name: 'Aero', levels: [
    { name: 'Front Splitter', cost: 60, grip: 1.04, top: 1.02 },
    { name: 'Rear Wing', cost: 120, grip: 1.08, top: 1.04 },
    { name: 'Full Aero Kit', cost: 220, grip: 1.12, top: 1.07 },
  ] },
];

/** Multiplier the player's garage gives their car, from owned levels. */
export function upgradeMultipliers(owned) {
  const out = { top: 1, accel: 1, grip: 1 };
  for (const group of UPGRADES) {
    const level = owned[group.line] ?? 0;
    for (let i = 0; i < level; i += 1) {
      const step = group.levels[i];
      if (step.top) out.top *= step.top;
      if (step.accel) out.accel *= step.accel;
      if (step.grip) out.grip *= step.grip;
    }
  }
  return out;
}

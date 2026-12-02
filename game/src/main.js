// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, track select, racer select, garage, race, results and the
// Grand Prix final. ?shot=start|night|rain|results (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, RACERS, TRACKS, LAPS } from './config.js';
import { createRandom } from './random.js';
import { createRace, stepRace } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_BACK, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import {
  drawTitle, drawTrackSelect, drawRacerSelect, drawGarage, drawResults,
  drawGpFinal, drawPaused, hitButton,
} from './screens.js';
import { loadSave, storeSave, buyUpgrade, startGrandPrix, applyGpRace, checkChallenges, recordBestLap } from './career.js';
import { upgradeMultipliers } from './config.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const staged = stageShot(name, seed);
  const race = staged.race;
  // The results shot needs a career save to paint its table.
  const demoSave = loadSave();
  demoSave.coins = 240;
  let painted = 0;
  function paint() {
    if (name === 'results' && race.phase === 'done') {
      renderer.draw(race, SCREEN_OVER, 0);
      drawResults(canvas.getContext('2d'), demoSave, race, [], null);
    } else {
      renderer.draw(race, SCREEN_PLAY, 0);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  window.__game = { screen: 'shot', race };
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const save = loadSave();
  let screen = 'title';
  let buttons = [];
  let mode = 'quick';
  let trackId = TRACKS[0].id;
  let playerId = RACERS[0].id;
  let race = null;
  let raceSeed = seed;
  let newChallenges = [];
  let lastLight = -1;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    const trackDef = TRACKS.find((t) => t.id === trackId);
    const rng = createRandom(raceSeed);
    raceSeed = (raceSeed + 7919) >>> 0;
    const mods = upgradeMultipliers(save.upgrades);
    if (mode === 'tt') {
      const me = RACERS.find((r) => r.id === playerId);
      race = createRace(trackDef, [me], 0, mods, rng, true);
    } else {
      // Shuffled grid, the player always at the back: the race is won by
      // fighting through the field, which is also what the Comeback Kid
      // challenge needs.
      const order = [...RACERS];
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng.next() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const me = order.findIndex((r) => r.id === playerId);
      [order[me], order[order.length - 1]] = [order[order.length - 1], order[me]];
      const playerIndex = order.findIndex((r) => r.id === playerId);
      race = createRace(trackDef, order, playerIndex, mods, rng, false);
    }
    screen = 'race';
    lastLight = -1;
    announce(`Racing at ${trackDef.name}. 3 laps.`);
  }

  function onRaceDone() {
    const res = race.results;
    const player = race.cars[race.playerIndex];
    save.coins += res.coins;
    recordBestLap(save, race.trackDef.id, res.bestLapMs);
    if (mode === 'gp' && save.gp) {
      const orderIds = res.order.map((idx) => race.cars[idx].racer.id);
      applyGpRace(save, orderIds);
    }
    newChallenges = checkChallenges(save, res, race.trackDef.id, playerId);
    storeSave(save);
    screen = 'results';
    audio.finish();
    announce(`Race over. You finished P${res.place}. ${res.coins} coins.`);
  }

  function step() {
    if (screen !== 'race' || !race) return;
    if (race.phase === 'countdown') {
      const light = 3 - Math.floor(race.countdown);
      if (light !== lastLight) {
        lastLight = light;
        audio.countdown(light >= 3);
      }
    }
    stepRace(race, input.drive(), STEP);
    audio.engine(Math.min(1, Math.abs(race.cars[race.playerIndex].speed) / 340));
    if (race.phase === 'done') onRaceDone();
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    const id = hitButton(buttons, click);
    if (!id) return;
    audio.click();
    if (screen === 'title') {
      if (id === 'mode-gp') {
        mode = 'gp';
        startGrandPrix(save);
        trackId = TRACKS[0].id;
        screen = 'racer';
      } else if (id === 'mode-quick') {
        mode = 'quick';
        screen = 'track';
      } else if (id === 'mode-tt') {
        mode = 'tt';
        screen = 'track';
      } else if (id === 'garage') {
        screen = 'garage';
      }
    } else if (screen === 'track') {
      if (id === 'back') screen = 'title';
      else if (id.startsWith('track-')) {
        trackId = id.slice(6);
        screen = 'racer';
      }
    } else if (screen === 'racer') {
      if (id === 'back') screen = mode === 'gp' ? 'title' : 'track';
      else if (id.startsWith('racer-')) {
        playerId = id.slice(6);
        startRace();
      }
    } else if (screen === 'garage') {
      if (id === 'back') screen = 'title';
      else if (id.startsWith('buy-')) buyUpgrade(save, id.slice(4));
    } else if (screen === 'results') {
      if (id === 'gp-next') {
        trackId = TRACKS[save.gp.raceIndex].id;
        startRace();
      } else if (id === 'gp-final') {
        screen = 'gpfinal';
      } else if (id === 'again') {
        startRace();
      } else if (id === 'menu') {
        screen = 'title';
      }
    } else if (screen === 'gpfinal') {
      if (id === 'menu') screen = 'title';
    } else if (screen === 'paused') {
      if (id === 'resume') screen = 'race';
      else if (id === 'quit') screen = 'title';
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE && screen === 'race') screen = 'paused';
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') screen = 'race';
    if (actions & ACTION_BACK && screen !== 'title' && screen !== 'race') screen = 'title';
  }

  function draw() {
    const ctx = canvas.getContext('2d');
    if (screen === 'title') buttons = drawTitle(ctx, save);
    else if (screen === 'track') buttons = drawTrackSelect(ctx, save, mode);
    else if (screen === 'racer') buttons = drawRacerSelect(ctx, save, trackId);
    else if (screen === 'garage') buttons = drawGarage(ctx, save);
    else if (screen === 'race' && race) renderer.draw(race, SCREEN_PLAY, STEP);
    else if (screen === 'paused' && race) {
      renderer.draw(race, SCREEN_PLAY, 0);
      buttons = drawPaused(ctx);
    } else if (screen === 'results' && race) {
      renderer.draw(race, SCREEN_OVER, 0);
      buttons = drawResults(ctx, save, race, newChallenges, mode === 'gp' ? save.gp : null);
    } else if (screen === 'gpfinal') {
      buttons = drawGpFinal(ctx, save, playerId);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClick();
    handleActions();
    if (screen === 'race') {
      while (accumulator >= STEP && screen === 'race') {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    draw();
    window.__game = { screen, race, save };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'race') screen = 'paused';
  });

  announce('Lantern Rush. Pick a mode to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

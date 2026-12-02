// The menu screens: title, track select, racer select, garage, results and
// Grand Prix standings. Each draw returns the clickable buttons it painted
// as {id, x, y, w, h} so main.js can answer clicks.
import { VIEW_WIDTH, VIEW_HEIGHT, RACERS, TRACKS, CHALLENGES, UPGRADES, POINTS } from './config.js';
import { formatTime } from './race.js';
import { gpStandings } from './career.js';
import { buildTrack } from './track.js';

function button(ctx, x, y, w, h, label, opts = {}) {
  const prevAlign = ctx.textAlign;
  ctx.fillStyle = opts.hot ? '#ffd23e' : opts.dim ? '#3a3f46' : '#2f7fe0';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = opts.hot ? '#111' : '#fff';
  ctx.font = `bold ${opts.small ? 15 : 19}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + (opts.small ? 5 : 7));
  ctx.textAlign = prevAlign;
  return { id: opts.id, x, y, w, h };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,22,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function header(ctx, title, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(title, VIEW_WIDTH / 2, 78);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(sub, VIEW_WIDTH / 2, 108);
  }
}

function coinsLine(ctx, save) {
  const done = CHALLENGES.filter((c) => save.challenges[c.id]).length;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`🪙 ${save.coins} coins   ·   ${done}/12 challenges`, VIEW_WIDTH - 24, 34);
}

/** Miniature of a track's centreline inside a card, drawn from the real spline. */
function miniTrack(ctx, track, x, y, w, h) {
  const pts = track.pts;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]);
    maxY = Math.max(maxY, p[1]);
  }
  const sx = w / (maxX - minX);
  const sy = h / (maxY - minY);
  const s = Math.min(sx, sy) * 0.9;
  const ox = x + (w - (maxX - minX) * s) / 2 - minX * s;
  const oy = y + (h - (maxY - minY) * s) / 2 - minY * s;
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0] * s + ox, p[1] * s + oy) : ctx.lineTo(p[0] * s + ox, p[1] * s + oy)));
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(pts[0][0] * s + ox, pts[0][1] * s + oy, 5, 0, Math.PI * 2);
  ctx.fill();
}

function statBar(ctx, x, y, w, label, value, max) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ccc';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#333';
  ctx.fillRect(x + 62, y - 9, w - 62, 8);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(x + 62, y - 9, (w - 62) * Math.min(1, value / max), 8);
}

export function drawTitle(ctx, save) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Lantern dots drifting across the title.
  for (let i = 0; i < 24; i += 1) {
    const x = (i * 173) % VIEW_WIDTH;
    const y = 130 + ((i * 97) % 480);
    ctx.fillStyle = `rgba(255,${180 + (i % 3) * 20},62,${0.25 + (i % 4) * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, 4 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('LANTERN RUSH', VIEW_WIDTH / 2, 200);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('8 racers  ·  4 tracks  ·  12 challenges  ·  3 modes', VIEW_WIDTH / 2, 244);
  ctx.fillStyle = '#bbb';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Brake early. Drift the hairpins. Own the night.', VIEW_WIDTH / 2, 276);
  coinsLine(ctx, save);
  const buttons = [];
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 170, 320, 340, 52, 'GRAND PRIX — 4 races', { id: 'mode-gp', hot: true }));
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 170, 384, 340, 52, 'QUICK RACE', { id: 'mode-quick' }));
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 170, 448, 340, 52, 'TIME TRIAL — beat the par', { id: 'mode-tt' }));
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 170, 512, 340, 52, 'GARAGE — upgrades', { id: 'garage' }));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#999';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Drive: ↑ accelerate · ↓ brake · ← → steer · SPACE drift/boost · P pause', VIEW_WIDTH / 2, 606);
  ctx.fillText('Mouse: click the menus. Every race is 3 laps. The last lap is where it is won.', VIEW_WIDTH / 2, 630);
  return buttons;
}

export function drawTrackSelect(ctx, save, mode) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  header(ctx, 'PICK A TRACK', mode === 'tt' ? 'Time Trial — 3 laps alone against the par' : 'Quick Race — 3 laps, 8 racers');
  coinsLine(ctx, save);
  const buttons = [];
  TRACKS.forEach((t, i) => {
    const x = 60 + i * 300;
    const y = 140;
    panel(ctx, x, y, 280, 380);
    miniTrack(ctx, buildTrack(t), x + 20, y + 16, 240, 150);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(t.name, x + 18, y + 210);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${t.place} · ${t.condition}`, x + 18, y + 238);
    ctx.fillStyle = '#ccc';
    ctx.font = '14px system-ui, sans-serif';
    const best = save.bestLaps[t.id];
    ctx.fillText(`Par lap ${formatTime(t.parMs / 1000)}`, x + 18, y + 266);
    ctx.fillText(best ? `Your best ${formatTime(best / 1000)}` : 'Your best — not set yet', x + 18, y + 290);
    buttons.push(button(ctx, x + 18, y + 320, 244, 44, 'RACE HERE', { id: `track-${t.id}`, hot: true }));
  });
  buttons.push(button(ctx, 60, 560, 160, 44, '← BACK', { id: 'back', dim: true }));
  return buttons;
}

export function drawRacerSelect(ctx, save, trackId) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const track = TRACKS.find((t) => t.id === trackId);
  header(ctx, 'PICK YOUR RACER', track ? `${track.name} · ${track.place}` : 'Grand Prix');
  coinsLine(ctx, save);
  const buttons = [];
  RACERS.forEach((r, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 60 + col * 300;
    const y = 140 + row * 240;
    panel(ctx, x, y, 280, 220);
    // Car preview.
    ctx.save();
    ctx.translate(x + 140, y + 44);
    ctx.fillStyle = r.dark;
    ctx.beginPath();
    ctx.roundRect(-52, -14, 104, 28, 10);
    ctx.fill();
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.roundRect(-38, -10, 76, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.roundRect(-6, -8, 28, 16, 4);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`${r.name} “${r.nick}”`, x + 16, y + 104);
    statBar(ctx, x + 16, y + 130, 248, 'Top speed', r.topSpeed, 360);
    statBar(ctx, x + 16, y + 152, 248, 'Accel', r.accel, 300);
    statBar(ctx, x + 16, y + 174, 248, 'Grip', r.grip, 1.2);
    statBar(ctx, x + 16, y + 196, 248, 'Drift', r.drift, 1.5);
    buttons.push(button(ctx, x + 16, y + 206, 0, 0, '', { id: `racer-${r.id}` }));
    // The whole card is the button: fix its rect to the card.
    buttons[buttons.length - 1] = { id: `racer-${r.id}`, x, y, w: 280, h: 220 };
  });
  buttons.push(button(ctx, 60, 640, 160, 44, '← BACK', { id: 'back', dim: true }));
  return buttons;
}

export function drawGarage(ctx, save) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  header(ctx, 'GARAGE', 'Coins from races buy speed. Upgrades apply to your car in every mode.');
  coinsLine(ctx, save);
  const buttons = [];
  UPGRADES.forEach((group, gi) => {
    const x = 60 + gi * 400;
    panel(ctx, x, 140, 380, 340);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(group.name, x + 20, 182);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '15px system-ui, sans-serif';
    const level = save.upgrades[group.line] ?? 0;
    ctx.fillText(`Owned: level ${level} / 3`, x + 20, 208);
    group.levels.forEach((step, li) => {
      const y = 240 + li * 72;
      const owned = li < level;
      const next = li === level;
      ctx.fillStyle = owned ? '#3fae4a' : next ? '#fff' : '#888';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(`${owned ? '✓ ' : ''}${step.name}`, x + 20, y);
      ctx.fillStyle = '#ccc';
      ctx.font = '14px system-ui, sans-serif';
      const bits = [];
      if (step.top) bits.push(`top +${Math.round((step.top - 1) * 100)}%`);
      if (step.accel) bits.push(`accel +${Math.round((step.accel - 1) * 100)}%`);
      if (step.grip) bits.push(`grip +${Math.round((step.grip - 1) * 100)}%`);
      ctx.fillText(bits.join(' · '), x + 20, y + 22);
      if (next) {
        buttons.push(button(ctx, x + 240, y - 16, 120, 40, `${step.cost} coins`, { id: `buy-${group.line}`, small: true, hot: save.coins >= step.cost, dim: save.coins < step.cost }));
      }
    });
  });
  buttons.push(button(ctx, 60, 560, 160, 44, '← BACK', { id: 'back', dim: true }));
  return buttons;
}

export function drawResults(ctx, save, race, newChallenges, gp) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const res = race.results;
  const player = race.cars[race.playerIndex];
  const won = res.place === 1;
  header(ctx, won ? 'YOU WIN!' : `P${res.place} — RACE OVER`, `${race.trackDef.name} · ${race.trackDef.place}`);
  coinsLine(ctx, save);
  const buttons = [];
  panel(ctx, 60, 140, 560, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FINISHING ORDER', 84, 176);
  res.order.forEach((idx, rank) => {
    const car = race.cars[idx];
    const y = 206 + rank * 30;
    ctx.fillStyle = car.racer.color;
    ctx.fillRect(84, y - 12, 14, 14);
    ctx.fillStyle = idx === race.playerIndex ? '#ffd23e' : '#fff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`${rank + 1}  ${car.racer.name} “${car.racer.nick}”`, 108, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ccc';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : '—', 596, y);
    ctx.textAlign = 'left';
  });
  panel(ctx, 660, 140, 560, 300);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('YOUR RACE', 684, 176);
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    `Place: P${res.place} of 8`,
    `Best lap: ${res.bestLapMs ? formatTime(res.bestLapMs / 1000) : '—'} (par ${formatTime(race.trackDef.parMs / 1000)})`,
    `Drifted: ${res.driftMetres} m`,
    `Coins earned: +${res.coins}`,
    res.cleanWin ? 'Clean win — never left the track!' : '',
    res.comeback ? 'Comeback Kid — won from last at lap 2!' : '',
    res.perfectStart ? 'Perfect Start — gained 3 places early!' : '',
  ].filter(Boolean);
  lines.forEach((line, i) => ctx.fillText(line, 684, 210 + i * 28));
  if (newChallenges.length) {
    ctx.fillStyle = '#3fae4a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`Challenge unlocked: ${newChallenges.map((c) => c.name).join(', ')} (+50 coins each)`, 684, 210 + lines.length * 28 + 6);
  }
  let y = 480;
  if (gp) {
    const rows = gpStandings(save);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`GRAND PRIX — after race ${save.gp.raceIndex} of 4`, VIEW_WIDTH / 2, y);
    y += 30;
    ctx.font = '17px system-ui, sans-serif';
    rows.slice(0, 4).forEach((row, i) => {
      const r = RACERS.find((x) => x.id === row.id);
      ctx.fillStyle = row.id === race.cars[race.playerIndex].racer.id ? '#ffd23e' : '#fff';
      ctx.fillText(`${i + 1}. ${r.name} — ${row.points} pts`, VIEW_WIDTH / 2, y + i * 26);
    });
    y += 4 * 26 + 16;
  }
  if (gp && !save.gp.done) buttons.push(button(ctx, VIEW_WIDTH / 2 - 180, y, 360, 52, 'NEXT RACE →', { id: 'gp-next', hot: true }));
  else if (gp && save.gp.done) buttons.push(button(ctx, VIEW_WIDTH / 2 - 180, y, 360, 52, 'SEE FINAL STANDINGS', { id: 'gp-final', hot: true }));
  else buttons.push(button(ctx, VIEW_WIDTH / 2 - 180, y, 360, 52, 'RACE AGAIN', { id: 'again', hot: true }));
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 180, y + 64, 360, 44, 'MENU', { id: 'menu', dim: true }));
  return buttons;
}

export function drawGpFinal(ctx, save, playerId) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const rows = gpStandings(save);
  const place = rows.findIndex((r) => r.id === playerId) + 1;
  header(ctx, place === 1 ? 'GRAND PRIX CHAMPION!' : `GRAND PRIX — P${place}`, 'Lantern Rush · 4 races · 8 racers');
  coinsLine(ctx, save);
  const buttons = [];
  panel(ctx, VIEW_WIDTH / 2 - 300, 150, 600, 330);
  rows.forEach((row, i) => {
    const r = RACERS.find((x) => x.id === row.id);
    const y = 196 + i * 36;
    ctx.fillStyle = row.id === playerId ? '#ffd23e' : '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.name} “${r.nick}”`, VIEW_WIDTH / 2 - 276, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${row.points} pts`, VIEW_WIDTH / 2 + 276, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ccc';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(place === 1 ? 'Champion! The “Grand Prix Champion” challenge pays +50 coins.' : 'The champion takes the crown. Race again to take it.', VIEW_WIDTH / 2, 520);
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 180, 560, 360, 52, 'MENU', { id: 'menu', hot: true }));
  return buttons;
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, 300);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('P or click Resume to keep racing.', VIEW_WIDTH / 2, 340);
  const buttons = [];
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 110, 380, 220, 52, 'RESUME', { id: 'resume', hot: true }));
  buttons.push(button(ctx, VIEW_WIDTH / 2 - 110, 448, 220, 44, 'QUIT TO MENU', { id: 'quit', dim: true }));
  return buttons;
}

export function hitButton(buttons, click) {
  if (!click) return null;
  for (const b of buttons) {
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) return b.id;
  }
  return null;
}

export { POINTS };

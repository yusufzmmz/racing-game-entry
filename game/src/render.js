// The race renderer: terrain, the track with its kerbs and start line, boost
// pads, the 8 cars in their own silhouettes, drift smoke, weather, and the
// HUD (lap, position, speed, times, position tower, callouts, countdown).
import { VIEW_WIDTH, VIEW_HEIGHT, RACERS, TRACKS } from './config.js';
import { formatTime, kmh } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const THEMES = {
  sunset: { ground: '#5d7a3a', ground2: '#4c6830', asphalt: '#3c3f46', line: '#e8e8e8', sky: '#f2a35e' },
  ember: { ground: '#6b4a35', ground2: '#593d2b', asphalt: '#3a3a40', line: '#ffd9a0', sky: '#c96a3a' },
  night: { ground: '#1d2b45', ground2: '#16223a', asphalt: '#2e3440', line: '#d8e2f2', sky: '#0e1526' },
  rain: { ground: '#46604e', ground2: '#3a5242', asphalt: '#33373d', line: '#e8e8e8', sky: '#5d6d72' },
};

/** Deterministic decoration spots: seeded by track id, away from the road. */
function decoSpots(track, seed, count) {
  const spots = [];
  let s = seed;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = 30 + rnd() * (VIEW_WIDTH - 60);
    const y = 30 + rnd() * (VIEW_HEIGHT - 60);
    const near = track.nearest(x, y);
    if (near.gap < track.width / 2 + 26) continue;
    spots.push({ x, y, kind: rnd() < 0.6 ? 'tree' : 'rock', size: 8 + rnd() * 14 });
  }
  return spots;
}

function drawCar(ctx, car, isPlayer) {
  const r = car.racer;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (isPlayer) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = r.dark;
  if (r.shape === 'formula') {
    ctx.fillRect(-18, -7, 36, 14);
    ctx.fillRect(-20, -11, 5, 22);
    ctx.fillRect(14, -11, 5, 22);
  } else if (r.shape === 'truck') {
    ctx.fillRect(-19, -9, 38, 18);
    ctx.fillRect(-19, -9, 12, 18);
  } else if (r.shape === 'hatch') {
    ctx.beginPath();
    ctx.roundRect(-16, -9, 32, 18, 7);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(-18, -8, 36, 16, 6);
    ctx.fill();
  }
  ctx.fillStyle = r.color;
  if (r.shape === 'formula') {
    ctx.beginPath();
    ctx.roundRect(-12, -5, 24, 10, 4);
    ctx.fill();
  } else if (r.shape === 'truck') {
    ctx.fillRect(-6, -7, 14, 14);
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(-16, -6, 8, 12);
  } else {
    ctx.beginPath();
    ctx.roundRect(-13, -6, 26, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.roundRect(-2, -5, 10, 10, 3);
    ctx.fill();
  }
  // Headlights.
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(15, -6, 3, 3);
  ctx.fillRect(15, 3, 3, 3);
  ctx.restore();
  // Name tag above the player and the leader.
  if (isPlayer || car.place === 1) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = `${r.nick} · P${car.place}`;
    const w = ctx.measureText(label).width + 10;
    ctx.fillRect(car.x - w / 2, car.y - 34, w, 15);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, car.x, car.y - 22);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const decoCache = new Map();
  let rainT = 0;

  function trackPath(track) {
    ctx.beginPath();
    ctx.moveTo(track.pts[0][0], track.pts[0][1]);
    for (let i = 1; i < track.count; i += 1) ctx.lineTo(track.pts[i][0], track.pts[i][1]);
    ctx.closePath();
  }

  function drawTrack(race) {
    const track = race.track;
    const theme = THEMES[race.trackDef.theme];
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    grad.addColorStop(0, theme.ground);
    grad.addColorStop(1, theme.ground2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    if (!decoCache.has(race.trackDef.id)) decoCache.set(race.trackDef.id, decoSpots(track, race.trackDef.id.length * 977 + 13, 46));
    for (const s of decoCache.get(race.trackDef.id)) {
      if (s.kind === 'tree') {
        ctx.fillStyle = race.trackDef.theme === 'night' ? '#0f2a1a' : '#2e5d23';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.arc(s.x - 3, s.y - 3, s.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#7a7a72';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Kerb, asphalt, edge lines, centre dashes.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    trackPath(track);
    ctx.strokeStyle = '#c33';
    ctx.lineWidth = track.width + 12;
    ctx.stroke();
    trackPath(track);
    ctx.strokeStyle = theme.asphalt;
    ctx.lineWidth = track.width;
    ctx.stroke();
    trackPath(track);
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 26]);
    ctx.stroke();
    ctx.setLineDash([]);
    trackPath(track);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Boost pads: glowing chevrons across the road.
    for (const pad of race.pads) {
      const p = track.pointAt(pad.at);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(0,229,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(-8, -track.width / 2 + 6);
      ctx.lineTo(8, -track.width / 2 + 6);
      ctx.lineTo(0, -track.width / 2 + 26);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, track.width / 2 - 26);
      ctx.lineTo(8, track.width / 2 - 26);
      ctx.lineTo(0, track.width / 2 - 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Chequered start line + gantry.
    const s0 = track.pointAt(0);
    ctx.save();
    ctx.translate(s0.x, s0.y);
    ctx.rotate(s0.angle);
    for (let row = -2; row < 2; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(col * 4 - 8, row * (track.width / 4) + 0, 4, track.width / 4);
      }
    }
    ctx.restore();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText('START', s0.x, s0.y - track.width / 2 - 8);
  }

  function drawHud(race) {
    const player = race.cars[race.playerIndex];
    const lapNow = Math.min(player.lap + 1, race.laps);
    // Top-left: lap + race time + best lap.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(12, 12, 250, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`LAP ${lapNow}/${race.laps}`, 24, 42);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`TIME ${formatTime(race.time)}`, 24, 64);
    // Top-centre: position (or SOLO in a Time Trial).
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW_WIDTH / 2 - 90, 12, 180, 64);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(race.solo ? 'SOLO' : `P${player.place}`, VIEW_WIDTH / 2, 52);
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(race.solo ? 'Time Trial' : `of ${race.cars.length} · ${race.trackDef.name}`, VIEW_WIDTH / 2, 68);
    // Top-right: best lap + speed of the moment.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW_WIDTH - 262, 12, 250, 64);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`BEST ${player.lapTimes.length ? formatTime(Math.min(...player.lapTimes) / 1000) : '--:--.--'}`, VIEW_WIDTH - 24, 42);
    ctx.fillText(`PAR ${formatTime(race.trackDef.parMs / 1000)}`, VIEW_WIDTH - 24, 64);
    // Bottom-left: speed + boost meter.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(12, VIEW_HEIGHT - 98, 240, 86);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`${kmh(player)}`, 24, VIEW_HEIGHT - 44);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('km/h', 110, VIEW_HEIGHT - 44);
    ctx.fillStyle = '#222';
    ctx.fillRect(24, VIEW_HEIGHT - 40, 180, 10);
    ctx.fillStyle = player.boostTime > 0 ? '#00e5ff' : '#ffd23e';
    ctx.fillRect(24, VIEW_HEIGHT - 40, 180 * Math.min(1, player.driftScore / 100 + (player.boostTime > 0 ? 1 : 0)), 10);
    ctx.fillStyle = '#fff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(player.boostTime > 0 ? 'BOOST!' : 'DRIFT METER — hold SPACE in corners', 24, VIEW_HEIGHT - 20);
    // Right: position tower.
    ctx.textAlign = 'left';
    const order = [...race.cars.keys()].sort((a, b) => race.cars[a].place - race.cars[b].place);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW_WIDTH - 172, 92, 160, order.length * 24 + 12);
    order.forEach((idx, rank) => {
      const car = race.cars[idx];
      const y = 92 + 22 + rank * 24;
      ctx.fillStyle = car.racer.color;
      ctx.fillRect(VIEW_WIDTH - 164, y - 11, 12, 12);
      ctx.fillStyle = idx === race.playerIndex ? '#ffd23e' : '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`${rank + 1} ${car.racer.nick}`, VIEW_WIDTH - 146, y);
      ctx.fillStyle = '#ccc';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(rank === 0 ? 'LEADER' : `+${car.gap.toFixed(1)}m`, VIEW_WIDTH - 20, y);
      ctx.textAlign = 'left';
    });
    // Callouts, stacked so two at once never print over each other.
    ctx.textAlign = 'center';
    race.callouts.forEach((c, ci) => {
      const alpha = 1 - c.t / c.life;
      const y = 190 + ci * 56;
      ctx.globalAlpha = Math.min(1, alpha * 2);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText(c.text, VIEW_WIDTH / 2, y);
      if (c.sub) {
        ctx.fillStyle = '#fff';
        ctx.font = '18px system-ui, sans-serif';
        ctx.fillText(c.sub, VIEW_WIDTH / 2, y + 28);
      }
      ctx.globalAlpha = 1;
    });
    // Countdown lights.
    if (race.phase === 'countdown') {
      const lit = 3 - Math.floor(race.countdown);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(VIEW_WIDTH / 2 - 110, 250, 220, 70);
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = i < lit ? '#ff2d2d' : '#5a2020';
        ctx.beginPath();
        ctx.arc(VIEW_WIDTH / 2 - 70 + i * 70, 285, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawWeather(race, dt) {
    if (race.trackDef.theme === 'rain') {
      rainT += dt;
      ctx.strokeStyle = 'rgba(200,220,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 60; i += 1) {
        const x = ((i * 173 + rainT * 900) % (VIEW_WIDTH + 40)) - 20;
        const y = ((i * 97 + rainT * 1400) % (VIEW_HEIGHT + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 18);
        ctx.stroke();
      }
    }
    if (race.trackDef.theme === 'night') {
      ctx.fillStyle = 'rgba(6,10,24,0.35)';
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      const player = race.cars[race.playerIndex];
      const grad = ctx.createRadialGradient(player.x, player.y, 40, player.x, player.y, 260);
      grad.addColorStop(0, 'rgba(255,240,180,0.20)');
      grad.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(player.x - 260, player.y - 260, 520, 520);
    }
  }

  function draw(race, screen, dt = 0) {
    drawTrack(race);
    // Drift smoke + boost flames.
    for (const car of race.cars) {
      if (car.drift && Math.abs(car.speed) > 100) {
        particles.push({ x: car.x - Math.cos(car.angle) * 16, y: car.y - Math.sin(car.angle) * 16, t: 0, life: 0.7 });
      }
      if (car.boostTime > 0) {
        particles.push({ x: car.x - Math.cos(car.angle) * 20, y: car.y - Math.sin(car.angle) * 20, t: 0, life: 0.3, flame: true });
      }
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.t += dt;
      if (p.t >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = p.flame ? '#ff9d00' : '#cfcfcf';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + p.t * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < race.cars.length; i += 1) drawCar(ctx, race.cars[i], i === race.playerIndex);
    drawWeather(race, dt);
    if (screen !== SCREEN_OVER) drawHud(race);
  }

  return { draw, drawCar, drawTrack, drawHud };
}

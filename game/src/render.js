// Everything the eye sees: the track, the cars, the HUD and every menu, all on one
// canvas. The world is drawn north-up with the camera on the player; menus draw the
// track itself as a preview so a track is recognisable at a glance.
import { FIELD, PALETTE, FONT, RACE, ROAD } from './config.js';
import { formatSpeedKmh, formatTime } from './race.js';
import { trackHeading } from './tracks.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_TRACKS = 'tracks';
export const SCREEN_CARS = 'cars';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';
export const SCREEN_CHAMP = 'champ';

const WORLD_SCALE = 7;

/** Offset polyline points by `d` metres along the centreline normals. */
function offsetPoints(points, d) {
  const n = points.length;
  const out = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = points[(i - 1 + n) % n];
    const b = points[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    out[i] = [points[i][0] + (-dy / len) * d, points[i][1] + (dx / len) * d];
  }
  return out;
}

function tracePath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function button(ctx, x, y, w, h, label, opts = {}) {
  const { accent = false, small = false } = opts;
  ctx.fillStyle = accent ? PALETTE.accent : PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = accent ? '#ffd54f' : PALETTE.panelEdge;
  ctx.lineWidth = accent ? 2 : 1;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + (small ? 5 : 8), small ? 16 : 22, accent ? '#1a1a1a' : PALETTE.text, 'bold', 'center');
  return { x, y, w, h, id: label };
}

/** Draw the track (grass, asphalt, curbs, centre dashes, start line) in world space. */
function drawTrackShape(ctx, track, scale) {
  const half = ROAD.halfWidth;
  // Grass.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(-4000, -4000, 9000, 9000);
  // Mow stripes: wide alternating bands across the whole map.
  ctx.fillStyle = PALETTE.grassLight;
  for (let i = -6; i < 8; i += 2) ctx.fillRect(-4000, i * 320, 9000, 320);
  // Asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, track.points);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = half * 2 * scale;
  ctx.stroke();
  // Curbs: red and white dashes on both edges.
  for (const side of [-1, 1]) {
    const edge = offsetPoints(track.points, side * half);
    tracePath(ctx, edge);
    ctx.strokeStyle = PALETTE.curbRed;
    ctx.lineWidth = 1.6 * scale;
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.stroke();
    tracePath(ctx, edge);
    ctx.strokeStyle = PALETTE.curbWhite;
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.lineDashOffset = 4 * scale;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }
  // Centre dashes.
  tracePath(ctx, track.points);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.5 * scale;
  ctx.setLineDash([6 * scale, 9 * scale]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Start / finish line: a checkered band across the road at point 0.
  const p = track.points[0];
  const heading = trackHeading(track, 0);
  const nx = -Math.sin(heading);
  const ny = Math.cos(heading);
  const cols = 8;
  const rows = 2;
  const cell = (half * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const across = -half + c * cell;
      const along = r * 1.6 - 1.6;
      const cx = p[0] + Math.cos(heading) * along + nx * across;
      const cy = p[1] + Math.sin(heading) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startCheck : PALETTE.startLine;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      ctx.fillRect(0, 0, 1.6, cell);
      ctx.restore();
    }
  }
}

function drawCar(ctx, entry, scale, isPlayer) {
  const s = entry.state;
  const L = ROAD.carLength * scale;
  const W = ROAD.carWidth * scale;
  // Soft shadow, so the car sits on the road.
  ctx.save();
  ctx.translate(s.x + 0.7, s.y + 1.1);
  ctx.rotate(s.heading);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -L / 2, -W / 2, L, W, 4);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  if (isPlayer) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 0.7;
    roundRect(ctx, -L / 2 - 1.2, -W / 2 - 1.2, L + 2.4, W + 2.4, 5);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = s.car.color;
  roundRect(ctx, -L / 2, -W / 2, L, W, 4);
  ctx.fill();
  // Nose stripe, cockpit, rear wing.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(L * 0.18, -W * 0.14, L * 0.2, W * 0.28);
  ctx.fillStyle = '#1b2430';
  roundRect(ctx, -L * 0.08, -W * 0.3, L * 0.34, W * 0.6, 3);
  ctx.fill();
  ctx.fillStyle = '#1b2430';
  ctx.fillRect(-L / 2 - 1, -W / 2 - 1, 2.5, W + 2);
  // Headlights.
  ctx.fillStyle = '#fff9c4';
  ctx.fillRect(L / 2 - 1.5, -W / 2 + 1, 1.5, 3);
  ctx.fillRect(L / 2 - 1.5, W / 2 - 4, 1.5, 3);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.45;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 + (1 - p.life / p.maxLife) * 2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Fit a track's bounds into a box; returns {scale, ox, oy} for world->box mapping. */
function fitTransform(track, bx, by, bw, bh, pad = 12) {
  const b = track.bounds;
  const scale = Math.min((bw - pad * 2) / b.width, (bh - pad * 2) / b.height);
  return {
    scale,
    ox: bx + (bw - b.width * scale) / 2 - b.minX * scale,
    oy: by + (bh - b.height * scale) / 2 - b.minY * scale,
  };
}

function drawMinimap(ctx, track, drivers, bx, by, bw, bh) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  const t = fitTransform(track, bx + 8, by + 8, bw - 16, bh - 16, 4);
  ctx.save();
  ctx.translate(t.ox, t.oy);
  ctx.scale(t.scale, t.scale);
  tracePath(ctx, track.points);
  ctx.strokeStyle = '#8b93a3';
  ctx.lineWidth = 2.5 / t.scale;
  ctx.lineJoin = 'round';
  ctx.stroke();
  for (const entry of drivers) {
    ctx.fillStyle = entry.isPlayer ? PALETTE.gold : entry.car.color;
    ctx.beginPath();
    ctx.arc(entry.state.x, entry.state.y, (entry.isPlayer ? 5 : 3.5) / t.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  text(ctx, track.name.toUpperCase(), bx + 10, by + bh - 8, 11, PALETTE.muted, 'bold');
}

function drawHud(ctx, race, player, bestLap) {
  const W = FIELD.width;
  const H = FIELD.height;
  // Top-left: lap and position.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, 16, 14, 250, 86, 10);
  ctx.fill();
  text(ctx, `LAP ${Math.min(player.lap + 1, RACE.laps)}/${RACE.laps}`, 30, 48, 30, PALETTE.text);
  text(ctx, `P${player.position} / ${race.drivers.length}`, 30, 84, 22, player.position === 1 ? PALETTE.gold : PALETTE.accent2);
  if (player.lap === RACE.laps - 1 && !player.finished) text(ctx, 'FINAL LAP', 168, 48, 18, PALETTE.danger);
  // Top-centre: race time.
  text(ctx, formatTime(race.time), W / 2, 52, 30, PALETTE.text, 'bold', 'center');
  text(ctx, 'RACE TIME', W / 2, 76, 12, PALETTE.muted, 'bold', 'center');
  // Top-right: speed.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, W - 236, 14, 220, 86, 10);
  ctx.fill();
  text(ctx, formatSpeedKmh(player.state.speed), W - 104, 78, 52, PALETTE.text, 'bold', 'right');
  text(ctx, 'km/h', W - 94, 78, 18, PALETTE.muted, 'bold', 'left');
  // Speed bar under the number.
  const ratio = Math.min(1, Math.abs(player.state.speed) / 72);
  ctx.fillStyle = '#2e3644';
  roundRect(ctx, W - 222, 88, 192, 6, 3);
  ctx.fill();
  ctx.fillStyle = ratio > 0.85 ? PALETTE.danger : PALETTE.accent;
  roundRect(ctx, W - 222, 88, 192 * ratio, 6, 3);
  ctx.fill();
  // Bottom-left: minimap.
  drawMinimap(ctx, race.track, race.drivers, 16, H - 168, 230, 152);
  // Bottom-right: best and last lap.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, W - 286, H - 96, 270, 80, 10);
  ctx.fill();
  text(ctx, `BEST LAP  ${formatTime(bestLap)}`, W - 272, H - 62, 17, PALETTE.text);
  const lastLap = player.lapTimes.length > 0 ? player.lapTimes[player.lapTimes.length - 1] : null;
  text(ctx, `LAST LAP  ${formatTime(lastLap)}`, W - 272, H - 34, 17, PALETTE.muted);
  // Off-track warning.
  if (player.state.offTrack && !player.finished) {
    text(ctx, 'OFF TRACK — SLOW!', W / 2, 132, 26, PALETTE.danger, 'bold', 'center');
  }
  // Countdown.
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    text(ctx, n > 0 ? String(n) : 'GO!', W / 2, H / 2 + 30, 110, n > 0 ? PALETTE.accent : PALETTE.gold, 'bold', 'center');
    text(ctx, 'GET READY', W / 2, H / 2 + 80, 22, PALETTE.text, 'bold', 'center');
  }
  if (player.finished && race.phase !== 'finished') {
    text(ctx, 'FINISHED — WAITING FOR RIVALS', W / 2, 132, 22, PALETTE.gold, 'bold', 'center');
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,17,25,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function stars(n) {
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawRaceWorld(race, particles) {
    const player = race.drivers[0];
    const scale = WORLD_SCALE;
    ctx.save();
    ctx.translate(FIELD.width / 2 - player.state.x * scale, FIELD.height / 2 - player.state.y * scale);
    ctx.scale(scale, scale);
    drawTrackShape(ctx, race.track, 1);
    drawParticles(ctx, particles);
    for (const entry of race.drivers) drawCar(ctx, entry, 1, entry.isPlayer);
    ctx.restore();
    drawHud(ctx, race, player, bestLapOfPlayer(race));
  }

  function bestLapOfPlayer(race) {
    const laps = race.drivers[0].lapTimes;
    return laps.length > 0 ? Math.min(...laps) : null;
  }

  return {
    /** Race view: world + HUD. Returns no buttons. */
    race(race, particles) {
      drawRaceWorld(race, particles);
      return { buttons: [] };
    },

    /** Title screen over a slow overview of the first track. */
    title(bestLaps, track) {
      ctx.fillStyle = PALETTE.grass;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      const t = fitTransform(track, 60, 90, FIELD.width - 120, 300, 20);
      ctx.save();
      ctx.beginPath();
      ctx.rect(60, 90, FIELD.width - 120, 300);
      ctx.clip();
      ctx.translate(t.ox, t.oy);
      ctx.scale(t.scale, t.scale);
      ctx.globalAlpha = 0.85;
      drawTrackShape(ctx, track, 1);
      ctx.restore();
      ctx.globalAlpha = 1;
      panel(ctx, FIELD.width / 2 - 430, 400, 860, 250);
      text(ctx, 'VELOCITY GP', FIELD.width / 2, 472, 72, PALETTE.accent, 'bold', 'center');
      text(ctx, '6 TRACKS  •  12 CARS  •  8-CAR GRID  •  3-LAP RACES', FIELD.width / 2, 512, 21, PALETTE.text, 'bold', 'center');
      const totalBest = Object.keys(bestLaps).length;
      text(ctx, totalBest > 0 ? `Best laps set on ${totalBest} of 6 tracks — beat them!` : 'No lap records yet. Set the first one.', FIELD.width / 2, 544, 16, PALETTE.muted, 'normal', 'center');
      const buttons = [];
      buttons.push(button(ctx, FIELD.width / 2 - 320, 566, 300, 54, 'START RACE', { accent: true }));
      buttons.push(button(ctx, FIELD.width / 2 + 20, 566, 300, 54, 'CHAMPIONSHIP'));
      text(ctx, 'Drive: Arrow keys or WASD  •  Brake / reverse: Down  •  Pause: P  •  Restart: R  •  Mute: M', FIELD.width / 2, 668, 15, PALETTE.muted, 'normal', 'center');
      return { buttons };
    },

    /** Track select: 6 cards, each with its own track preview. */
    tracks(tracks, bestLaps, selected) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, 'CHOOSE YOUR TRACK — 6 CIRCUITS', 40, 64, 34, PALETTE.text);
      text(ctx, 'Every race is 3 laps against 7 rivals. Click a track, or press Enter.', 40, 94, 16, PALETTE.muted, 'normal');
      const buttons = [];
      const cw = 380;
      const ch = 250;
      tracks.forEach((track, i) => {
        const x = 40 + (i % 3) * (cw + 20);
        const y = 120 + Math.floor(i / 3) * (ch + 20);
        panel(ctx, x, y, cw, ch);
        if (selected === i) {
          ctx.strokeStyle = PALETTE.accent;
          ctx.lineWidth = 3;
          roundRect(ctx, x, y, cw, ch, 14);
          ctx.stroke();
        }
        const t = fitTransform(track, x + 14, y + 14, cw - 28, 130, 6);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 14, y + 14, cw - 28, 130);
        ctx.clip();
        ctx.translate(t.ox, t.oy);
        ctx.scale(t.scale, t.scale);
        drawTrackShape(ctx, track, 1);
        ctx.restore();
        text(ctx, track.name.toUpperCase(), x + 18, y + 178, 21, PALETTE.text);
        text(ctx, `${track.lengthKm.toFixed(1)} km  •  ${track.corners} corners  •  ${stars(track.difficulty)}`, x + 18, y + 204, 15, PALETTE.muted, 'normal');
        text(ctx, track.blurb, x + 18, y + 226, 14, PALETTE.accent2, 'normal');
        const best = bestLaps[track.id];
        text(ctx, best ? `BEST LAP  ${formatTime(best)}` : 'BEST LAP  —', x + 18, y + 246, 14, best ? PALETTE.gold : PALETTE.muted, 'bold');
        buttons.push({ x, y, w: cw, h: ch, id: `track:${i}` });
      });
      buttons.push(button(ctx, 40, 660, 180, 44, '← BACK', { small: true }));
      return { buttons };
    },

    /** Car select: 12 cars with their stats. */
    cars(cars, selected, trackName) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, `CHOOSE YOUR CAR — 12 MACHINES  •  ${trackName.toUpperCase()}`, 40, 64, 32, PALETTE.text);
      text(ctx, 'Top speed, 0–100 km/h and grip all change how the car drives. Click a car, or press Enter.', 40, 94, 16, PALETTE.muted, 'normal');
      const buttons = [];
      const cw = 290;
      const ch = 158;
      cars.forEach((car, i) => {
        const x = 40 + (i % 4) * (cw + 14);
        const y = 120 + Math.floor(i / 4) * (ch + 14);
        panel(ctx, x, y, cw, ch);
        if (selected === i) {
          ctx.strokeStyle = PALETTE.accent;
          ctx.lineWidth = 3;
          roundRect(ctx, x, y, cw, ch, 14);
          ctx.stroke();
        }
        // The car, drawn big.
        ctx.save();
        ctx.translate(x + 52, y + 52);
        ctx.fillStyle = car.color;
        roundRect(ctx, -34, -13, 68, 26, 6);
        ctx.fill();
        ctx.fillStyle = '#1b2430';
        roundRect(ctx, -8, -9, 24, 18, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(12, -4, 14, 8);
        ctx.restore();
        text(ctx, car.name.toUpperCase(), x + 104, y + 44, 19, PALETTE.text);
        text(ctx, `${car.topSpeedKmh} km/h  •  0–100 in ${car.accel0100.toFixed(1)} s`, x + 104, y + 68, 14, PALETTE.muted, 'normal');
        // Grip bar.
        ctx.fillStyle = '#2e3644';
        roundRect(ctx, x + 18, y + 92, cw - 36, 10, 5);
        ctx.fill();
        ctx.fillStyle = car.color;
        roundRect(ctx, x + 18, y + 92, (cw - 36) * car.grip, 10, 5);
        ctx.fill();
        text(ctx, `GRIP ${(car.grip * 100).toFixed(0)}%`, x + 18, y + 128, 13, PALETTE.muted, 'bold');
        buttons.push({ x, y, w: cw, h: ch, id: `car:${i}` });
      });
      buttons.push(button(ctx, 40, 660, 180, 44, '← BACK', { small: true }));
      buttons.push(button(ctx, FIELD.width - 260, 660, 220, 44, 'START RACE →', { small: true, accent: true }));
      return { buttons };
    },

    /** Results table after a race. */
    results(race, champMode, isLastTrack) {
      const rows = race.results.rows;
      ctx.fillStyle = 'rgba(10,14,20,0.82)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      panel(ctx, FIELD.width / 2 - 380, 60, 760, 560);
      text(ctx, 'RACE RESULTS', FIELD.width / 2, 116, 36, PALETTE.text, 'bold', 'center');
      text(ctx, `${race.track.name.toUpperCase()}  •  ${race.track.lengthKm.toFixed(1)} KM  •  3 LAPS`, FIELD.width / 2, 146, 16, PALETTE.muted, 'bold', 'center');
      const playerRow = race.results.playerRow;
      text(ctx, playerRow.position === 1 ? '🏆 YOU WIN!' : `YOU FINISHED P${playerRow.position} OF 8`, FIELD.width / 2, 186, 26, playerRow.position === 1 ? PALETTE.gold : PALETTE.text, 'bold', 'center');
      let y = 214;
      text(ctx, 'POS', FIELD.width / 2 - 340, y, 14, PALETTE.muted, 'bold');
      text(ctx, 'CAR', FIELD.width / 2 - 280, y, 14, PALETTE.muted, 'bold');
      text(ctx, 'TIME', FIELD.width / 2 + 40, y, 14, PALETTE.muted, 'bold');
      text(ctx, 'BEST LAP', FIELD.width / 2 + 160, y, 14, PALETTE.muted, 'bold');
      text(ctx, 'PTS', FIELD.width / 2 + 300, y, 14, PALETTE.muted, 'bold');
      y += 12;
      for (const row of rows) {
        y += 34;
        if (row.isPlayer) {
          ctx.fillStyle = 'rgba(255,179,0,0.16)';
          roundRect(ctx, FIELD.width / 2 - 350, y - 24, 700, 32, 8);
          ctx.fill();
        }
        const medal = row.position === 1 ? PALETTE.gold : row.position === 2 ? PALETTE.silver : row.position === 3 ? PALETTE.bronze : PALETTE.text;
        text(ctx, `P${row.position}`, FIELD.width / 2 - 340, y, 18, medal);
        ctx.fillStyle = row.car.color;
        ctx.beginPath();
        ctx.arc(FIELD.width / 2 - 268, y - 6, 8, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, row.car.name + (row.isPlayer ? '  (YOU)' : ''), FIELD.width / 2 - 252, y, 18, row.isPlayer ? PALETTE.accent : PALETTE.text);
        text(ctx, formatTime(row.time), FIELD.width / 2 + 40, y, 18, PALETTE.text);
        text(ctx, formatTime(row.bestLap), FIELD.width / 2 + 160, y, 18, PALETTE.muted, 'normal');
        text(ctx, `+${row.points}`, FIELD.width / 2 + 300, y, 18, PALETTE.gold);
      }
      const buttons = [];
      const cy = 566;
      if (champMode && !isLastTrack) buttons.push(button(ctx, FIELD.width / 2 - 330, cy, 200, 50, 'NEXT TRACK →', { accent: true }));
      if (champMode && isLastTrack) buttons.push(button(ctx, FIELD.width / 2 - 330, cy, 200, 50, 'STANDINGS →', { accent: true }));
      buttons.push(button(ctx, FIELD.width / 2 - 110, cy, 200, 50, 'RACE AGAIN'));
      buttons.push(button(ctx, FIELD.width / 2 + 110, cy, 200, 50, 'MAIN MENU'));
      return { buttons };
    },

    /** Championship standings after the 6th track. */
    champ(standings, playerCarId) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, 'CHAMPIONSHIP STANDINGS — 6 TRACKS, 18 LAPS', FIELD.width / 2, 84, 32, PALETTE.text, 'bold', 'center');
      text(ctx, '25 points for a win, down to 4 for P8. The champion takes the crown.', FIELD.width / 2, 116, 16, PALETTE.muted, 'normal', 'center');
      panel(ctx, FIELD.width / 2 - 380, 150, 760, 420);
      let y = 196;
      text(ctx, 'POS', FIELD.width / 2 - 340, y, 14, PALETTE.muted, 'bold');
      text(ctx, 'CAR', FIELD.width / 2 - 280, y, 14, PALETTE.muted, 'bold');
      text(ctx, 'POINTS', FIELD.width / 2 + 260, y, 14, PALETTE.muted, 'bold');
      y += 12;
      standings.forEach((row, i) => {
        y += 40;
        const isPlayer = row.car.id === playerCarId;
        if (isPlayer) {
          ctx.fillStyle = 'rgba(255,179,0,0.16)';
          roundRect(ctx, FIELD.width / 2 - 350, y - 28, 700, 38, 8);
          ctx.fill();
        }
        const medal = i === 0 ? PALETTE.gold : i === 1 ? PALETTE.silver : i === 2 ? PALETTE.bronze : PALETTE.text;
        text(ctx, i === 0 ? '👑 CHAMPION' : `P${i + 1}`, FIELD.width / 2 - 340, y, 18, medal);
        ctx.fillStyle = row.car.color;
        ctx.beginPath();
        ctx.arc(FIELD.width / 2 - 268, y - 6, 8, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, row.car.name + (isPlayer ? '  (YOU)' : ''), FIELD.width / 2 - 252, y, 18, isPlayer ? PALETTE.accent : PALETTE.text);
        text(ctx, String(row.points), FIELD.width / 2 + 260, y, 20, PALETTE.gold);
      });
      const buttons = [];
      buttons.push(button(ctx, FIELD.width / 2 - 110, 610, 220, 50, 'MAIN MENU', { accent: true }));
      return { buttons };
    },

    /** Pause overlay on top of the race view. */
    paused() {
      ctx.fillStyle = 'rgba(10,14,20,0.66)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, 'PAUSED', FIELD.width / 2, 300, 64, PALETTE.text, 'bold', 'center');
      text(ctx, 'P / Esc to resume  •  R to restart  •  M to mute', FIELD.width / 2, 344, 18, PALETTE.muted, 'normal', 'center');
      const buttons = [];
      buttons.push(button(ctx, FIELD.width / 2 - 230, 380, 220, 50, 'RESUME', { accent: true }));
      buttons.push(button(ctx, FIELD.width / 2 + 10, 380, 220, 50, 'QUIT TO MENU'));
      return { buttons };
    },
  };
}

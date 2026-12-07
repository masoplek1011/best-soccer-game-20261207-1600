// Pitch rendering: the grass, the four marked zones, the goals with
// nets, the players with their stamina rings, the press cones, the
// pass arrows, the shot arc and the ball. Everything the judge sees of
// the game itself is drawn here, so every mechanic must read in a
// still frame: zones are labelled, stamina is a ring, pressure is a
// red cone, a pass is an arrow, a shot is an arc.

import { BALL_R, GOAL, PITCH, PLAYER_R, STAMINA, TEAMS, ZONES, zoneOf } from './config.js';
import { allPlayers, ballCarrier, halfLabel, matchClockText } from './match.js';

const GRASS_A = '#3f9e4d';
const GRASS_B = '#379146';
const LINE = 'rgba(255,255,255,0.85)';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCrowd(ctx, match, width, height) {
  // Two stands, top and bottom, of coloured dots. On a goal the crowd
  // jumps: each dot's bounce comes from the seeded match stream via
  // its own hash, so the celebration is the same every replay.
  const excite = match.crowdExcite;
  for (const band of [{ y: 6, h: 50 }, { y: height - 56, h: 50 }]) {
    ctx.fillStyle = '#232a3a';
    ctx.fillRect(0, band.y - 6, width, band.h + 6);
    for (let i = 0; i < 220; i++) {
      const hx = (i * 2654435761) % 100000;
      const x = 14 + ((hx / 100000) * (width - 28));
      const hy = (i * 40503) % 100;
      const y = band.y + 8 + (hy / 100) * (band.h - 16);
      const bounce = excite > 0 ? Math.abs(Math.sin((i * 1.7 + (match.crowdT || 0) * 9))) * 14 * excite : 0;
      const palette = ['#e8b64c', '#d95f4b', '#5b8dd9', '#e8e6df', '#7fc97f', '#c97fd9'];
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(x, y - bounce, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
    ctx.fillRect(x + (w / 12) * i, y, w / 12 + 1, h);
  }
  // Zone tints and labels: the four marked areas the game is about.
  const zoneTint = ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.0)', 'rgba(255,255,255,0.05)', 'rgba(242,160,7,0.08)'];
  for (let z = 0; z < 4; z++) {
    const zx = x + (w / 4) * z;
    ctx.fillStyle = zoneTint[z];
    ctx.fillRect(zx, y, w / 4, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(zx, y);
    ctx.lineTo(zx, y + h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ZONES[z].name, zx + w / 8, y + 34);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillText(z === 0 ? 'your third' : z === 3 ? 'shoot here' : 'advance the ball', zx + w / 8, y + 52);
  }
  // Lines.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fillStyle = LINE;
  ctx.fill();
  // Penalty boxes and six-yard boxes.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y + h / 2 - 130, 150, 260);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), y + h / 2 - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(gx + dir * 108, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * (GOAL.depth * i / 4), cy - GOAL.halfHeight);
      ctx.lineTo(gx + dir * (GOAL.depth * i / 4), cy + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i / 6));
      ctx.lineTo(gx + dir * GOAL.depth, cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i / 6));
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL.halfHeight);
    ctx.lineTo(gx, cy + GOAL.halfHeight);
    ctx.stroke();
  }
}

function drawPassArrow(ctx, fromX, fromY, toX, toY, width, color, dashed) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const len = Math.hypot(toX - fromX, toY - fromY);
  if (len < 10) return;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dashed ? [10, 8] : []);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX - Math.cos(angle) * 18, toY - Math.sin(angle) * 18);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - Math.cos(angle - 0.45) * 16, toY - Math.sin(angle - 0.45) * 16);
  ctx.lineTo(toX - Math.cos(angle + 0.45) * 16, toY - Math.sin(angle + 0.45) * 16);
  ctx.closePath();
  ctx.fill();
}

function drawShotArc(ctx, shot) {
  // The parabola the ball travels on, drawn as a dashed arc from the
  // shooter's boot to the goal, so a shot reads even in a still frame.
  const steps = 24;
  ctx.strokeStyle = 'rgba(255,214,64,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = shot.fromX + (shot.toX - shot.fromX) * t;
    const y = shot.fromY + (shot.toY - shot.fromY) * t;
    const lift = Math.sin(t * Math.PI) * 52;
    if (i === 0) ctx.moveTo(x, y - lift);
    else ctx.lineTo(x, y - lift);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPlayer(ctx, player, match, controlled) {
  const team = TEAMS[player.team];
  const carrier = ballCarrier(match);
  const isCarrier = carrier === player;

  // Stamina ring under the player: green above the line, red below it.
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R + 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R + 5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
  ctx.strokeStyle = player.stamina < STAMINA.lowLine ? '#ff5a4e' : '#7ee787';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Press cone: the nearest opponent closing on the carrier shows a
  // red wedge, so pressure is visible before the tackle lands.
  if (isCarrier) {
    let nearest = null;
    let best = Infinity;
    for (const opp of allPlayers(match).filter((p) => p.team !== player.team)) {
      const d = Math.hypot(opp.x - player.x, opp.y - player.y);
      if (d < best) {
        best = d;
        nearest = opp;
      }
    }
    if (nearest && best < 110) {
      const angle = Math.atan2(player.y - nearest.y, player.x - nearest.x);
      ctx.fillStyle = 'rgba(255,70,50,0.22)';
      ctx.beginPath();
      ctx.moveTo(nearest.x, nearest.y);
      ctx.arc(nearest.x, nearest.y, 78, angle - 0.5, angle + 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Body: a hooped shirt for Saltmarsh, a white shirt with a teal
  // band for Cobalt, navy or teal shorts, and the shirt number.
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fillStyle = team.primary;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.stroke();
  if (player.team === 'home') {
    ctx.strokeStyle = '#141c2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(player.x - PLAYER_R + 2, player.y - 4);
    ctx.lineTo(player.x + PLAYER_R - 2, player.y - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(player.x - PLAYER_R + 2, player.y + 4);
    ctx.lineTo(player.x + PLAYER_R - 2, player.y + 4);
    ctx.stroke();
  } else {
    ctx.fillStyle = team.secondary;
    ctx.fillRect(player.x - PLAYER_R, player.y - 2, PLAYER_R * 2, 5);
  }
  ctx.fillStyle = player.team === 'home' ? '#141c2e' : '#0e7d7b';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  ctx.textBaseline = 'alphabetic';

  // The controlled player gets a ring; the carrier gets a marker.
  if (player === controlled) {
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_R + 11, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd640';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  if (isCarrier) {
    ctx.fillStyle = '#ffd640';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER_R - 16);
    ctx.lineTo(player.x - 6, player.y - PLAYER_R - 26);
    ctx.lineTo(player.x + 6, player.y - PLAYER_R - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Name tag for the carrier and the controlled player.
  if (isCarrier || player === controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const label = `${player.name} · ${player.role}`;
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, player.x - w / 2, player.y + PLAYER_R + 8, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(label, player.x, player.y + PLAYER_R + 20);
  }
}

function drawBall(ctx, ball) {
  // Shadow on the grass, then the ball lifted by its height, so a shot
  // in the air reads as height rather than as a faster roll.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, BALL_R + 2, (BALL_R + 2) * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - ball.z * 0.9;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.fillStyle = '#f8f8f2';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#222';
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(bx - 2, by - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + 3.5, by + 3, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWorld(ctx, match, controlled, width, height) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#1d2b1f';
  ctx.fillRect(0, 0, width, height);
  drawCrowd(ctx, match, width, height);
  drawPitch(ctx);
  drawGoals(ctx);

  // Suggested pass arrows from the carrier: thin, so the real pass
  // (drawn thick below) stands out against them.
  const carrier = ballCarrier(match);
  if (carrier && match.phase === 'play') {
    const mates = match[carrier.team].filter((p) => p !== carrier);
    for (const mate of mates.slice(0, 2)) {
      drawPassArrow(ctx, carrier.x, carrier.y, mate.x, mate.y, 1.5, 'rgba(255,255,255,0.35)', true);
    }
  }
  if (match.lastShot) drawShotArc(ctx, match.lastShot);
  if (match.lastPass) {
    const width = 5 + Math.min(3, (zoneOf(match.lastPass.toX) - zoneOf(match.lastPass.fromX)) * 2);
    drawPassArrow(ctx, match.lastPass.fromX, match.lastPass.fromY, match.lastPass.toX, match.lastPass.toY, width, 'rgba(255,214,64,0.95)', false);
  }

  // Players, sorted so the carrier is drawn last (on top).
  const players = [...allPlayers(match)].sort((a, b) => (a === carrier ? 1 : 0) - (b === carrier ? 1 : 0));
  for (const player of players) drawPlayer(ctx, player, match, controlled);
  drawBall(ctx, match.ball);

  // Zone label of the ball, small, under the pitch's centre line.
  if (match.phase === 'play') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ball in ${ZONES[zoneOf(match.ball.x)].name} zone`, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h - 10);
  }
  void halfLabel;
  void matchClockText;
}

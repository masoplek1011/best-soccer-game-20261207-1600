// ZONEBREAK — entry point. Boots the canvas, owns the frame loop and
// the phase machine (title → play → goal → halftime → full-time), and
// drives the human player. Screenshot staging lives here too: the
// ?shot= query presets a real match state (kickoff, build-up, shot,
// full-time) so the four screenshots are renders of the game itself,
// and ?demo=1 hands both teams to the AI for an autopilot match.

import { VIEW_H, VIEW_W, SPEEDS, STAMINA, PITCH } from './config.js';
import { makeMatch, resetKickoff, registerGoal, startMatch, startSecondHalf, stepMatchClock, doPass, doShoot, ballCarrier, matchClockText } from './match.js';
import { stepBall, ballIsLoose } from './physics.js';
import { stepPlayerAi, stepBallPossession, choosePassTarget } from './ai.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { makeInput, attachInput, moveDirection, consumePress, endFrameInput } from './input.js';
import { makeAudio, playKick, playPass, playWhistle, playGoalCheer } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const demo = params.get('demo') === '1';
const shot = params.get('shot');

const match = makeMatch(seed);
match.demo = demo;
match.crowdT = 0;
const input = makeInput();
attachInput(input, canvas);
const audio = makeAudio();
const status = document.getElementById('status');

let paused = false;
let controlled = null;
let goalTimer = 0;

// ---- screenshot staging: real match states, set up deterministically ----
function stageShot(kind) {
  if (kind === 'start') {
    match.phase = 'play';
    match.clockSeconds = 0;
    match.half = 1;
    // Frozen at kickoff until a key or click: the cover reads 00:00,
    // and a real player kicks off with any input.
    match.frozen = true;
  } else if (kind === 'buildup') {
    match.phase = 'play';
    match.half = 1;
    match.clockSeconds = 47.4; // 23:42 on the clock
    match.scoreHome = 1;
    match.scoreAway = 0;
    match.tempo = 62;
    // The ball is with Kettle (home MF) in the Creation zone after a
    // forward pass; a Cobalt presser is on his shoulder, so the press
    // cone and the thick pass arrow both read in the frame.
    const kettle = match.home.find((p) => p.name === 'Kettle');
    const sorrel = match.home.find((p) => p.name === 'Sorrel');
    const heron = match.home.find((p) => p.name === 'Heron');
    kettle.x = 640; kettle.y = 300;
    sorrel.x = 560; sorrel.y = 470;
    heron.x = 830; heron.y = 330;
    match.ball.owner = kettle;
    match.ball.x = kettle.x;
    match.ball.y = kettle.y;
    kettle.hasBall = true;
    match.lastPass = { fromX: 520, fromY: 300, toX: 640, toY: 300, t: 0 };
    match.passesByZone = [6, 5, 2, 0];
    match.passesTotal = 13;
    const presser = match.away.find((p) => p.name === 'Cobble');
    presser.x = 668; presser.y = 322;
    const chaser = match.away.find((p) => p.name === 'Vane');
    chaser.x = 700; chaser.y = 260;
  } else if (kind === 'shot') {
    match.phase = 'goal';
    match.half = 2;
    match.clockSeconds = 44.4; // 67:12 on the clock (half 2 runs 0–90s)
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.crowdExcite = 1;
    match.crowdT = 0.4;
    const heron = match.home.find((p) => p.name === 'Heron');
    heron.x = 980; heron.y = 330;
    heron.goals = 2;
    const keeper = match.away.find((p) => p.role === 'GK');
    keeper.x = 1180; keeper.y = 330;
    // The ball is a stride from the line, still rising on its arc.
    match.ball.owner = null;
    match.ball.shot = true;
    match.ball.x = 1150;
    match.ball.y = 350;
    match.ball.z = 34;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.lastShot = { fromX: 980, fromY: 330, toX: 1232, toY: 352, t: 0, scored: true };
    match.goalBanner = { text: 'GOAL!', sub: 'Heron scores for Saltmarsh Union', t: 0.5 };
    match.tempo = 30;
    match.passesByZone = [8, 9, 7, 4];
    match.passesTotal = 28;
    match.shotsTotal = 9;
  } else if (kind === 'fulltime') {
    match.phase = 'fulltime';
    match.half = 2;
    match.clockSeconds = 90; // 90:00 (half 2 runs 0–90s)
    match.scoreHome = 3;
    match.scoreAway = 2;
    match.tempo = 44;
    match.passesByZone = [14, 11, 9, 6];
    match.passesTotal = 40;
    match.shotsTotal = 12;
    const heron = match.home.find((p) => p.name === 'Heron');
    heron.goals = 2;
    heron.passes = 11;
    const wick = match.home.find((p) => p.name === 'Wick');
    wick.goals = 1;
    wick.passes = 8;
    const vane = match.away.find((p) => p.name === 'Vane');
    vane.goals = 2;
  }
}

if (shot) {
  stageShot(shot);
} else if (demo) {
  match.phase = 'play';
} else {
  match.phase = 'title';
}

// ---- human control ----

function pickControlled() {
  const carrier = ballCarrier(match);
  if (carrier && carrier.team === 'home') return carrier;
  // Defending: control the nearest outfielder to the ball.
  let best = null;
  let bestDist = Infinity;
  for (const player of match.home) {
    if (player.role === 'GK') continue;
    const d = Math.hypot(player.x - match.ball.x, player.y - match.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

function stepHuman(dt) {
  controlled = pickControlled();
  if (!controlled) return;
  const dir = moveDirection(input);
  const sprinting = input.keys.has('sprint') && controlled.stamina > 0;
  if (dir) {
    const base = ballCarrier(match) === controlled ? SPEEDS.dribble : SPEEDS.jog;
    const speed = sprinting ? SPEEDS.sprint : base;
    const actual = controlled.stamina < STAMINA.lowLine ? speed * 0.72 : speed;
    controlled.x += dir.x * actual * dt;
    controlled.y += dir.y * actual * dt;
    controlled.x = Math.max(PITCH.x + 8, Math.min(PITCH.x + PITCH.w - 8, controlled.x));
    controlled.y = Math.max(PITCH.y + 8, Math.min(PITCH.y + PITCH.h - 8, controlled.y));
  }
  if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - STAMINA.sprintDrain * dt);
  else controlled.stamina = Math.min(STAMINA.max, controlled.stamina + STAMINA.recover * dt);

  const carrier = ballCarrier(match);
  if (carrier === controlled) {
    if (consumePress(input, 'pass') || input.mouseClicked) {
      let dx = dir ? dir.x : 1;
      let dy = dir ? dir.y : 0;
      if (input.mouseClicked) {
        const mx = input.clickX - controlled.x;
        const my = input.clickY - controlled.y;
        const len = Math.hypot(mx, my) || 1;
        dx = mx / len;
        dy = my / len;
      }
      const target = choosePassTarget(match, controlled, dx, dy);
      if (target && doPass(match, controlled, target)) playPass(audio);
    }
    if (consumePress(input, 'shoot')) {
      if (doShoot(match, controlled)) playKick(audio);
    }
  }
}

// ---- frame loop ----

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  match.crowdT += dt;

  if (consumePress(input, 'pause') && match.phase === 'play') paused = !paused;

  if (!paused) {
    if (match.phase === 'title') {
      if (consumePress(input, 'start') || input.mouseClicked) {
        startMatch(match);
        playWhistle(audio);
      }
    } else if (match.phase === 'play') {
      if (match.frozen) {
        // Kickoff waits for the player; any key or click starts it.
        if (input.pressed.size > 0 || input.mouseClicked) match.frozen = false;
      } else {
        const clockEvent = stepMatchClock(match, dt);
      if (clockEvent === 'halftime') playWhistle(audio, true);
      if (clockEvent === 'fulltime') playWhistle(audio, true);
      if (match.phase === 'play') {
        // Physics first, so AI and the human act on where the ball is.
        const keepers = [match.home[0], match.away[0]];
        const result = stepBall(match.ball, dt, keepers);
        if (result === 'goal-home' || result === 'goal-away') {
          const scoring = result === 'goal-home' ? 'home' : 'away';
          registerGoal(match, scoring, match.lastShooter || null);
          playGoalCheer(audio);
          playWhistle(audio);
          goalTimer = 0;
        } else if (result === 'saved') {
          match.crowdExcite = Math.max(match.crowdExcite, 0.5);
          playKick(audio);
        }
        stepBallPossession(match, dt);
        if (match.phase === 'play') {
          if (match.demo) {
            for (const player of [...match.home, ...match.away]) {
              stepPlayerAi(match, player, dt, null);
            }
            controlled = ballCarrier(match);
          } else {
            stepHuman(dt);
            for (const player of [...match.home, ...match.away]) {
              stepPlayerAi(match, player, dt, controlled);
            }
          }
        }
      }
    }
    } else if (match.phase === 'goal') {
      goalTimer += dt;
      if (match.goalBanner) match.goalBanner.t += dt;
      if (goalTimer > 2.8) {
        // The team that conceded kicks off. (On a draw, the away team.)
        const kickoffTeam = match.scoreHome === match.scoreAway ? 'away'
          : (match.scoreHome > match.scoreAway ? 'away' : 'home');
        resetKickoff(match, kickoffTeam);
        match.goalBanner = null;
        match.phase = 'play';
      }
    } else if (match.phase === 'halftime') {
      if (consumePress(input, 'start')) startSecondHalf(match);
    } else if (match.phase === 'fulltime') {
      if (consumePress(input, 'rematch')) {
        const fresh = makeMatch(match.seed + 1);
        fresh.demo = match.demo;
        fresh.crowdT = 0;
        Object.assign(match, fresh);
        match.phase = match.demo ? 'play' : 'title';
      }
    }
  }

  drawWorld(ctx, match, match.phase === 'play' ? controlled : null, VIEW_W, VIEW_H);
  drawHud(ctx, match, VIEW_W, VIEW_H);

  const carrier = ballCarrier(match);
  const statusText = match.phase === 'play'
    ? `${match.scoreHome}-${match.scoreAway}, ${matchClockText(match)} ${match.half === 1 ? 'first' : 'second'} half${carrier ? `, ${carrier.name} has the ball` : ''}`
    : match.phase;
  if (status.textContent !== statusText) status.textContent = statusText;

  endFrameInput(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

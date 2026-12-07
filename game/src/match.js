// Match state: the clock, the two halves, goals, the Tempo meter, the
// per-zone pass heatmap and the man of the match. Everything the HUD
// and the full-time card show comes from here, and nothing else mutates
// the score. Passing and shooting are actions on the match, not on the
// ball alone, so Tempo and the heatmap stay in step with what happened.

import {
  HALF_SECONDS,
  MATCH_MINUTES_PER_SECOND,
  PITCH,
  SPEEDS,
  TEMPO,
  zoneOf,
} from './config.js';
import { makeBall, launchBall } from './physics.js';
import { makeSquad, kickoffSpot } from './teams.js';
import { makeRng } from './random.js';

export function makeMatch(seed = 1) {
  const rng = makeRng(seed);
  const home = makeSquad('home');
  const away = makeSquad('away');
  const ball = makeBall();
  const match = {
    seed,
    rng,
    home,
    away,
    ball,
    phase: 'title', // title | play | goal | halftime | fulltime
    half: 1,
    clockSeconds: 0, // real seconds elapsed in this half
    scoreHome: 0,
    scoreAway: 0,
    tempo: 0,
    tempoMax: false,
    tempoFlash: 0,
    goalBanner: null, // { text, sub, t }
    goalScorer: null,
    crowdExcite: 0, // 0..1, decays; drives the stands' bounce
    passesByZone: [0, 0, 0, 0],
    passesTotal: 0,
    shotsTotal: 0,
    lastPass: null, // { fromX, fromY, toX, toY, t } for the arrow
    lastShot: null, // { fromX, fromY, toX, toY, t, scored } for the arc
    tackleHold: 0,
    tackleTarget: null,
    possessionT: 0, // seconds the current carrier has held the ball
    kickoffTeam: 'home',
    message: '',
    demo: false,
    frozen: false, // kickoff waits for a key or click (staged cover)
    shotPreset: null,
    events: [], // short log for the full-time card
  };
  resetKickoff(match, 'home');
  return match;
}

export function allPlayers(match) {
  return [...match.home, ...match.away];
}

export function ballCarrier(match) {
  return match.ball.owner;
}

export function teamOf(match, teamId) {
  return teamId === 'home' ? match.home : match.away;
}

export function opponentsOf(match, teamId) {
  return teamId === 'home' ? match.away : match.home;
}

export function matchClockText(match) {
  const minutes = Math.floor(match.clockSeconds * MATCH_MINUTES_PER_SECOND)
    + (match.half === 2 ? 45 : 0);
  const seconds = Math.floor((match.clockSeconds * MATCH_MINUTES_PER_SECOND % 1) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function halfLabel(match) {
  if (match.phase === 'fulltime') return 'FT';
  return match.half === 1 ? '1ST' : '2ND';
}

// Put everyone back for a kickoff. The named team takes the ball at
// the centre spot; the other team drops into its own half.
export function resetKickoff(match, teamId) {
  const ball = match.ball;
  for (const player of allPlayers(match)) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.hasBall = false;
  }
  const taker = teamOf(match, teamId).find((p) => p.role === 'FW');
  const spot = kickoffSpot(teamId);
  taker.x = spot.x;
  taker.y = spot.y;
  const mate = teamOf(match, teamId).find((p) => p.role === 'MF' && p.slot === 3);
  mate.x = spot.x + (teamId === 'home' ? -40 : 40);
  mate.y = spot.y + 30;
  ball.x = spot.x;
  ball.y = spot.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = taker;
  ball.target = null;
  ball.shot = false;
  taker.hasBall = true;
  match.kickoffTeam = teamId;
  match.lastPass = null;
  match.lastShot = null;
  match.tackleHold = 0;
  match.tackleTarget = null;
}

export function startMatch(match) {
  match.phase = 'play';
  match.message = '';
}

export function startSecondHalf(match) {
  match.half = 2;
  match.clockSeconds = 0;
  match.phase = 'play';
  resetKickoff(match, 'away');
  match.events.push('Second half kicks off.');
}

// A completed pass: the receiver takes the ball, Tempo grows when the
// pass advances into a more advanced zone, and the heatmap records it.
export function completePass(match, passer, receiver) {
  const fromZone = zoneOf(passer.x);
  const toZone = zoneOf(receiver.x);
  const advanced = passer.team === 'home' ? toZone > fromZone : toZone < fromZone;
  match.tempo = Math.min(TEMPO.max, match.tempo + (advanced ? TEMPO.passAdvanceGain : TEMPO.passGain));
  if (match.tempo >= TEMPO.max) match.tempoMax = true;
  match.passesByZone[toZone] += 1;
  match.passesTotal += 1;
  passer.passes += 1;
  receiver.assists += 0; // assists are credited only on goals
  match.lastPass = { fromX: passer.x, fromY: passer.y, toX: receiver.x, toY: receiver.y, t: 0 };
}

// The ball carrier passes to `receiver`. Returns false if no pass was
// possible (ball not owned, or the receiver is the carrier).
export function doPass(match, carrier, receiver) {
  if (!carrier || !receiver || receiver === carrier) return false;
  const ball = match.ball;
  carrier.hasBall = false;
  ball.target = receiver;
  ball.shot = false;
  match.lastPasser = carrier;
  launchBall(ball, receiver.x, receiver.y, SPEEDS.pass, 10);
  match.lastPass = { fromX: carrier.x, fromY: carrier.y, toX: receiver.x, toY: receiver.y, t: 0 };
  return true;
}

// The ball carrier shoots at the goal they attack. A full Tempo meter
// spends itself on a harder, higher shot.
export function doShoot(match, carrier) {
  if (!carrier) return false;
  const ball = match.ball;
  const attacksRight = carrier.team === 'home';
  const goalX = attacksRight ? PITCH.x + PITCH.w + 6 : PITCH.x - 6;
  const cy = PITCH.y + PITCH.h / 2;
  const jitter = (match.rng() - 0.5) * 56;
  const boosted = match.tempoMax;
  const speed = SPEEDS.shot * (boosted ? 1 + TEMPO.shotBoostAtMax : 1);
  carrier.hasBall = false;
  ball.target = null;
  ball.shot = true;
  match.lastShooter = carrier;
  // The keeper reads the shot with an error: a well-placed shot beats
  // the dive, a shot straight at the keeper is saved.
  ball.shotError = (match.rng() - 0.5) * 70;
  launchBall(ball, goalX, cy + jitter, speed, boosted ? 50 : 36);
  match.shotsTotal += 1;
  match.lastShot = {
    fromX: carrier.x, fromY: carrier.y, toX: goalX, toY: cy + jitter, t: 0, scored: false,
  };
  if (boosted) {
    match.tempo = TEMPO.resetAfterBoost;
    match.tempoMax = false;
    match.tempoFlash = 1.2;
  }
  return true;
}

// A goal has crossed the line. The scorer is credited, the crowd erupts
// and the match pauses on a banner before the other team kicks off.
export function registerGoal(match, scoringTeam, scorer) {
  if (scoringTeam === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  if (scorer) scorer.goals += 1;
  if (match.lastShot) match.lastShot.scored = true;
  match.phase = 'goal';
  match.goalBanner = {
    text: 'GOAL!',
    sub: scorer ? `${scorer.name} scores for ${scoringTeam === 'home' ? 'Saltmarsh Union' : 'Cobalt Athletic'}` : '',
    t: 0,
  };
  match.crowdExcite = 1;
  match.events.push(`${scoringTeam === 'home' ? 'Saltmarsh' : 'Cobalt'} score — ${match.scoreHome}-${match.scoreAway}.`);
}

// Advance the clock and the banner timers. Called every frame while the
// match is live; returns 'halftime' or 'fulltime' when a half ends.
export function stepMatchClock(match, dt) {
  if (match.phase !== 'play') return null;
  match.clockSeconds += dt;
  if (match.tempoFlash > 0) match.tempoFlash -= dt;
  if (match.crowdExcite > 0) match.crowdExcite = Math.max(0, match.crowdExcite - dt * 0.25);
  if (match.lastPass) {
    match.lastPass.t += dt;
    if (match.lastPass.t > 1.4) match.lastPass = null;
  }
  if (match.lastShot) {
    match.lastShot.t += dt;
    if (match.lastShot.t > 2.2) match.lastShot = null;
  }
  if (match.clockSeconds >= HALF_SECONDS) {
    if (match.half === 1) {
      match.phase = 'halftime';
      match.events.push(`Half-time: ${match.scoreHome}-${match.scoreAway}.`);
      return 'halftime';
    }
    match.phase = 'fulltime';
    match.events.push(`Full-time: ${match.scoreHome}-${match.scoreAway}.`);
    return 'fulltime';
  }
  return null;
}

// The player with the most goals, then assists, then passes: the
// full-time card's man of the match.
export function manOfTheMatch(match) {
  let best = null;
  let bestScore = -1;
  for (const player of allPlayers(match)) {
    const value = player.goals * 3 + player.assists * 2 + player.passes * 0.2;
    if (value > bestScore) {
      bestScore = value;
      best = player;
    }
  }
  return best;
}

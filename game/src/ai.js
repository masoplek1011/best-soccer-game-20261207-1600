// Artificial intelligence: pressing, shape, keepers, tackles and the
// demo driver. Both teams run the same brain; the only difference is
// which goal each attacks. In demo mode the home carrier is driven by
// the same decision code a human would use: dribble, pass when pressed,
// shoot from the Finish zone.

import { PITCH, SPEEDS, STAMINA, TACKLE, zoneOf } from './config.js';
import {
  allPlayers,
  ballCarrier,
  completePass,
  doPass,
  doShoot,
  opponentsOf,
  teamOf,
} from './match.js';
import { ballIsLoose } from './physics.js';

function clampToPitch(player) {
  player.x = Math.max(PITCH.x + 8, Math.min(PITCH.x + PITCH.w - 8, player.x));
  player.y = Math.max(PITCH.y + 8, Math.min(PITCH.y + PITCH.h - 8, player.y));
}

function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const step = Math.min(d, speed * dt);
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
}

function drainStamina(player, sprinting, dt) {
  if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  else player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.recover * dt);
}

function speedOf(player, base) {
  return player.stamina < STAMINA.lowLine ? base * 0.72 : base;
}

// Where a player without the ball should stand: home position pulled
// toward the ball, so the team keeps its shape but shifts as a unit.
function shapeTarget(player, ball) {
  const pull = player.role === 'GK' ? 0.12 : 0.38;
  return {
    x: player.homeX + (ball.x - player.homeX) * pull,
    y: player.homeY + (ball.y - player.homeY) * pull,
  };
}

// Pick the best pass receiver: prefer a teammate further up the pitch
// in roughly the direction given, falling back to the most advanced
// open teammate. `dirX/dirY` is the human's movement direction, or
// null for the AI's own choice.
export function choosePassTarget(match, carrier, dirX, dirY) {
  const mates = teamOf(match, carrier.team).filter((p) => p !== carrier);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy) || 1;
    let score = 0;
    if (dirX !== null && dirY !== null) {
      score += ((dx * dirX + dy * dirY) / dist) * 100;
    }
    // Advancing the ball is worth much more than passing sideways.
    const advance = carrier.team === 'home' ? dx : -dx;
    score += advance * 0.6;
    // A teammate with an opponent on their shoulder is a worse option.
    for (const opp of opponentsOf(match, carrier.team)) {
      const od = Math.hypot(opp.x - mate.x, opp.y - mate.y);
      if (od < 46) score -= 30;
    }
    score -= dist * 0.08;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Decide what the AI carrier does: shoot from the Finish zone with a
// sight of goal, pass when a defender is closing in, otherwise dribble
// up the pitch. Returns 'shoot' | 'pass' | null.
export function aiCarrierDecision(match, carrier) {
  const zone = zoneOf(carrier.x);
  const attacksRight = carrier.team === 'home';
  const goalX = attacksRight ? PITCH.x + PITCH.w : PITCH.x;
  const distToGoal = Math.abs(goalX - carrier.x);
  const nearestOpp = nearestOpponent(match, carrier);
  const pressured = nearestOpp && nearestOpp.dist < 52;
  // Shoot from the Finish zone, or from the edge of Creation with a
  // sight of goal — otherwise the ball never gets near the net.
  if ((zone === 3 && distToGoal < 420) || (zone === 2 && distToGoal < 460)) {
    const angle = Math.abs(carrier.y - (PITCH.y + PITCH.h / 2));
    if (angle < 160 || match.rng() < 0.5) return 'shoot';
  }
  // Pass when the press is on: the carrier has had a beat to dribble,
  // and a defender on their shoulder means the lane is closing.
  if (pressured && match.rng() < 0.75) return 'pass';
  if (zone >= 2 && match.rng() < 0.06) return 'pass';
  return null;
}

function nearestOpponent(match, player) {
  let best = null;
  let bestDist = Infinity;
  for (const opp of opponentsOf(match, player.team)) {
    const d = Math.hypot(opp.x - player.x, opp.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = opp;
    }
  }
  return best ? { player: best, dist: bestDist } : null;
}

// One AI step for a single player. `controlled` is the human's player
// (or null in demo mode) and is skipped here.
export function stepPlayerAi(match, player, dt, controlled) {
  if (player === controlled) return;
  const ball = match.ball;
  const carrier = ballCarrier(match);
  const isCarrier = carrier === player;
  const team = teamOf(match, player.team);
  const attacksRight = player.team === 'home';

  // The pass is coming to this player: run to meet the ball instead
  // of continuing the forward run, or the pass sails straight past
  // them — too often straight into their own goal.
  if (ball.target === player && !isCarrier) {
    moveToward(player, ball.x, ball.y, speedOf(player, SPEEDS.jog), dt);
    drainStamina(player, false, dt);
    clampToPitch(player);
    return;
  }

  if (player.role === 'GK') {
    // The keeper guards the mouth and tracks the ball's height line.
    // On a shot, the keeper dives: full tracking at dive speed, so a
    // shot straight at them is saved and only a placed shot beats them.
    const goalX = attacksRight ? PITCH.x + 34 : PITCH.x + PITCH.w - 34;
    const cy = PITCH.y + PITCH.h / 2;
    const diving = ball.shot && !ball.owner;
    const tx = goalX + (ball.x - goalX) * 0.06;
    const ty = diving ? ball.y + (ball.shotError || 0) : cy + (ball.y - cy) * 0.42;
    moveToward(player, tx, ty, speedOf(player, diving ? SPEEDS.gkDive : SPEEDS.jog), dt);
    return;
  }

  if (isCarrier) {
    // Dribble up the pitch, veering away from the nearest presser.
    // A carrier holds the ball briefly before deciding: instant
    // passing turned every match into midfield ping-pong.
    const dir = attacksRight ? 1 : -1;
    const presser = nearestOpponent(match, player);
    let ty = player.y;
    if (presser && presser.dist < 70) {
      ty += player.y < PITCH.y + PITCH.h / 2 ? 60 : -60;
    }
    moveToward(player, player.x + dir * 90, ty, speedOf(player, SPEEDS.dribble * 0.82), dt);
    if (match.possessionT > 0.7) {
      const decision = aiCarrierDecision(match, player);
      if (decision === 'shoot') doShoot(match, player);
      else if (decision === 'pass') {
        const target = choosePassTarget(match, player, dir, 0);
        if (target) doPass(match, player, target);
      }
    }
    drainStamina(player, false, dt);
    return;
  }

  const myTeamHasBall = carrier && carrier.team === player.team;
  if (myTeamHasBall) {
    // Make a run ahead of the carrier, by role: forwards stretch the
    // defence, midfielders offer a lane, defenders stay back. Without
    // this the carrier's only option is the mate beside them, and the
    // ball ping-pongs sideways instead of moving up the pitch.
    const dir = attacksRight ? 1 : -1;
    const ahead = player.role === 'FW' ? 190 : player.role === 'MF' ? 90 : -40;
    const tx = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, ball.x + dir * ahead));
    const ty = player.homeY + (ball.y - player.homeY) * 0.25;
    moveToward(player, tx, ty, speedOf(player, SPEEDS.jog), dt);
  } else if (carrier) {
    // Defend: the two nearest outfielders press the carrier, the rest
    // drop into shape between the ball and their own goal.
    const sorted = [...team].filter((p) => p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y)
        - Math.hypot(b.x - carrier.x, b.y - carrier.y));
    const pressers = sorted.slice(0, 2);
    if (pressers.includes(player)) {
      moveToward(player, carrier.x, carrier.y, speedOf(player, SPEEDS.aiPress), dt);
    } else {
      const target = shapeTarget(player, ball);
      moveToward(player, target.x, target.y, speedOf(player, SPEEDS.jog), dt);
    }
  } else if (ballIsLoose(ball)) {
    // A loose ball is a race: the nearest player of each team chases it.
    const mine = team.filter((p) => p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y)
        - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
    if (mine === player) {
      moveToward(player, ball.x, ball.y, speedOf(player, SPEEDS.aiPress), dt);
    } else {
      const target = shapeTarget(player, ball);
      moveToward(player, target.x, target.y, speedOf(player, SPEEDS.jog), dt);
    }
  } else {
    const target = shapeTarget(player, ball);
    moveToward(player, target.x, target.y, speedOf(player, SPEEDS.jog), dt);
  }
  drainStamina(player, false, dt);
  clampToPitch(player);
}

// The ball changes hands: a pass arriving at its target, a loose ball
// collected, or a tackle won after the presser holds on long enough.
export function stepBallPossession(match, dt) {
  const ball = match.ball;
  // Track how long the current carrier has held the ball; the AI
  // needs a beat before it decides to pass or shoot.
  if (ball.owner) match.possessionT += dt;
  else match.possessionT = 0;
  if (ball.owner) return;
  if (ball.target && ball.z === 0 && Math.hypot(ball.vx, ball.vy) < 420) {
    const d = Math.hypot(ball.target.x - ball.x, ball.target.y - ball.y);
    if (d < 26) {
      const receiver = ball.target;
      const passer = match.lastPasser || null;
      ball.target = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.owner = receiver;
      receiver.hasBall = true;
      if (passer && passer.team === receiver.team) completePass(match, passer, receiver);
      match.lastPasser = null;
      return;
    }
  }
  // Loose-ball collection.
  if (ballIsLoose(ball)) {
    for (const player of allPlayers(match)) {
      if (player.role === 'GK') continue;
      if (Math.hypot(player.x - ball.x, player.y - ball.y) < 20) {
        ball.owner = player;
        ball.target = null;
        player.hasBall = true;
        return;
      }
    }
  }
  // Tackle: an opponent glued to the carrier wins it after a hold.
  const carrier = ballCarrier(match);
  if (carrier) {
    const presser = nearestOpponent(match, carrier);
    if (presser && presser.dist < TACKLE.radius) {
      if (match.tackleTarget === presser.player) {
        match.tackleHold += dt;
        if (match.tackleHold >= TACKLE.holdSeconds) {
          carrier.hasBall = false;
          ball.owner = presser.player;
          presser.player.hasBall = true;
          match.tackleHold = 0;
          match.tackleTarget = null;
          match.events.push(`${presser.player.name} wins it back.`);
        }
      } else {
        match.tackleTarget = presser.player;
        match.tackleHold = 0;
      }
    } else {
      match.tackleTarget = null;
      match.tackleHold = 0;
    }
  }
}

// Remember who passed, so the arrival can credit the pass.
export function notePasser(match, passer) {
  match.lastPasser = passer;
}

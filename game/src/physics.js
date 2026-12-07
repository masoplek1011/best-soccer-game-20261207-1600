// Ball physics: a flat top-down ball with a fake height for shots and
// passes that rise. The ball has x/y on the pitch plus z (height above
// it); while z is above zero the ball is in the air and nobody can
// control it. Keepers, posts and the pitch edge live here too.

import { BALL_R, GOAL, PITCH } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // player object carrying it, or null while it travels
    target: null, // player the pass is aimed at, or null
    shot: false, // true while a shot is in flight
    arcPeak: 0,
    arcFrom: null,
    arcTo: null,
  };
}

// Send the ball toward a point. `height` lifts it into an arc; a pass
// stays low, a shot rises. Returns the flight time in seconds.
export function launchBall(ball, toX, toY, speed, height) {
  const dx = toX - ball.x;
  const dy = toY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const time = dist / speed;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = (4 * height) / Math.max(time, 0.01);
  ball.z = 0;
  ball.arcPeak = height;
  ball.arcFrom = { x: ball.x, y: ball.y };
  ball.arcTo = { x: toX, y: toY };
  ball.owner = null;
  return time;
}

// Advance the ball one step. Returns 'goal-home', 'goal-away',
// 'saved', 'caught' or null. Goals are scored when the ball crosses a
// goal line inside the mouth; anything else bounces off the pitch edge.
export function stepBall(ball, dt, keepers) {
  if (ball.owner) {
    ball.x = ball.owner.x;
    ball.y = ball.owner.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= (9.8 * 260 * dt) / 1; // gravity, scaled to pixels
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // A shot keeps its pace all the way to the line (the crowd wants
  // shots that arrive, not shots that die in the grass); a pass on the
  // ground slows so its receiver can take it.
  const decay = Math.pow(ball.shot || ball.z > 0 ? 0.985 : 0.94, dt * 60);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.hypot(ball.vx, ball.vy) < 12) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.halfHeight;

  // Keeper save: a shot in flight that reaches a keeper's reach is parried
  // back out into the pitch, away from the goal — never forward into it.
  if (ball.shot && ball.z < 46) {
    for (const keeper of keepers) {
      const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
      if (d < 30) {
        const cy = PITCH.y + PITCH.h / 2;
        const outDir = keeper.x < PITCH.x + PITCH.w / 2 ? 1 : -1;
        ball.shot = false;
        ball.vx = outDir * (Math.abs(ball.vx) * 0.4 + 140);
        ball.vy = (ball.y - keeper.y) * 6 + (ball.y > cy ? 90 : -90);
        ball.vz = 260;
        return 'saved';
      }
    }
  }

  // Goal lines.
  if (ball.x < PITCH.x - BALL_R && inMouth) return 'goal-away';
  if (ball.x > PITCH.x + PITCH.w + BALL_R && inMouth) return 'goal-home';
  // Posts and walls: bounce off the edge, except through the mouth
  // where the net catches it (handled by the goal return above).
  if (ball.x < PITCH.x + BALL_R) {
    if (!inMouth || ball.x < PITCH.x - GOAL.depth) {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (!inMouth || ball.x > PITCH.x + PITCH.w + GOAL.depth) {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function ballIsLoose(ball) {
  return !ball.owner && ballSpeed(ball) < 60 && ball.z === 0;
}

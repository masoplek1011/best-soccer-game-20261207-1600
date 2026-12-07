// ZONEBREAK — configuration: pitch geometry, zones, timing, teams.
// One clear job: every number the rest of the game shares lives here,
// so tuning the feel never means hunting through the match code.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch sits between the two crowd stands.
export const PITCH = { x: 48, y: 64, w: 1184, h: 592 };
export const GOAL = { halfHeight: 62, depth: 26 };
export const BALL_R = 7;
export const PLAYER_R = 13;

// Four marked zones across the pitch, read left to right from
// Saltmarsh Union's own goal toward the goal they attack.
// A pass that leaves its own zone for a more advanced one feeds Tempo.
export const ZONES = [
  { name: 'BUILD-UP',    short: 'BUILD-UP' },
  { name: 'PROGRESSION', short: 'PROGRESSION' },
  { name: 'CREATION',    short: 'CREATION' },
  { name: 'FINISH',      short: 'FINISH' },
];

export function zoneOf(x) {
  const t = (x - PITCH.x) / PITCH.w;
  if (t < 0.25) return 0;
  if (t < 0.5) return 1;
  if (t < 0.75) return 2;
  return 3;
}

export function zoneCenterX(zone) {
  return PITCH.x + PITCH.w * (zone + 0.5) / 4;
}

// A full match is two halves of 45 match-minutes. Real time runs faster:
// one real second is half a match-minute, so a half lasts 90 real seconds.
export const HALF_SECONDS = 90;
export const MATCH_MINUTES_PER_SECOND = 0.5;

export const SPEEDS = {
  dribble: 150,
  sprint: 215,
  jog: 105,
  pass: 560,
  shot: 760,
  ballFriction: 0.92, // per second, applied as exponential decay
  aiPress: 130,
  gkDive: 240,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 22, // per second while sprinting
  recover: 9,      // per second while not sprinting
  lowLine: 30,     // below this the ring turns red and speed drops
};

export const TEMPO = {
  max: 100,
  passAdvanceGain: 16, // pass into a more advanced zone
  passGain: 5,         // any other completed pass
  shotBoostAtMax: 0.45,
  resetAfterBoost: 30,
};

// How close an opponent must get, and for how long, to win the ball.
export const TACKLE = { radius: 24, holdSeconds: 0.55 };

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Saltmarsh Union',
    short: 'SAL',
    primary: '#f2a007', // amber hoops
    secondary: '#141c2e', // navy shorts
    sock: '#f2a007',
    attacksRight: true,
  },
  away: {
    id: 'away',
    name: 'Cobalt Athletic',
    short: 'COB',
    primary: '#f4f7f8', // white
    secondary: '#0e7d7b', // teal
    sock: '#0e7d7b',
    attacksRight: false,
  },
};

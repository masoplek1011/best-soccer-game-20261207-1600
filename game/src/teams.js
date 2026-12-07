// Teams and squads: who plays, where they stand at kickoff, and what
// they wear. Saltmarsh Union (amber hoops, navy shorts) against Cobalt
// Athletic (white, teal) — two invented clubs, no real-world names.
// Formations are 7-a-side: one keeper, two defenders, two midfielders,
// two forwards. Coordinates are fractions of the pitch, so the same
// shape works at any canvas size.

import { PITCH } from './config.js';

const HOME_SHAPE = [
  { role: 'GK', x: 0.05, y: 0.50, name: 'Marsh', number: 1 },
  { role: 'DF', x: 0.20, y: 0.28, name: 'Tallow', number: 4 },
  { role: 'DF', x: 0.20, y: 0.72, name: 'Brine', number: 5 },
  { role: 'MF', x: 0.40, y: 0.24, name: 'Kettle', number: 8 },
  { role: 'MF', x: 0.40, y: 0.76, name: 'Sorrel', number: 10 },
  { role: 'FW', x: 0.60, y: 0.36, name: 'Heron', number: 9 },
  { role: 'FW', x: 0.60, y: 0.64, name: 'Wick', number: 11 },
];

const AWAY_SHAPE = [
  { role: 'GK', x: 0.95, y: 0.50, name: 'Ferro', number: 1 },
  { role: 'DF', x: 0.80, y: 0.28, name: 'Slag', number: 3 },
  { role: 'DF', x: 0.80, y: 0.72, name: 'Anvil', number: 2 },
  { role: 'MF', x: 0.60, y: 0.24, name: 'Cobble', number: 6 },
  { role: 'MF', x: 0.60, y: 0.76, name: 'Tarn', number: 7 },
  { role: 'FW', x: 0.40, y: 0.36, name: 'Vane', number: 9 },
  { role: 'FW', x: 0.40, y: 0.64, name: 'Quill', number: 10 },
];

export function squadPosition(teamId, slot) {
  const shape = teamId === 'home' ? HOME_SHAPE : AWAY_SHAPE;
  const spot = shape[slot];
  return {
    x: PITCH.x + PITCH.w * spot.x,
    y: PITCH.y + PITCH.h * spot.y,
    role: spot.role,
    name: spot.name,
    number: spot.number,
  };
}

export function makeSquad(teamId) {
  const players = [];
  for (let slot = 0; slot < 7; slot++) {
    const spot = squadPosition(teamId, slot);
    players.push({
      id: `${teamId}-${slot}`,
      team: teamId,
      slot,
      role: spot.role,
      name: spot.name,
      number: spot.number,
      homeX: spot.x,
      homeY: spot.y,
      x: spot.x,
      y: spot.y,
      vx: 0,
      vy: 0,
      stamina: 100,
      goals: 0,
      assists: 0,
      passes: 0,
      hasBall: false,
    });
  }
  return players;
}

// The kickoff spot for the team that restarts after a goal.
export function kickoffSpot(teamId) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  return teamId === 'home' ? { x: cx - 26, y: cy } : { x: cx + 26, y: cy };
}

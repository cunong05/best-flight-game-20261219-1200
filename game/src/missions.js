// Mission definitions for Skyline Courier: Ring Run.
// Coordinates are metres in island space: x grows east, z grows south,
// altitude y grows up. Heading 0 faces north (toward negative z).

export const RUNWAY = {
  centerX: 0,
  centerZ: 1250,
  halfLength: 430,
  halfWidth: 34,
  elevation: 26,
  headingDeg: 0,
};

function ring(x, y, z, radius = 62) {
  return { x, y, z, radius, passed: false };
}

export const MISSIONS = [
  {
    id: 1,
    name: 'Ring Run',
    tagline: 'Eight courier rings over the island, then bring her home.',
    palette: 'day',
    fuel: 100,
    wind: 0,
    cargo: false,
    start: { x: 0, y: 330, z: 2050, headingDeg: 0, speed: 62 },
    rings: [
      ring(0, 330, 1150),
      ring(-420, 380, 420),
      ring(-980, 450, -260),
      ring(-620, 520, -980),
      ring(180, 560, -1350),
      ring(900, 470, -900),
      ring(1080, 390, -80),
      ring(520, 340, 760),
    ],
    parTime: 210,
  },
  {
    id: 2,
    name: 'Cargo Sprint',
    tagline: 'Tight fuel. Thread five rings, drop the crate on the flare, land.',
    palette: 'day',
    fuel: 62,
    wind: 2.5,
    cargo: true,
    dropZone: { x: -1150, z: 620, radius: 190 },
    start: { x: 0, y: 300, z: 2050, headingDeg: 0, speed: 66 },
    rings: [
      ring(-260, 320, 1050),
      ring(-820, 380, 300),
      ring(-1180, 330, -420),
      ring(-560, 430, -1020),
      ring(420, 400, -620),
    ],
    parTime: 170,
  },
  {
    id: 3,
    name: 'Dusk Landing',
    tagline: 'Sunset, crosswind gusts and low rings along the coast. Land soft.',
    palette: 'dusk',
    fuel: 85,
    wind: 7,
    cargo: false,
    start: { x: 1450, y: 260, z: 1500, headingDeg: 318, speed: 64 },
    rings: [
      ring(980, 240, 760),
      ring(420, 210, 180),
      ring(-260, 230, -420),
      ring(-980, 260, -760),
      ring(-1420, 300, -60),
      ring(-900, 280, 760),
    ],
    parTime: 190,
  },
];

export function missionById(id) {
  const found = MISSIONS.find((m) => m.id === id) || MISSIONS[0];
  // Deep copy the rings so a restart never inherits passed flags.
  return { ...found, rings: found.rings.map((r) => ({ ...r, passed: false })) };
}

export function objectiveText(state) {
  const mission = state.mission;
  const total = mission.rings.length;
  if (state.ringIndex < total) {
    return `Fly through ring ${state.ringIndex + 1} of ${total}`;
  }
  if (mission.cargo && !state.cargoDropped) {
    return 'Drop the crate over the orange flare (Space)';
  }
  if (mission.cargo && state.cargoDropped && !state.cargoScored) {
    return 'Crate away. Line up for the runway';
  }
  return 'Land on the marked runway';
}

export function landingGrade(touchdown) {
  // touchdown: { sinkRate (m/s, positive down), centerOffset (m), speed (m/s) }
  const sinkScore = Math.max(0, 100 - Math.max(0, touchdown.sinkRate - 1.2) * 26);
  const centerScore = Math.max(0, 100 - Math.abs(touchdown.centerOffset) * 3.2);
  const speedScore = Math.max(0, 100 - Math.abs(touchdown.speed - 34) * 3.4);
  const total = Math.round(sinkScore * 0.5 + centerScore * 0.3 + speedScore * 0.2);
  const grade = total >= 88 ? 'S' : total >= 74 ? 'A' : total >= 58 ? 'B' : total >= 40 ? 'C' : 'D';
  const stars = total >= 82 ? 3 : total >= 58 ? 2 : total >= 34 ? 1 : 0;
  return { total, grade, stars, sinkScore, centerScore, speedScore };
}

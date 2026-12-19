// Flight model: a friendly arcade simulation with real consequences.
// Throttle drives airspeed, bank turns the aircraft, pitch trades speed for
// climb, low speed stalls, fuel burns, and hard ground contact hurts the hull.

import { RUNWAY, landingGrade } from './missions.js';
import { terrainHeight } from './terrain.js';

export const STALL_SPEED = 26; // metres per second
export const MAX_SPEED = 118;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function createFlightState(mission) {
  const s = mission.start;
  return {
    mission,
    x: s.x, y: s.y, z: s.z,
    heading: (s.headingDeg * Math.PI) / 180,
    pitch: 0,          // radians, positive nose up
    bank: 0,           // radians, positive right wing down
    speed: s.speed,    // metres per second
    throttle: 0.62,    // 0..1
    verticalSpeed: 0,
    fuel: mission.fuel,
    hull: 100,
    ringIndex: 0,
    ringsPassed: 0,
    cargoDropped: false,
    cargoScored: false,
    cargo: null,       // falling crate {x,y,z,vy}
    score: 0,
    time: 0,
    stalled: false,
    gearDown: false,
    onGround: false,
    finished: false,
    crashed: false,
    crashCause: '',
    landing: null,     // landingGrade result once landed
    message: '',
    messageTimer: 0,
    gustPhase: Math.random() * 10,
  };
}

export function headingDeg(state) {
  const deg = (state.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function altitudeAboveGround(state) {
  return state.y - terrainHeight(state.x, state.z);
}

export function nextRing(state) {
  return state.mission.rings[state.ringIndex] || null;
}

export function distanceTo(state, target) {
  const dx = target.x - state.x;
  const dy = (target.y ?? state.y) - state.y;
  const dz = target.z - state.z;
  return Math.hypot(dx, dy, dz);
}

function say(state, text) {
  state.message = text;
  state.messageTimer = 3.2;
}

// controls: { pitchInput -1..1 (positive climb), bankInput -1..1 (positive right),
//             throttleDelta per second, brake boolean }
export function stepFlight(state, controls, dt, events) {
  if (state.finished || state.crashed) return;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;

  // Throttle and engine.
  state.throttle = clamp(state.throttle + controls.throttleDelta * dt, 0, 1);
  if (state.fuel <= 0) state.throttle = 0;
  const burn = (0.55 + state.throttle * 1.55) * dt;
  state.fuel = Math.max(0, state.fuel - burn * (100 / Math.max(40, state.mission.fuel)) * 0.62);

  // Attitude follows the controls with inertia, and self levels a little.
  const targetBank = controls.bankInput * 0.92;
  const targetPitch = controls.pitchInput * 0.42;
  state.bank = lerp(state.bank, targetBank, 1 - Math.exp(-dt * 3.4));
  state.pitch = lerp(state.pitch, targetPitch, 1 - Math.exp(-dt * 2.6));

  // Airspeed: engine pulls toward a throttle speed, pitch trades energy.
  const engineSpeed = 18 + state.throttle * (MAX_SPEED - 18);
  state.speed = lerp(state.speed, engineSpeed, 1 - Math.exp(-dt * 0.55));
  state.speed -= Math.sin(state.pitch) * 13 * dt;
  if (controls.brake && state.onGround) state.speed = Math.max(0, state.speed - 22 * dt);
  state.speed = clamp(state.speed, 0, MAX_SPEED + 18);

  // Stall: below stall speed the nose drops and lift fades.
  state.stalled = state.speed < STALL_SPEED && !state.onGround;
  if (state.stalled) {
    state.pitch = lerp(state.pitch, -0.34, 1 - Math.exp(-dt * 2.2));
    if (!state.stallWarned) { events.push('stall'); state.stallWarned = true; }
  } else {
    state.stallWarned = false;
  }

  // Turn rate comes from bank, scaled by speed.
  const turnRate = Math.tan(state.bank) * 9.81 / Math.max(30, state.speed) * 2.6;
  state.heading += turnRate * dt;

  // Crosswind gusts on the dusk mission push the aircraft sideways.
  state.gustPhase += dt;
  const gust = state.mission.wind * Math.sin(state.gustPhase * 0.7) *
    (0.6 + 0.4 * Math.sin(state.gustPhase * 1.9));

  const forwardX = Math.sin(state.heading);
  const forwardZ = -Math.cos(state.heading);
  const rightX = Math.cos(state.heading);
  const rightZ = Math.sin(state.heading);

  const liftFactor = state.stalled ? 0.35 : 1;
  state.verticalSpeed = Math.sin(state.pitch) * state.speed * liftFactor -
    (state.stalled ? 9 : 0) - Math.abs(Math.sin(state.bank)) * 2.2;

  state.x += (forwardX * state.speed + rightX * gust) * dt;
  state.z += (forwardZ * state.speed + rightZ * gust) * dt;
  state.y += state.verticalSpeed * dt;
  state.y = Math.min(state.y, 1500);

  // Landing gear deploys automatically near the ground.
  state.gearDown = altitudeAboveGround(state) < 120;

  stepCargo(state, dt, events);
  checkRingPass(state, events);
  checkGroundContact(state, dt, events);
}

function stepCargo(state, dt, events) {
  const crate = state.cargo;
  if (!crate) return;
  crate.vy -= 22 * dt;
  crate.y += crate.vy * dt;
  crate.x += crate.vx * dt;
  crate.z += crate.vz * dt;
  const ground = terrainHeight(crate.x, crate.z);
  if (crate.y <= ground + 2) {
    const zone = state.mission.dropZone;
    const dist = zone ? Math.hypot(crate.x - zone.x, crate.z - zone.z) : 9999;
    state.cargoScored = true;
    if (dist <= (zone ? zone.radius : 0)) {
      const bonus = Math.round(600 * (1 - dist / (zone.radius * 1.6)));
      state.score += bonus;
      say(state, `Crate on target. Bonus ${bonus}`);
      events.push('cargo-hit');
    } else {
      say(state, 'Crate missed the flare. No bonus');
      events.push('cargo-miss');
    }
    state.cargo = null;
  }
}

export function dropCargo(state, events) {
  if (!state.mission.cargo || state.cargoDropped) return false;
  state.cargoDropped = true;
  state.cargo = {
    x: state.x, y: state.y - 4, z: state.z,
    vx: Math.sin(state.heading) * state.speed * 0.82,
    vz: -Math.cos(state.heading) * state.speed * 0.82,
    vy: state.verticalSpeed * 0.5,
  };
  say(state, 'Crate away');
  events.push('cargo-drop');
  return true;
}

function checkRingPass(state, events) {
  const ring = nextRing(state);
  if (!ring) return;
  if (distanceTo(state, ring) < ring.radius) {
    ring.passed = true;
    state.ringIndex += 1;
    state.ringsPassed += 1;
    const bonus = 400 + Math.round(state.speed);
    state.score += bonus;
    say(state, `Ring ${state.ringsPassed} clear. +${bonus}`);
    events.push('ring');
  }
}

function onRunway(state) {
  return Math.abs(state.x - RUNWAY.centerX) <= RUNWAY.halfWidth + 6 &&
    Math.abs(state.z - RUNWAY.centerZ) <= RUNWAY.halfLength;
}

function objectivesDone(state) {
  if (state.ringIndex < state.mission.rings.length) return false;
  if (state.mission.cargo && !state.cargoDropped) return false;
  return true;
}

function checkGroundContact(state, dt, events) {
  const ground = terrainHeight(state.x, state.z);
  const clearance = state.y - ground;
  state.onGround = clearance <= 3.2;
  if (clearance > 3.2) return;

  const sinkRate = -state.verticalSpeed;
  const runway = onRunway(state);
  const gentle = sinkRate < 6.5 && Math.abs(state.bank) < 0.35;

  if (!gentle || sinkRate > 11 || (ground <= 2 && sinkRate > 4)) {
    const damage = Math.round(clamp((sinkRate - 3) * 9, 12, 100));
    state.hull = Math.max(0, state.hull - damage);
    if (state.hull <= 0 || sinkRate > 13) {
      state.crashed = true;
      state.crashCause = ground <= 2
        ? 'You ditched in the sea too hard.'
        : runway
          ? 'You slammed into the runway.'
          : 'You flew into the island terrain.';
      events.push('crash');
      return;
    }
    // Bounce back into the air, hurt but flying.
    state.y = ground + 14;
    state.pitch = Math.max(state.pitch, 0.12);
    state.speed = Math.max(state.speed * 0.82, 34);
    say(state, `Hard contact. Hull ${Math.round(state.hull)} percent`);
    events.push('hard-contact');
    return;
  }

  // A gentle touchdown.
  state.y = ground + 3;
  if (runway && objectivesDone(state)) {
    const grade = landingGrade({
      sinkRate: Math.max(0, sinkRate),
      centerOffset: state.x - RUNWAY.centerX,
      speed: state.speed,
    });
    state.landing = grade;
    const timeBonus = Math.max(0, Math.round((state.mission.parTime - state.time) * 4));
    const fuelBonus = Math.round(state.fuel * 6);
    state.score += grade.total * 12 + timeBonus + fuelBonus;
    state.finished = true;
    events.push('landed');
    return;
  }
  if (runway && !objectivesDone(state)) {
    say(state, 'Not yet. Finish the objective, then land');
  } else if (ground <= 2) {
    state.crashed = true;
    state.crashCause = 'You ditched in the sea.';
    events.push('crash');
    return;
  } else {
    state.hull = Math.max(0, state.hull - 10);
    say(state, 'Rough field landing. Hull damaged, take off again');
    events.push('hard-contact');
  }
  // Roll and let the pilot climb away again.
  state.pitch = Math.max(state.pitch, 0.1);
  state.speed = Math.max(state.speed, 40);
  state.y = ground + 10;
}

export function finalStars(state) {
  if (!state.landing) return 0;
  let stars = state.landing.stars;
  if (state.hull < 55 && stars > 1) stars = 1;
  return stars;
}

// Skyline Courier: Ring Run, main loop and screens.
// Title with mission select, chase and cockpit flight, pause, crash report
// and a graded mission complete debrief over the island.

import { MISSIONS, missionById, landingGrade } from './missions.js';
import { createFlightState, stepFlight, dropCargo, finalStars } from './flight-model.js';
import { createCamera, drawWorld } from './terrain.js';
import { drawAircraft } from './aircraft.js';
import { drawCockpit } from './cockpit.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const input = createInput(canvas);
const audio = createAudio();

let screen = 'title'; // title, playing, paused, crashed, complete
let selectedMission = 1;
let cameraMode = 'chase';
let state = createFlightState(missionById(1));
let elapsed = 0;
const shotMode = new URLSearchParams(window.location.search).get('shot');

function startMission(id) {
  selectedMission = id;
  state = createFlightState(missionById(id));
  screen = 'playing';
  audio.unlock();
}

function stageShot(name) {
  // Staged scenes for screenshots: real game state, real renderer, frozen
  // physics so the frame is repeatable.
  if (name === 'cover') {
    state = createFlightState(missionById(1));
    Object.assign(state, {
      x: -300, y: 405, z: 1820, heading: 0.14, bank: -0.38, pitch: 0.06,
      speed: 76, throttle: 0.8, score: 1250, time: 38, fuel: 88, verticalSpeed: 4.6,
    });
    cameraMode = 'chase';
    screen = 'playing';
  } else if (name === 'cockpit') {
    state = createFlightState(missionById(1));
    Object.assign(state, {
      x: -700, y: 432, z: 950, heading: 0.485, bank: 0.26, pitch: -0.01,
      speed: 69, throttle: 0.72, score: 860, time: 54, fuel: 79, verticalSpeed: 1.8,
      ringIndex: 1, ringsPassed: 1,
    });
    state.mission.rings[0].passed = true;
    cameraMode = 'cockpit';
    screen = 'playing';
  } else if (name === 'approach') {
    state = createFlightState(missionById(1));
    Object.assign(state, {
      x: 110, y: 175, z: 2080, heading: -0.13, bank: 0.06, pitch: -0.07,
      speed: 43, throttle: 0.34, score: 3980, time: 176, fuel: 41,
      verticalSpeed: -2.4, gearDown: true, ringIndex: 8, ringsPassed: 8,
    });
    state.mission.rings.forEach((r) => { r.passed = true; });
    cameraMode = 'chase';
    screen = 'playing';
  } else if (name === 'dusk') {
    state = createFlightState(missionById(3));
    Object.assign(state, {
      x: 760, y: 430, z: 980, heading: -0.38, bank: -0.34, pitch: 0.05,
      speed: 58, throttle: 0.58, score: 5120, time: 158, fuel: 47, hull: 96,
      verticalSpeed: 2.2, ringIndex: 6, ringsPassed: 6, finished: true,
    });
    state.mission.rings.forEach((r) => { r.passed = true; });
    state.landing = landingGrade({ sinkRate: 1.6, centerOffset: 4, speed: 35 });
    cameraMode = 'chase';
    screen = 'complete';
  }
  if (name) elapsed = 12.4;
}

function handleActions() {
  for (const action of input.takeActions()) {
    if (action === 'm') {
      audio.unlock();
      audio.toggleMute();
      continue;
    }
    if (screen === 'title') {
      if (action === '1' || action === '2' || action === '3') {
        selectedMission = Number(action);
        state = createFlightState(missionById(selectedMission));
      } else if (action === 'enter' || action === 'click' || action === ' ') {
        startMission(selectedMission);
      }
    } else if (screen === 'playing') {
      if (action === 'c') {
        cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
      } else if (action === 'p' || action === 'escape') {
        screen = 'paused';
      } else if (action === 'r') {
        startMission(selectedMission);
      } else if (action === ' ' && state.mission.cargo && !state.onGround) {
        const events = [];
        if (dropCargo(state, events)) events.forEach((e) => audio.playEvent(e));
      } else if (action === 'click') {
        audio.unlock();
      }
    } else if (screen === 'paused') {
      if (action === 'p' || action === 'escape' || action === 'enter') screen = 'playing';
      else if (action === 'r') startMission(selectedMission);
      else if (action === 'q') screen = 'title';
    } else if (screen === 'crashed' || screen === 'complete') {
      if (action === 'r' || action === 'enter') startMission(selectedMission);
      else if (action === 'q' || action === 'escape') screen = 'title';
      else if (action === '1' || action === '2' || action === '3') {
        selectedMission = Number(action);
        startMission(selectedMission);
      }
    }
  }
}

function update(dt) {
  handleActions();
  if (screen !== 'playing' || shotMode) {
    audio.updateEngine(0, 0, false);
    return;
  }
  const controls = input.flightControls(elapsed);
  const events = [];
  const steps = 2;
  for (let i = 0; i < steps; i++) {
    stepFlight(state, controls, dt / steps, events);
  }
  events.forEach((e) => audio.playEvent(e));
  audio.updateEngine(state.throttle, state.speed, true);
  if (state.crashed) screen = 'crashed';
  if (state.finished) screen = 'complete';
}

function panel(x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(9,18,30,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,200,240,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle() {
  panel(64, 54, 620, 612, 0.84);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('ISLAND COURIER SERVICE', 100, 102);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('Skyline Courier', 98, 158);
  ctx.fillStyle = '#5ec8ff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('Ring Run', 100, 200);
  ctx.fillStyle = '#d7e9f7';
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillText('Thread the glowing rings, mind fuel and hull,', 100, 234);
  ctx.fillText('then land soft on the island runway.', 100, 258);

  MISSIONS.forEach((mission, i) => {
    const y = 286 + i * 86;
    const selected = mission.id === selectedMission;
    ctx.fillStyle = selected ? 'rgba(255,205,60,0.20)' : 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(96, y, 556, 72, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(150,200,240,0.35)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = selected ? '#ffd94d' : '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(`${mission.id}. ${mission.name}`, 116, y + 30);
    ctx.fillStyle = '#cfe6f7';
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillText(mission.tagline, 116, y + 55);
  });

  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 14.5px system-ui, sans-serif';
  ctx.fillText('Mouse steers. W/S throttle. A/D bank. Arrows pitch and bank.', 100, 568);
  ctx.fillText('Space drops cargo. C camera. P pause. R restart. M mute.', 100, 592);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press 1, 2 or 3 to choose, Enter to take off', 100, 632);
}

function drawPaused() {
  panel(WIDTH / 2 - 260, HEIGHT / 2 - 130, 520, 260, 0.86);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('Paused', WIDTH / 2, HEIGHT / 2 - 52);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('P or Enter: resume', WIDTH / 2, HEIGHT / 2 + 2);
  ctx.fillText('R: restart mission', WIDTH / 2, HEIGHT / 2 + 34);
  ctx.fillText('Q: back to title', WIDTH / 2, HEIGHT / 2 + 66);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawCrash() {
  panel(WIDTH / 2 - 320, HEIGHT / 2 - 170, 640, 340, 0.88);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('Aircraft down', WIDTH / 2, HEIGHT / 2 - 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(state.crashCause || 'The courier run ended early.', WIDTH / 2, HEIGHT / 2 - 48);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(
    `Rings ${state.ringsPassed}/${state.mission.rings.length}    Time ${formatTime(state.time)}    Score ${state.score}`,
    WIDTH / 2, HEIGHT / 2 + 8,
  );
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('R: fly it again    Q: title    1/2/3: switch mission', WIDTH / 2, HEIGHT / 2 + 78);
}

function drawComplete() {
  // Debrief panel sits left of centre so the aircraft and island stay in frame.
  const x = 56;
  const y = 150;
  const w = 556;
  const cx = x + w / 2;
  panel(x, y, w, 472, 0.80);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#54d97a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`MISSION ${state.mission.id} COMPLETE`, cx, y + 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(state.mission.name, cx, y + 100);
  const stars = finalStars(state);
  ctx.font = '54px system-ui, sans-serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? '#ffd94d' : 'rgba(255,255,255,0.25)';
    ctx.fillText(i < stars ? '\u2605' : '\u2606', cx + (i - 1) * 74, y + 168);
  }
  if (state.landing) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`Landing grade ${state.landing.grade} (${state.landing.total}/100)`, cx, y + 222);
  }
  ctx.fillStyle = '#e8f2fa';
  ctx.font = 'bold 21px system-ui, sans-serif';
  const lines = [
    `Time ${formatTime(state.time)}    Rings ${state.ringsPassed}/${state.mission.rings.length}`,
    `Fuel left ${Math.round(state.fuel)}%    Hull ${Math.round(state.hull)}%`,
    `Final score ${state.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, y + 272 + i * 40));
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('R: fly again    Q: title    1/2/3: next mission', cx, y + 428);
}

function render() {
  const camera = createCamera(state, screen === 'title' ? 'chase' : cameraMode, WIDTH, HEIGHT);
  drawWorld(ctx, camera, state, elapsed);
  if (screen === 'title') {
    drawAircraft(ctx, state, WIDTH, HEIGHT, elapsed);
    drawTitle();
    return;
  }
  if (cameraMode === 'cockpit') {
    drawCockpit(ctx, state, WIDTH, HEIGHT, elapsed);
  } else {
    drawAircraft(ctx, state, WIDTH, HEIGHT, elapsed);
  }
  if (screen !== 'complete' && screen !== 'crashed') {
    drawHud(ctx, state, WIDTH, HEIGHT, cameraMode);
  }
  if (screen === 'paused') drawPaused();
  if (screen === 'crashed') drawCrash();
  if (screen === 'complete') drawComplete();
}

stageShot(shotMode);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook for automated playtests: read state, start missions, set camera.
window.__skyline = {
  get screen() { return screen; },
  get cameraMode() { return cameraMode; },
  get state() { return state; },
  startMission,
  setCamera(mode) { cameraMode = mode; },
};

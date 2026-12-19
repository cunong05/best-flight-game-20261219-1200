// Heads up display: big readable altitude, speed and heading tapes that stay
// on screen in both views, plus throttle, vertical speed, fuel, hull,
// objective, ring count, timer, score, minimap and a guide arrow.

import { RUNWAY, objectiveText } from './missions.js';
import { headingDeg, nextRing, distanceTo } from './flight-model.js';
import { terrainHeight } from './terrain.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,20,32,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,200,240,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawSpeedTape(ctx, state, x, y, h) {
  panel(ctx, x, y, 104, h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, 104, h, 12);
  ctx.clip();
  const centerY = y + h / 2;
  const pxPerUnit = 3.1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  for (let v = 0; v <= 130; v += 10) {
    const ty = centerY + (state.speed - v) * pxPerUnit;
    if (ty < y + 30 || ty > y + h - 8) continue;
    ctx.strokeStyle = v < 26 ? '#ff6b5e' : 'rgba(210,230,245,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 66, ty);
    ctx.lineTo(x + 92, ty);
    ctx.stroke();
    ctx.fillStyle = v < 26 ? '#ff8a7d' : '#d7e9f7';
    ctx.fillText(String(v), x + 60, ty + 5);
  }
  // Stall band.
  ctx.fillStyle = 'rgba(255,70,55,0.28)';
  const stallTop = centerY + (state.speed - 26) * pxPerUnit;
  ctx.fillRect(x + 66, stallTop, 30, y + h - stallTop);
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(x + 104, centerY);
  ctx.lineTo(x + 88, centerY - 10);
  ctx.lineTo(x + 88, centerY + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(10,20,32,0.9)';
  ctx.beginPath();
  ctx.roundRect(x + 6, centerY - 19, 76, 38, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = state.stalled ? '#ff6b5e' : '#ffffff';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(state.speed)), x + 44, centerY + 9);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SPEED m/s', x + 52, y + 20);
}

function drawAltitudeTape(ctx, state, x, y, h) {
  panel(ctx, x, y, 112, h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, 112, h, 12);
  ctx.clip();
  const centerY = y + h / 2;
  const pxPerUnit = 0.55;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const base = Math.round(state.y / 50) * 50;
  for (let v = base - 400; v <= base + 400; v += 50) {
    if (v < 0) continue;
    const ty = centerY + (state.y - v) * pxPerUnit;
    if (ty < y + 30 || ty > y + h - 8) continue;
    ctx.strokeStyle = 'rgba(210,230,245,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 14, ty);
    ctx.lineTo(x + 40, ty);
    ctx.stroke();
    ctx.fillStyle = '#d7e9f7';
    ctx.fillText(String(v), x + 46, ty + 5);
  }
  // Ground marker.
  const ground = terrainHeight(state.x, state.z);
  const gy = centerY + (state.y - ground) * pxPerUnit;
  if (gy > y && gy < y + h) {
    ctx.fillStyle = 'rgba(120,90,50,0.85)';
    ctx.fillRect(x, gy, 112, y + h - gy);
    ctx.fillStyle = '#ffe2b0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`GND ${Math.round(ground)}`, x + 46, gy + 15);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(x, centerY);
  ctx.lineTo(x + 16, centerY - 10);
  ctx.lineTo(x + 16, centerY + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(10,20,32,0.9)';
  ctx.beginPath();
  ctx.roundRect(x + 24, centerY - 19, 82, 38, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.round(state.y))), x + 65, centerY + 9);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('ALTITUDE m', x + 56, y + 20);
}

function drawHeadingTape(ctx, state, width) {
  const w = 460;
  const x = width / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 54);
  const heading = headingDeg(state);
  const pxPerDeg = 4.2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, 54, 12);
  ctx.clip();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let raw = Math.floor((heading - 70) / 5) * 5; raw <= heading + 70; raw += 5) {
    const value = ((raw % 360) + 360) % 360;
    const tx = width / 2 + (raw - heading) * pxPerDeg;
    if (tx < x + 6 || tx > x + w - 6) continue;
    const major = value % 45 === 0;
    ctx.strokeStyle = 'rgba(210,230,245,0.85)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, y + 34);
    ctx.lineTo(tx, y + (major ? 46 : 41));
    ctx.stroke();
    if (labels[value]) {
      ctx.fillStyle = value === 0 ? '#ff8a7d' : '#ffffff';
      ctx.fillText(labels[value], tx, y + 24);
    } else if (value % 30 === 0) {
      ctx.fillStyle = '#9fd8ff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(String(value / 10), tx, y + 24);
      ctx.font = 'bold 16px system-ui, sans-serif';
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(width / 2, y + 54);
  ctx.lineTo(width / 2 - 9, y + 40);
  ctx.lineTo(width / 2 + 9, y + 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(10,20,32,0.92)';
  ctx.beginPath();
  ctx.roundRect(width / 2 - 52, y + 56, 104, 34, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')} deg`, width / 2, y + 80);

}

function drawMinimap(ctx, state, x, y, size) {
  panel(ctx, x, y, size, size, 0.72);
  const map = (wx, wz) => [
    x + size / 2 + (wx / 2800) * (size / 2),
    y + size / 2 + (wz / 2800) * (size / 2),
  ];
  // Island blob.
  ctx.fillStyle = 'rgba(226,205,150,0.95)';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size / 2, size * 0.43, size * 0.47, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(86,158,74,0.92)';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size / 2, size * 0.395, size * 0.435, 0, 0, Math.PI * 2);
  ctx.fill();
  // Runway.
  const [rx1, ry1] = map(RUNWAY.centerX, RUNWAY.centerZ - RUNWAY.halfLength);
  const [rx2, ry2] = map(RUNWAY.centerX, RUNWAY.centerZ + RUNWAY.halfLength);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(rx1, ry1);
  ctx.lineTo(rx2, ry2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RWY', rx2 + 5, ry2);
  // Rings.
  state.mission.rings.forEach((ring, i) => {
    const [px, py] = map(ring.x, ring.z);
    ctx.strokeStyle = ring.passed ? '#54d97a' : i === state.ringIndex ? '#ffd94d' : '#5ec8ff';
    ctx.lineWidth = i === state.ringIndex ? 3 : 2;
    ctx.beginPath();
    ctx.arc(px, py, i === state.ringIndex ? 7 : 5, 0, Math.PI * 2);
    ctx.stroke();
  });
  if (state.mission.dropZone && !state.cargoScored) {
    const [px, py] = map(state.mission.dropZone.x, state.mission.dropZone.z);
    ctx.fillStyle = '#ff8c32';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Aircraft arrow.
  const [ax, ay] = map(state.x, state.z);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#22303e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ISLAND MAP', x + 10, y + 17);
  ctx.fillStyle = '#ff8a7d';
  ctx.fillText('N', x + size - 18, y + 17);
}

function drawGuideArrow(ctx, state, width, height) {
  const ring = nextRing(state);
  const target = ring || (state.mission.cargo && !state.cargoDropped && state.mission.dropZone
    ? { x: state.mission.dropZone.x, y: state.y, z: state.mission.dropZone.z }
    : { x: RUNWAY.centerX, y: RUNWAY.elevation, z: RUNWAY.centerZ });
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const bearing = Math.atan2(dx, -dz);
  let relative = bearing - state.heading;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  const dist = Math.round(distanceTo(state, target));
  const cx = width / 2;
  const cy = 138;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(relative);
  ctx.fillStyle = ring ? '#ffd94d' : '#54d97a';
  ctx.strokeStyle = 'rgba(10,20,32,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(13, 10);
  ctx.lineTo(0, 3);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = ring ? `Ring ${state.ringIndex + 1}: ${dist} m` : `Target: ${dist} m`;
  ctx.fillStyle = 'rgba(10,20,32,0.65)';
  const w = ctx.measureText(label).width + 22;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy + 16, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, cx, cy + 34);
  void height;
}

export function drawHud(ctx, state, width, height, cameraMode) {
  drawHeadingTape(ctx, state, width);
  drawGuideArrow(ctx, state, width, height);
  drawSpeedTape(ctx, state, 18, 150, 330);
  drawAltitudeTape(ctx, state, width - 130, 150, 330);
  if (cameraMode === 'cockpit') drawMinimap(ctx, state, 18, height - 196, 178);
  else drawMinimap(ctx, state, width - 196, 492, 178);

  // Mission block, top left.
  panel(ctx, 18, 14, 318, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Mission ${state.mission.id}: ${state.mission.name}`, 34, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 15.5px system-ui, sans-serif';
  const objective = objectiveText(state);
  ctx.fillText(objective.length > 40 ? `${objective.slice(0, 40)}...` : objective, 34, 68);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(
    `Rings ${state.ringsPassed}/${state.mission.rings.length}   Time ${formatTime(state.time)}   Score ${state.score}`,
    34, 96,
  );
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 12.5px system-ui, sans-serif';
  ctx.fillText(cameraMode === 'cockpit' ? 'COCKPIT VIEW (C for chase)' : 'CHASE VIEW (C for cockpit)', 34, 118);

  // Systems block, bottom left (chase only; the cockpit panel shows these).
  if (cameraMode === 'cockpit') {
    drawCentreMessages(ctx, state, width, height);
    return;
  }
  const bx = 18;
  const by = height - 132;
  panel(ctx, bx, by, 300, 114);
  const rows = [
    { label: 'THROTTLE', value: state.throttle * 100, text: `${Math.round(state.throttle * 100)}%`, color: '#5ec8ff' },
    { label: 'FUEL', value: state.fuel, text: `${Math.round(state.fuel)}%`, color: state.fuel < 18 ? '#ff5040' : '#ffb340' },
    { label: 'HULL', value: state.hull, text: `${Math.round(state.hull)}%`, color: state.hull < 35 ? '#ff5040' : '#54d97a' },
  ];
  rows.forEach((row, i) => {
    const ry = by + 24 + i * 30;
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(row.label, bx + 14, ry + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(bx + 96, ry - 7, 132, 14, 7);
    ctx.fill();
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.roundRect(bx + 96, ry - 7, Math.max(5, 132 * clamp(row.value / 100, 0, 1)), 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(row.text, bx + 236, ry + 5);
  });
  const vs = state.verticalSpeed;
  ctx.fillStyle = vs < -6 ? '#ff8a7d' : '#cfe6f7';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillText(`Vertical speed ${vs >= 0 ? '+' : ''}${vs.toFixed(1)} m/s${state.gearDown ? '   GEAR DOWN' : ''}`, bx + 14, by + 104);

  drawCentreMessages(ctx, state, width, height);
}

function drawCentreMessages(ctx, state, width, height) {
  // Centre message and warnings.
  if (state.messageTimer > 0 && state.message) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 40;
    panel(ctx, width / 2 - w / 2, height - 86, w, 46, 0.78);
    ctx.fillStyle = '#ffd94d';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, width / 2, height - 55);
  }
  if (state.stalled) {
    ctx.fillStyle = 'rgba(190,30,20,0.88)';
    ctx.beginPath();
    ctx.roundRect(width / 2 - 150, 196, 300, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL: NOSE DOWN, ADD POWER', width / 2, 226);
  } else if (state.fuel <= 0) {
    ctx.fillStyle = 'rgba(190,90,20,0.9)';
    ctx.beginPath();
    ctx.roundRect(width / 2 - 130, 196, 260, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL EMPTY: GLIDE HOME', width / 2, 226);
  }
}

// Cockpit view: a lit instrument panel over the nose.
// Artificial horizon, altimeter, airspeed, heading compass, fuel and hull
// gauges, all driven by the live flight state.

import { headingDeg } from './flight-model.js';

function gaugeFace(ctx, x, y, r, label) {
  ctx.fillStyle = '#10161f';
  ctx.beginPath();
  ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a6b7c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r);
  face.addColorStop(0, '#232f3e');
  face.addColorStop(1, '#0d131c');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb6c9';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.84);
}

function needle(ctx, x, y, r, angle, color = '#ffd94d') {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
  ctx.lineTo(x + Math.cos(angle) * r * 0.82, y + Math.sin(angle) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#e8eef4';
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function ticks(ctx, x, y, r, count, start, sweep, labels) {
  ctx.fillStyle = '#d7e3ee';
  ctx.strokeStyle = '#d7e3ee';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= count; i++) {
    const a = start + (i / count) * sweep;
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84);
    ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    ctx.stroke();
    if (labels && labels[i] !== undefined) {
      ctx.fillText(labels[i], x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68);
    }
  }
}

function drawArtificialHorizon(ctx, x, y, r, state) {
  gaugeFace(ctx, x, y, r, 'ATTITUDE');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-state.bank);
  const pitchPx = state.pitch * r * 1.15;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  for (const off of [-0.45, -0.22, 0.22, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, pitchPx + off * r);
    ctx.lineTo(r * 0.32, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y);
  ctx.lineTo(x - r * 0.2, y);
  ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y);
  ctx.lineTo(x + r * 0.2, y);
  ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawAltimeter(ctx, x, y, r, altitudeM) {
  gaugeFace(ctx, x, y, r, 'ALT m');
  ticks(ctx, x, y, r, 10, -Math.PI / 2, Math.PI * 2, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '']);
  const hundreds = ((altitudeM % 1000) / 1000) * Math.PI * 2 - Math.PI / 2;
  const thousands = ((altitudeM % 10000) / 10000) * Math.PI * 2 - Math.PI / 2;
  needle(ctx, x, y, r * 0.62, thousands, '#9fd8ff');
  needle(ctx, x, y, r, hundreds);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.round(altitudeM))), x, y + r * 0.30);
}

function drawAirspeed(ctx, x, y, r, speedMs) {
  gaugeFace(ctx, x, y, r, 'SPEED m/s');
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ticks(ctx, x, y, r, 12, start, sweep, ['0', '', '20', '', '40', '', '60', '', '80', '', '100', '', '120']);
  // Stall arc in red.
  ctx.strokeStyle = '#ff5040';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.9, start, start + sweep * (26 / 120));
  ctx.stroke();
  const angle = start + sweep * Math.min(1, speedMs / 120);
  needle(ctx, x, y, r, angle, speedMs < 26 ? '#ff5040' : '#ffd94d');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(speedMs)), x, y + r * 0.30);
}

function drawCompass(ctx, x, y, r, heading) {
  gaugeFace(ctx, x, y, r, 'HEADING');
  const points = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-heading * Math.PI) / 180);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  points.forEach((label, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = label === 'N' ? '#ff6b5e' : '#d7e3ee';
    ctx.fillText(label, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.strokeStyle = '#d7e3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
    ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    ctx.stroke();
  });
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(x, y - r - 2);
  ctx.lineTo(x - 7, y - r + 12);
  ctx.lineTo(x + 7, y - r + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')} deg`, x, y + r * 0.30);
}

function drawFuelAndHull(ctx, x, y, state) {
  const w = 196;
  const rows = [
    { label: 'FUEL', value: state.fuel, color: state.fuel < 18 ? '#ff5040' : '#ffb340' },
    { label: 'HULL', value: state.hull, color: state.hull < 35 ? '#ff5040' : '#54d97a' },
    { label: 'THROTTLE', value: state.throttle * 100, color: '#5ec8ff' },
  ];
  ctx.fillStyle = 'rgba(13,19,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 104, 12);
  ctx.fill();
  ctx.strokeStyle = '#5a6b7c';
  ctx.lineWidth = 2;
  ctx.stroke();
  rows.forEach((row, i) => {
    const ry = y + 16 + i * 30;
    ctx.fillStyle = '#9fb6c9';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, x + 12, ry + 4);
    ctx.fillStyle = '#26313f';
    ctx.beginPath();
    ctx.roundRect(x + 78, ry - 6, 104, 13, 6);
    ctx.fill();
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.roundRect(x + 78, ry - 6, Math.max(4, 104 * Math.min(1, row.value / 100)), 13, 6);
    ctx.fill();
  });
}

export function drawCockpit(ctx, state, width, height, time) {
  // Windscreen frame pillars.
  ctx.fillStyle = '#141b24';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width * 0.10, 0);
  ctx.lineTo(width * 0.20, height * 0.62);
  ctx.lineTo(0, height * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(width * 0.90, 0);
  ctx.lineTo(width * 0.80, height * 0.62);
  ctx.lineTo(width, height * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(0, 0, width, 26);
  // Nose cowling and prop blur ahead.
  ctx.fillStyle = '#1c2632';
  ctx.beginPath();
  ctx.moveTo(width * 0.36, height * 0.66);
  ctx.quadraticCurveTo(width * 0.5, height * 0.56, width * 0.64, height * 0.66);
  ctx.lineTo(width * 0.68, height * 0.74);
  ctx.lineTo(width * 0.32, height * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,28,38,0.18)';
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.615, 150, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  const spin = time * (16 + state.throttle * 50);
  ctx.strokeStyle = 'rgba(20,28,38,0.55)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(width / 2, height * 0.615);
    ctx.lineTo(width / 2 + Math.cos(a) * 148, height * 0.615 + Math.sin(a) * 19);
    ctx.stroke();
  }

  // Panel.
  const panelY = height * 0.70;
  const grad = ctx.createLinearGradient(0, panelY, 0, height);
  grad.addColorStop(0, '#2a3644');
  grad.addColorStop(0.12, '#1a232f');
  grad.addColorStop(1, '#0e141d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(width * 0.06, height);
  ctx.lineTo(width * 0.13, panelY);
  ctx.quadraticCurveTo(width * 0.5, panelY - 34, width * 0.87, panelY);
  ctx.lineTo(width * 0.94, height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#54677c';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const gy = height * 0.872;
  const r = 68;
  drawAirspeed(ctx, width * 0.255, gy, r, state.speed);
  drawArtificialHorizon(ctx, width * 0.415, gy, r + 6, state);
  drawAltimeter(ctx, width * 0.575, gy, r, state.y);
  drawCompass(ctx, width * 0.725, gy, r, headingDeg(state));
  drawFuelAndHull(ctx, width * 0.815, gy - 52, state);

  // Warning lamps.
  const lamps = [
    { label: 'STALL', on: state.stalled, color: '#ff3b30' },
    { label: 'GEAR', on: state.gearDown, color: '#54d97a' },
    { label: 'FUEL LOW', on: state.fuel < 18, color: '#ffb340' },
  ];
  lamps.forEach((lamp, i) => {
    const x = width * 0.255 + i * 118 - 118;
    const y = panelY + 6;
    ctx.fillStyle = lamp.on ? lamp.color : '#26313f';
    ctx.beginPath();
    ctx.roundRect(x, y, 104, 26, 7);
    ctx.fill();
    ctx.fillStyle = lamp.on ? '#14100a' : '#71869c';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lamp.label, x + 52, y + 18);
  });
}

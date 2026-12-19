// The courier aircraft, drawn as a detailed vector plane for chase view.
// It banks and pitches with the flight model, the propeller spins with the
// throttle, navigation lights blink, and the gear drops near the ground.

export function drawAircraft(ctx, state, width, height, time) {
  const cx = width / 2;
  const cy = height * 0.62 - state.pitch * 90;
  const bank = state.bank;
  const scale = 1.55;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.86);
  ctx.scale(scale, scale);
  // Soft shadow blob under the aircraft when low.
  ctx.fillStyle = 'rgba(10,25,40,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 86, 120, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = '#eef3f7';
  const shade = '#c7d3de';
  const accent = '#e4572e';
  const dark = '#22303e';

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-58, 34);
  ctx.lineTo(58, 34);
  ctx.lineTo(44, 48);
  ctx.lineTo(-44, 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-7, 40);
  ctx.lineTo(0, -6);
  ctx.lineTo(9, 40);
  ctx.closePath();
  ctx.fill();

  // Main wings with slight dihedral, orange tips.
  for (const side of [-1, 1]) {
    const tipY = -14 - Math.abs(bank) * 8;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(side * 16, 2);
    ctx.lineTo(side * 168, tipY);
    ctx.lineTo(side * 174, tipY + 15);
    ctx.lineTo(side * 20, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,80,100,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(side * 140, tipY + 2.4);
    ctx.lineTo(side * 168, tipY);
    ctx.lineTo(side * 174, tipY + 15);
    ctx.lineTo(side * 146, tipY + 16.5);
    ctx.closePath();
    ctx.fill();
    // Aileron line.
    ctx.strokeStyle = 'rgba(60,80,100,0.5)';
    ctx.beginPath();
    ctx.moveTo(side * 52, 14);
    ctx.lineTo(side * 138, tipY + 12);
    ctx.stroke();
  }

  // Fuselage, seen from behind and slightly above.
  const fus = ctx.createLinearGradient(-30, 0, 30, 0);
  fus.addColorStop(0, shade);
  fus.addColorStop(0.5, body);
  fus.addColorStop(1, shade);
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(27, -58, 34, -20, 30, 18);
  ctx.bezierCurveTo(27, 44, 14, 56, 0, 56);
  ctx.bezierCurveTo(-14, 56, -27, 44, -30, 18);
  ctx.bezierCurveTo(-34, -20, -27, -58, 0, -64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,80,100,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Courier stripe and registration.
  ctx.fillStyle = accent;
  ctx.fillRect(-29, 26, 58, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKY-05', 0, 32.5);

  // Canopy glass with a sky reflection.
  const glass = ctx.createLinearGradient(0, -56, 0, -8);
  glass.addColorStop(0, '#bfe6ff');
  glass.addColorStop(0.55, '#4d86b8');
  glass.addColorStop(1, '#274b6e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(19, -52, 23, -30, 19, -12);
  ctx.bezierCurveTo(12, -4, -12, -4, -19, -12);
  ctx.bezierCurveTo(-23, -30, -19, -52, 0, -58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-7, -40, 5.5, 13, 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Pilot helmet dot.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(0, -24, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Engine cowling and spinning propeller disc.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(0, -63, 17, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const spin = time * (14 + state.throttle * 46);
  ctx.save();
  ctx.translate(0, -66);
  ctx.fillStyle = 'rgba(30,40,52,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.strokeStyle = 'rgba(24,32,42,0.75)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 60, Math.sin(a) * 11);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Landing gear near the ground.
  if (state.gearDown) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 18, 30);
      ctx.lineTo(side * 26, 58);
      ctx.stroke();
      ctx.fillStyle = '#141a20';
      ctx.beginPath();
      ctx.ellipse(side * 27, 64, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9fb2c2';
      ctx.beginPath();
      ctx.arc(side * 27, 64, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, -8);
    ctx.stroke();
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  const blink = Math.sin(time * 6) > 0.55;
  const lights = [
    { x: -172, y: -6, color: '#ff3b30' },
    { x: 172, y: -6, color: '#2ee66b' },
  ];
  for (const light of lights) {
    const glow = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 17);
    glow.addColorStop(0, light.color);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(light.x, light.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(0, 42, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

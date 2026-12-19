// Island terrain and the 3D world renderer.
// A recognisable island: sea, sand beaches, green hills, forested slopes,
// snow capped peaks, a coastal town, pine trees, clouds and a marked runway
// with approach lights. Everything is drawn with canvas polygons projected
// from real world coordinates, so chase and cockpit views share one world.

import { RUNWAY } from './missions.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function peak(x, z, cx, cz, height, radius) {
  const dx = x - cx;
  const dz = z - cz;
  return height * Math.exp(-(dx * dx + dz * dz) / (radius * radius));
}

export const TOWN = { x: 620, z: 1080, radius: 330 };

export function terrainHeight(x, z) {
  const islandDist = Math.hypot(x / 1.18, z);
  const islandMask = 1 - smooth(1650, 2450, islandDist);
  if (islandMask <= 0.001) return 0;
  let h = 34;
  h += peak(x, z, -1150, -1150, 300, 560); // main snow peak, north west
  h += peak(x, z, -250, -1450, 215, 520);
  h += peak(x, z, 950, -780, 185, 600);
  h += peak(x, z, -1500, 250, 150, 560);
  h += peak(x, z, 1250, 350, 120, 620);
  h += peak(x, z, 250, -350, 80, 700);
  h += 26 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6);
  h += 13 * Math.sin(x * 0.0041) * Math.sin(z * 0.0037 + 2.1);
  h *= islandMask;
  // Flatten the airfield plateau and the town terrace.
  const runwayBlend = 1 - smooth(0, 260, Math.max(
    Math.abs(x - RUNWAY.centerX) - 120,
    Math.abs(z - RUNWAY.centerZ) - (RUNWAY.halfLength + 130),
  ));
  h = h * (1 - runwayBlend) + RUNWAY.elevation * runwayBlend;
  const townDist = Math.hypot(x - TOWN.x, z - TOWN.z);
  const townBlend = 1 - smooth(TOWN.radius * 0.55, TOWN.radius, townDist);
  h = h * (1 - townBlend * 0.85) + 30 * townBlend * 0.85;
  return Math.max(0, h);
}

// Deterministic scatter so the island looks the same every visit.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const TREES = (() => {
  const rand = seededRandom(20261219);
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 340; i++) {
    const x = (rand() - 0.5) * 4200;
    const z = (rand() - 0.5) * 4200;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 185) continue;
    if (Math.abs(x - RUNWAY.centerX) < 150 && Math.abs(z - RUNWAY.centerZ) < 650) continue;
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.radius * 0.8) continue;
    trees.push({ x, z, h, size: 19 + rand() * 15, tone: rand() });
  }
  return trees;
})();

const BUILDINGS = (() => {
  const rand = seededRandom(777001);
  const list = [];
  for (let i = 0; i < 52; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * TOWN.radius * 0.72;
    const x = TOWN.x + Math.cos(angle) * dist;
    const z = TOWN.z + Math.sin(angle) * dist * 0.8;
    list.push({
      x, z, base: terrainHeight(x, z),
      w: 34 + rand() * 46, d: 34 + rand() * 40,
      height: 26 + rand() * (dist < 120 ? 95 : 48),
      tone: rand(),
    });
  }
  return list;
})();

const CLOUDS = (() => {
  const rand = seededRandom(424242);
  return Array.from({ length: 42 }, () => ({
    x: (rand() - 0.5) * 5600,
    y: 820 + rand() * 380,
    z: (rand() - 0.5) * 5600,
    size: 95 + rand() * 165,
    puff: 0.6 + rand() * 0.7,
  }));
})();

export const PALETTES = {
  day: {
    skyTop: '#2e6fb7', skyMid: '#7db8e8', skyLow: '#cfe9f7',
    sea: '#1d6f9f', seaFar: '#2b84b8', sand: [226, 205, 150],
    grass: [86, 158, 74], forest: [46, 112, 58], rock: [128, 122, 116],
    snow: [245, 248, 252], sun: '#fff3b0', sunGlow: 'rgba(255,240,170,0.55)',
    cloud: 'rgba(255,255,255,0.88)', haze: 'rgba(190,220,245,0.20)',
  },
  dusk: {
    skyTop: '#2c2a5e', skyMid: '#8a4a7d', skyLow: '#f2a65a',
    sea: '#274b73', seaFar: '#4a5f8a', sand: [214, 164, 116],
    grass: [74, 116, 66], forest: [40, 84, 54], rock: [116, 96, 96],
    snow: [250, 226, 214], sun: '#ffb347', sunGlow: 'rgba(255,150,70,0.6)',
    cloud: 'rgba(255,205,180,0.82)', haze: 'rgba(240,170,120,0.18)',
  },
};

function rgb(c, shade = 1) {
  return `rgb(${Math.round(clamp(c[0] * shade, 0, 255))},${Math.round(clamp(c[1] * shade, 0, 255))},${Math.round(clamp(c[2] * shade, 0, 255))})`;
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function groundColor(palette, height, x, z) {
  const patch = 0.5 + 0.5 * Math.sin(x * 0.011 + Math.sin(z * 0.009) * 2.4);
  let color;
  if (height < 7) color = palette.sand;
  else if (height < 60) color = mix(palette.grass, palette.forest, patch * 0.45);
  else if (height < 165) color = mix(palette.forest, palette.grass, patch * 0.35);
  else if (height < 240) color = mix(palette.rock, palette.forest, 0.35);
  else color = mix(palette.rock, palette.snow, smooth(240, 300, height));
  return color;
}

// Camera basis built from heading, pitch and bank. Chase sits behind and
// above the aircraft; cockpit sits at the pilot seat.
export function createCamera(state, mode, width, height) {
  const pitchView = state.pitch * (mode === 'cockpit' ? 0.9 : 0.55);
  const fx = Math.sin(state.heading) * Math.cos(pitchView);
  const fy = Math.sin(pitchView);
  const fz = -Math.cos(state.heading) * Math.cos(pitchView);
  let rx = Math.cos(state.heading);
  let rz = Math.sin(state.heading);
  // up = right cross forward, kept simple and stable for arcade angles
  const ux = -fy * rz;
  const uy = Math.cos(pitchView);
  const uz = fy * rx;
  const back = mode === 'cockpit' ? -2 : 52;
  const lift = mode === 'cockpit' ? 3.4 : 15;
  return {
    x: state.x - fx * back,
    y: state.y - fy * back + lift,
    z: state.z - fz * back,
    fx, fy, fz, rx, ry: 0, rz, ux, uy, uz,
    roll: -state.bank * (mode === 'cockpit' ? 0.92 : 0.62),
    focal: height * 0.98,
    width, height, mode,
  };
}

export function projectPoint(camera, x, y, z) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = z - camera.z;
  const cz = dx * camera.fx + dy * camera.fy + dz * camera.fz;
  if (cz < 4) return null;
  const cx = dx * camera.rx + dy * camera.ry + dz * camera.rz;
  const cy = dx * camera.ux + dy * camera.uy + dz * camera.uz;
  let sx = (cx / cz) * camera.focal;
  let sy = -(cy / cz) * camera.focal;
  const cos = Math.cos(camera.roll);
  const sin = Math.sin(camera.roll);
  const rotatedX = sx * cos - sy * sin;
  const rotatedY = sx * sin + sy * cos;
  return {
    x: camera.width / 2 + rotatedX,
    y: camera.height / 2 + rotatedY,
    depth: cz,
    scale: camera.focal / cz,
  };
}

function drawSky(ctx, camera, palette, state, time) {
  const { width, height } = camera;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.52, palette.skyMid);
  grad.addColorStop(0.72, palette.skyLow);
  grad.addColorStop(0.73, palette.seaFar);
  grad.addColorStop(1, palette.sea);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Sun placed by heading so it swings across the sky as you turn.
  const sunHeading = state.mission.palette === 'dusk' ? 4.35 : 2.5;
  const sunElev = state.mission.palette === 'dusk' ? 0.10 : 0.62;
  const sx = Math.sin(sunHeading) * 6000;
  const sz = -Math.cos(sunHeading) * 6000;
  const sun = projectPoint(camera, camera.x + sx, camera.y + Math.tan(sunElev) * 6000, camera.z + sz);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    glow.addColorStop(0, palette.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, state.mission.palette === 'dusk' ? 44 : 34, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawTerrainMesh(ctx, camera, palette) {
  const step = 165;
  const extent = 2800;
  const quads = [];
  for (let gx = -extent; gx < extent; gx += step) {
    for (let gz = -extent; gz < extent; gz += step) {
      const cx = gx + step / 2;
      const cz = gz + step / 2;
      const distSq = (cx - camera.x) ** 2 + (cz - camera.z) ** 2;
      if (distSq > 4600 * 4600) continue;
      const corners = [
        [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
      ].map(([x, z]) => ({ x, z, h: terrainHeight(x, z) }));
      const avgH = corners.reduce((sum, c) => sum + c.h, 0) / 4;
      quads.push({ corners, avgH, distSq, cx, cz });
    }
  }
  quads.sort((a, b) => b.distSq - a.distSq);
  for (const quad of quads) {
    const pts = quad.corners.map((c) => projectPoint(camera, c.x, Math.max(c.h, 0.4), c.z));
    if (pts.some((p) => !p)) continue;
    if (pts.every((p) => p.x < -80 || p.x > camera.width + 80 || p.y < -80 || p.y > camera.height + 80)) continue;
    const isSea = quad.avgH < 2.5;
    if (isSea) {
      const wave = 0.92 + 0.08 * Math.sin(quad.cx * 0.02 + quad.cz * 0.017);
      ctx.fillStyle = rgb(mix([29, 111, 159], [43, 132, 184], clamp(quad.distSq / 9000000, 0, 1)), wave);
      if (palette === PALETTES.dusk) ctx.fillStyle = rgb(mix([39, 75, 115], [92, 96, 140], clamp(quad.distSq / 9000000, 0, 1)), wave);
    } else {
      const slopeShade = clamp(0.82 + (quad.corners[0].h - quad.corners[2].h) * 0.004, 0.68, 1.12);
      const fog = clamp(1 - Math.sqrt(quad.distSq) / 5200, 0.55, 1);
      ctx.fillStyle = rgb(groundColor(palette, quad.avgH, quad.cx, quad.cz), slopeShade * (0.72 + fog * 0.28));
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }
}

function polygon(ctx, camera, points, fill) {
  const pts = points.map(([x, y, z]) => projectPoint(camera, x, y, z));
  if (pts.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  return true;
}

function drawRunway(ctx, camera, palette, time) {
  const { centerX: cx, centerZ: cz, halfLength: hl, halfWidth: hw, elevation: ey } = RUNWAY;
  const y = ey + 1.2;
  // Apron and strip.
  polygon(ctx, camera, [
    [cx - hw - 26, y - 0.4, cz - hl - 30], [cx + hw + 26, y - 0.4, cz - hl - 30],
    [cx + hw + 26, y - 0.4, cz + hl + 30], [cx - hw - 26, y - 0.4, cz + hl + 30],
  ], palette === PALETTES.dusk ? '#5c5a58' : '#8b8d84');
  polygon(ctx, camera, [
    [cx - hw, y, cz - hl], [cx + hw, y, cz - hl],
    [cx + hw, y, cz + hl], [cx - hw, y, cz + hl],
  ], palette === PALETTES.dusk ? '#33363d' : '#3c4148');
  // Threshold piano keys at both ends.
  for (const endSign of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const z0 = cz + endSign * (hl - 46);
      const z1 = cz + endSign * (hl - 8);
      polygon(ctx, camera, [
        [cx + i * 12 - 3.4, y + 0.25, z0], [cx + i * 12 + 3.4, y + 0.25, z0],
        [cx + i * 12 + 3.4, y + 0.25, z1], [cx + i * 12 - 3.4, y + 0.25, z1],
      ], '#f4f6f8');
    }
  }
  // Centreline dashes.
  for (let z = cz - hl + 70; z < cz + hl - 60; z += 64) {
    polygon(ctx, camera, [
      [cx - 1.6, y + 0.25, z], [cx + 1.6, y + 0.25, z],
      [cx + 1.6, y + 0.25, z + 34], [cx - 1.6, y + 0.25, z + 34],
    ], '#ffd94d');
  }
  // Edge lights and the approach light ladder south of the threshold.
  const blink = 0.65 + 0.35 * Math.sin(time * 5);
  for (let z = cz - hl; z <= cz + hl; z += 86) {
    for (const side of [-1, 1]) {
      const p = projectPoint(camera, cx + side * (hw + 7), y + 2, z);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,230,150,${blink})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(2.4 * p.scale, 1.4, 5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 1; i <= 7; i++) {
    const z = cz + hl + i * 52;
    const p = projectPoint(camera, cx, terrainHeight(cx, z) + 5, z);
    if (!p) continue;
    const r = clamp(3.2 * p.scale, 1.8, 7);
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    glow.addColorStop(0, 'rgba(255,255,210,0.9)');
    glow.addColorStop(1, 'rgba(255,255,210,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTownAndTrees(ctx, camera, palette) {
  const items = [];
  for (const b of BUILDINGS) {
    const distSq = (b.x - camera.x) ** 2 + (b.z - camera.z) ** 2;
    if (distSq < 3400 * 3400) items.push({ kind: 'building', ...b, distSq });
  }
  for (const t of TREES) {
    const distSq = (t.x - camera.x) ** 2 + (t.z - camera.z) ** 2;
    if (distSq < 2600 * 2600) items.push({ kind: 'tree', ...t, distSq });
  }
  items.sort((a, b) => b.distSq - a.distSq);
  for (const item of items) {
    if (item.kind === 'tree') {
      const base = projectPoint(camera, item.x, item.h, item.z);
      const top = projectPoint(camera, item.x, item.h + item.size, item.z);
      if (!base || !top) continue;
      const w = clamp(item.size * 0.42 * base.scale, 1, 26);
      ctx.fillStyle = rgb(mix(palette.forest, [24, 70, 34], item.tone));
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(base.x - w, base.y);
      ctx.lineTo(base.x + w, base.y);
      ctx.closePath();
      ctx.fill();
    } else {
      const baseY = item.base;
      const topY = item.base + item.height;
      const hw = item.w / 2;
      const hd = item.d / 2;
      const wall = palette === PALETTES.dusk
        ? rgb(mix([150, 118, 104], [196, 150, 120], item.tone))
        : rgb(mix([214, 205, 190], [168, 182, 196], item.tone));
      const roof = palette === PALETTES.dusk ? '#6e3f3a' : '#9a4f3d';
      // Two visible faces plus a roof quad, in island space.
      polygon(ctx, camera, [
        [item.x - hw, baseY, item.z + hd], [item.x + hw, baseY, item.z + hd],
        [item.x + hw, topY, item.z + hd], [item.x - hw, topY, item.z + hd],
      ], wall);
      polygon(ctx, camera, [
        [item.x + hw, baseY, item.z + hd], [item.x + hw, baseY, item.z - hd],
        [item.x + hw, topY, item.z - hd], [item.x + hw, topY, item.z + hd],
      ], rgb(mix([150, 142, 132], [120, 130, 142], item.tone)));
      polygon(ctx, camera, [
        [item.x - hw, topY, item.z + hd], [item.x + hw, topY, item.z + hd],
        [item.x + hw, topY, item.z - hd], [item.x - hw, topY, item.z - hd],
      ], roof);
      // Lit windows on the south face when close enough to read.
      const face = projectPoint(camera, item.x, baseY + item.height * 0.55, item.z + hd);
      if (face && face.scale > 0.55) {
        ctx.fillStyle = palette === PALETTES.dusk ? 'rgba(255,214,130,0.95)' : 'rgba(70,100,130,0.8)';
        const cols = 3;
        const rows = Math.max(2, Math.round(item.height / 22));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if ((r * 7 + c * 3 + Math.round(item.tone * 10)) % 3 === 0) continue;
            const wx = face.x + (c - 1) * item.w * 0.24 * face.scale;
            const wy = face.y + (r - rows / 2) * 13 * face.scale;
            ctx.fillRect(wx - 2.2 * face.scale, wy - 3 * face.scale, 4.4 * face.scale, 6 * face.scale);
          }
        }
      }
    }
  }
}

function drawClouds(ctx, camera, palette) {
  const sorted = [...CLOUDS].sort((a, b) =>
    ((b.x - camera.x) ** 2 + (b.z - camera.z) ** 2) - ((a.x - camera.x) ** 2 + (a.z - camera.z) ** 2));
  for (const cloud of sorted) {
    const p = projectPoint(camera, cloud.x, cloud.y, cloud.z);
    if (!p) continue;
    const w = cloud.size * p.scale;
    if (w < 6 || p.x < -w || p.x > camera.width + w) continue;
    ctx.fillStyle = palette.cloud;
    for (const [ox, oy, s] of [[-0.42, 0.08, 0.55], [0, -0.1, 0.78], [0.44, 0.06, 0.58], [0.1, 0.14, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * cloud.puff, w * s * 0.62, w * s * 0.30 * cloud.puff, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRings(ctx, camera, state, time) {
  const rings = state.mission.rings;
  // Far rings first so the next ring draws on top.
  const order = rings.map((ring, i) => ({ ring, i })).sort((a, b) => {
    const da = (a.ring.x - camera.x) ** 2 + (a.ring.z - camera.z) ** 2;
    const db = (b.ring.x - camera.x) ** 2 + (b.ring.z - camera.z) ** 2;
    return db - da;
  });
  for (const { ring, i } of order) {
    const p = projectPoint(camera, ring.x, ring.y, ring.z);
    if (!p) continue;
    const radiusPx = ring.radius * p.scale;
    if (radiusPx < 3) continue;
    const isNext = i === state.ringIndex;
    const pulse = isNext ? 1 + 0.05 * Math.sin(time * 4.2) : 1;
    const r = radiusPx * pulse;
    const color = ring.passed ? 'rgba(90,230,140,' : isNext ? 'rgba(255,205,60,' : 'rgba(90,220,255,';
    const alpha = ring.passed ? 0.35 : isNext ? 1 : 0.62;
    ctx.save();
    ctx.shadowColor = isNext ? 'rgba(255,190,40,0.95)' : 'rgba(80,200,255,0.8)';
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.strokeStyle = `${color}${alpha})`;
    ctx.lineWidth = clamp(r * 0.10, 2.5, 15);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.85})`;
    ctx.lineWidth = clamp(r * 0.035, 1, 5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    // Cardinal beads make the ring read as a gate, not a halo.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + time * (isNext ? 0.7 : 0.15);
      ctx.fillStyle = `${color}${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, clamp(r * 0.055, 1.6, 7), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext) {
      ctx.fillStyle = 'rgba(20,30,45,0.72)';
      const label = `RING ${i + 1}`;
      ctx.font = 'bold 15px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 18;
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - r - 34, w, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, p.y - r - 21);
    }
    ctx.restore();
  }
}

function drawDropZoneAndCargo(ctx, camera, state, time) {
  const zone = state.mission.dropZone;
  if (zone && state.mission.cargo && !state.cargoScored) {
    const points = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const x = zone.x + Math.cos(a) * zone.radius;
      const z = zone.z + Math.sin(a) * zone.radius;
      points.push([x, terrainHeight(x, z) + 3, z]);
    }
    const pts = points.map(([x, y, z]) => projectPoint(camera, x, y, z));
    if (pts.every(Boolean)) {
      ctx.fillStyle = 'rgba(255,130,40,0.30)';
      ctx.strokeStyle = 'rgba(255,150,50,0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Orange flare smoke column.
    const base = terrainHeight(zone.x, zone.z);
    for (let i = 0; i < 7; i++) {
      const rise = ((time * 26 + i * 34) % 240);
      const p = projectPoint(camera, zone.x + Math.sin(time + i) * 7, base + 8 + rise, zone.z);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,140,50,${0.55 * (1 - rise / 260)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp((9 + rise * 0.05) * p.scale, 2, 30), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.cargo) {
    const p = projectPoint(camera, state.cargo.x, state.cargo.y, state.cargo.z);
    if (p) {
      const s = clamp(7 * p.scale, 3, 30);
      ctx.fillStyle = '#b5814a';
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.strokeStyle = '#6e4a26';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.beginPath();
      ctx.moveTo(p.x - s / 2, p.y);
      ctx.lineTo(p.x + s / 2, p.y);
      ctx.stroke();
    }
  }
}

export function drawWorld(ctx, camera, state, time) {
  const palette = PALETTES[state.mission.palette] || PALETTES.day;
  drawSky(ctx, camera, palette, state, time);
  drawTerrainMesh(ctx, camera, palette);
  drawDropZoneAndCargo(ctx, camera, state, time);
  drawRunway(ctx, camera, palette, time);
  drawTownAndTrees(ctx, camera, palette);
  drawRings(ctx, camera, state, time);
  drawClouds(ctx, camera, palette);
  // Light haze at the horizon sells distance.
  ctx.fillStyle = palette.haze;
  ctx.fillRect(0, camera.height * 0.58, camera.width, camera.height * 0.16);
}

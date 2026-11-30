// Emberfall Vale — the world: seeded terrain, gatherable nodes, ponds,
// built structures, and the day/night clock. No drawing here; render.js
// reads this state, main.js advances it.
import { WORLD, DAY_LENGTH, NIGHT_START, NIGHT_END } from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scatter(rand, count, margin, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard++;
    const x = margin + rand() * (WORLD.width - margin * 2);
    const y = margin + rand() * (WORLD.height - margin * 2);
    if (avoid && avoid.some((p) => Math.hypot(p.x - x, p.y - y) < p.r)) continue;
    if (spots.some((p) => Math.hypot(p.x - x, p.y - y) < 46)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function createWorld() {
  const rand = mulberry32(WORLD.seed);
  const center = { x: WORLD.width / 2, y: WORLD.height / 2, r: 180 };
  const ponds = scatter(rand, WORLD.pondCount, 260, [center]).map((p) => ({
    ...p, r: 90 + rand() * 70,
  }));
  const pondAvoid = ponds.map((p) => ({ x: p.x, y: p.y, r: p.r + 60 }));

  const trees = scatter(rand, WORLD.treeCount, 90, pondAvoid).map((p) => ({
    ...p, kind: rand() < 0.3 ? 'ember' : 'pine',
    hits: 3, maxHits: 3, sway: rand() * Math.PI * 2,
  }));
  const rocks = scatter(rand, WORLD.rockCount, 90, pondAvoid).map((p) => ({
    ...p, hits: 3, maxHits: 3, size: 20 + rand() * 16,
  }));
  const berries = scatter(rand, WORLD.berryCount, 90, pondAvoid).map((p) => ({
    ...p, hits: 1, maxHits: 1, glow: rand() * Math.PI * 2,
  }));
  const mushrooms = scatter(rand, WORLD.mushroomCount, 90, pondAvoid).map((p) => ({
    ...p, hits: 1, maxHits: 1,
  }));
  const flowers = scatter(rand, WORLD.flowerCount, 60, pondAvoid).map((p) => ({
    ...p, color: ['#e86a92', '#f2c14e', '#c9a7eb', '#ffffff'][Math.floor(rand() * 4)],
  }));

  return {
    time: 0.12,            // fraction of the day; 0 = dawn, 0.5 = noon
    day: 1,
    elapsed: 0,
    rain: 0,               // 0..1 rain intensity, drifts with the weather
    rainTarget: 0,
    weatherTimer: 8,
    trees, rocks, berries, mushrooms, flowers, ponds,
    structures: [],        // { kind: 'campfire'|'fence'|'shelter', x, y, lit, hp }
    particles: [],         // { x, y, vx, vy, life, maxLife, size, color, kind }
    floaters: [],          // floating "+2 wood" texts { x, y, life, text, color }
    messages: [],          // toast log { text, life }
  };
}

export function isNight(world) {
  return world.time >= NIGHT_START && world.time < NIGHT_END;
}

export function daylight(world) {
  // 1 at noon, 0 in deep night; smooth dawn/dusk ramps for the light.
  const t = world.time;
  if (t < 0.06) return 0.25 + (t / 0.06) * 0.75;
  if (t < NIGHT_START) return 1;
  if (t < NIGHT_START + 0.08) return 1 - ((t - NIGHT_START) / 0.08) * 0.95;
  if (t < NIGHT_END - 0.06) return 0.05;
  if (t < NIGHT_END) return 0.05 + ((t - (NIGHT_END - 0.06)) / 0.06) * 0.95;
  return 1;
}

export function timeLabel(world) {
  const h = Math.floor(world.time * 24);
  const m = Math.floor((world.time * 24 - h) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const phase = isNight(world) ? 'Night' : (world.time < 0.12 ? 'Dawn' : (world.time < 0.45 ? 'Morning' : (world.time < NIGHT_START ? 'Afternoon' : 'Dusk')));
  return { clock: `${hh}:${mm}`, phase };
}

export function advanceWorld(world, dt) {
  world.elapsed += dt;
  const before = world.time;
  world.time += dt / DAY_LENGTH;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
  }
  // Weather drifts: rain comes and goes in slow waves.
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    world.weatherTimer = 14 + Math.random() * 18;
    world.rainTarget = Math.random() < 0.3 ? 0.4 + Math.random() * 0.6 : 0;
  }
  world.rain += (world.rainTarget - world.rain) * Math.min(1, dt * 0.25);
  // Particles age out.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'ember' ? -14 : 30) * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt; f.y -= 26 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
  for (let i = world.messages.length - 1; i >= 0; i--) {
    world.messages[i].life -= dt;
    if (world.messages[i].life <= 0) world.messages.splice(i, 1);
  }
  return before;
}

export function addMessage(world, text) {
  world.messages.push({ text, life: 4 });
  if (world.messages.length > 4) world.messages.shift();
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, life: 1.1, text, color: color || '#ffe9a8' });
}

export function burst(world, x, y, kind, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * speed;
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      life: 0.4 + Math.random() * 0.5, maxLife: 0.9,
      size: 2 + Math.random() * 3, color, kind,
    });
  }
}

export function nearestNode(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  const consider = (list, kind) => {
    for (const n of list) {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { bestD = d; best = { node: n, kind, list }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.berries, 'berry');
  consider(world.mushrooms, 'mushroom');
  return best;
}

export function nearestStructure(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const s of world.structures) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

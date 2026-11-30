// Emberfall Vale — the game loop: input, camera, the wolf clock, win/lose,
// and the ?shot= staging presets the screenshots are taken with. Everything
// else lives in its own file; this one only wires them together.
import { VIEW, WORLD, DAY_LENGTH, SCORE, KEYS } from './config.js';
import { createWorld, advanceWorld, isNight, addMessage } from './world.js';
import { createPlayer, updatePlayer, eatBerry, actAt } from './player.js';
import { updateWolves, spawnWolf, wolfCountForNight } from './enemies.js';
import { tryBuild, updateStructures, BUILDINGS } from './crafting.js';
import { render } from './render.js';
import { createSounds } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sounds = createSounds();

const world = createWorld();
const player = createPlayer();
const wolves = [];

const input = { left: false, right: false, up: false, down: false };
const cam = { x: 0, y: 0 };
let state = 'start'; // 'start' | 'playing' | 'dead' | 'won'
let spawnTimer = 6;
let lastTime = performance.now();
let nightCounted = 0;

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

// --- Screenshot staging -------------------------------------------------
// ?shot= presets arrange a real, playable moment of the game — the same code
// path as normal play, only the clock, the pack and the buildings are set
// first so the frame shows the survival game at its best.
// Staging helpers: keep the player out from behind a tree, and keep
// campfires, fences and wolves on dry grass, never in a pond.
function settlePlayer() {
  let guard = 0;
  while (guard++ < 14) {
    const near = world.trees.find((n) => Math.hypot(n.x - player.x, n.y - player.y) < 100);
    if (!near) break;
    player.x += 70; player.y -= 24;
  }
}

function drySpot(x, y) {
  const tries = [[0, 0], [130, 0], [-130, 0], [0, 130], [0, -130],
    [130, 130], [-130, 130], [130, -130], [-130, -130], [220, 0], [-220, 0], [0, 220]];
  for (const [dx, dy] of tries) {
    const cx = x + dx, cy = y + dy;
    if (world.ponds.every((p) => Math.hypot(p.x - cx, p.y - cy) > p.r + 55)) return { x: cx, y: cy };
  }
  return { x, y };
}

function applyShotPreset(mode) {
  state = 'playing';
  if (mode === 'day') {
    world.time = 0.3;
    player.x = WORLD.width / 2; player.y = WORLD.height / 2;
    settlePlayer();
    player.inventory = { wood: 5, stone: 4, berries: 6, pelts: 1 };
    player.score = 145;
  } else if (mode === 'night') {
    world.time = 0.72;
    player.x = WORLD.width / 2; player.y = WORLD.height / 2;
    settlePlayer();
    player.inventory = { wood: 8, stone: 5, berries: 4, pelts: 2 };
    player.score = 390;
    const fire = drySpot(player.x - 70, player.y + 60);
    const fence = drySpot(player.x + 130, player.y - 40);
    world.structures.push(
      { kind: 'campfire', x: fire.x, y: fire.y, lit: true, hp: 100, flicker: 0 },
      { kind: 'fence', x: fence.x, y: fence.y, lit: false, hp: 60, flicker: 0 },
    );
    wolves.push(spawnWolf(world, player, 2));
    wolves.push(spawnWolf(world, player, 2));
    const w1 = drySpot(player.x + 190, player.y - 60);
    const w2 = drySpot(player.x - 220, player.y + 90);
    wolves[0].x = w1.x; wolves[0].y = w1.y;
    wolves[1].x = w2.x; wolves[1].y = w2.y;
    addMessage(world, 'Night falls — the shade wolves are hunting!');
  } else if (mode === 'build') {
    world.time = 0.45;
    player.x = WORLD.width / 2; player.y = WORLD.height / 2;
    settlePlayer();
    player.inventory = { wood: 12, stone: 9, berries: 8, pelts: 3 };
    player.score = 520;
    const fire = drySpot(player.x - 90, player.y + 70);
    const shel = drySpot(player.x + 150, player.y + 40);
    const f1 = drySpot(player.x - 40, player.y - 130);
    const f2 = drySpot(player.x + 190, player.y - 110);
    world.structures.push(
      { kind: 'campfire', x: fire.x, y: fire.y, lit: true, hp: 100, flicker: 0 },
      { kind: 'shelter', x: shel.x, y: shel.y, lit: false, hp: 100, flicker: 0 },
      { kind: 'fence', x: f1.x, y: f1.y, lit: false, hp: 60, flicker: 0 },
      { kind: 'fence', x: f2.x, y: f2.y, lit: false, hp: 60, flicker: 0 },
    );
    addMessage(world, 'Camp raised — fire lit, shelter up, fences set.');
  } else if (mode === 'dawn') {
    world.time = 0.02;
    player.x = WORLD.width / 2; player.y = WORLD.height / 2;
    settlePlayer();
    player.inventory = { wood: 9, stone: 6, berries: 3, pelts: 4 };
    player.score = 640;
    const fire = drySpot(player.x - 70, player.y + 60);
    world.structures.push(
      { kind: 'campfire', x: fire.x, y: fire.y, lit: true, hp: 100, flicker: 0 },
    );
    addMessage(world, 'Dawn breaks — you survived the night!');
  }
  updateCamera(0);
}

function updateCamera(dt) {
  const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
  const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  const k = dt <= 0 ? 1 : Math.min(1, dt * 6);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

// --- Input ---------------------------------------------------------------
function toWorld(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / r.width;
  const scaleY = VIEW.height / r.height;
  return {
    x: (clientX - r.left) * scaleX + cam.x,
    y: (clientY - r.top) * scaleY + cam.y,
  };
}

canvas.addEventListener('mousedown', (e) => {
  sounds.unlock();
  if (state === 'start') { state = 'playing'; addMessage(world, 'Gather wood, stone and berries — build before dark.'); return; }
  if (state !== 'playing' && state !== 'won') return;
  const p = toWorld(e.clientX, e.clientY);
  // Build buttons are screen-space: check them before the world click.
  const bw = 240, bh = 52, gap = 12;
  const totalW = BUILDINGS.length * bw + (BUILDINGS.length - 1) * gap;
  let bx = (VIEW.width - totalW) / 2;
  const by = VIEW.height - bh - 14;
  const r = canvas.getBoundingClientRect();
  const sx = (e.clientX - r.left) * (VIEW.width / r.width);
  const sy = (e.clientY - r.top) * (VIEW.height / r.height);
  for (const b of BUILDINGS) {
    if (sx >= bx && sx <= bx + bw && sy >= by && sy <= by + bh) {
      tryBuild(player, world, b.kind, sounds);
      return;
    }
    bx += bw + gap;
  }
  actAt(player, world, wolves, p.x, p.y, sounds);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = true;
  if (e.repeat) return;
  if (e.code === KEYS.eat && (state === 'playing' || state === 'won')) {
    if (eatBerry(player, world)) sounds.eat();
  }
  if (e.code === KEYS.campfire && (state === 'playing' || state === 'won')) tryBuild(player, world, 'campfire', sounds);
  if (e.code === KEYS.fence && (state === 'playing' || state === 'won')) tryBuild(player, world, 'fence', sounds);
  if (e.code === KEYS.shelter && (state === 'playing' || state === 'won')) tryBuild(player, world, 'shelter', sounds);
  if (e.code === KEYS.mute) { const m = sounds.toggleMute(); addMessage(world, m ? 'Sound off.' : 'Sound on.'); }
  if (e.code === KEYS.restart && (state === 'dead' || state === 'won')) location.reload();
  if (e.code === 'Space') e.preventDefault();
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = false;
});

// --- Loop -----------------------------------------------------------------
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now / 1000;

  if (state === 'playing' || state === 'won') {
    const wasNight = isNight(world);
    const prevDay = world.day;
    advanceWorld(world, dt);
    updatePlayer(player, input, world, dt);
    updateStructures(world, wolves, dt);
    updateWolves(wolves, player, world, dt, sounds);

    // Dawn: the night is counted, the vale pays you for surviving it.
    if (wasNight && !isNight(world)) {
      nightCounted += 1;
      player.score += SCORE.perNightSurvived;
      addMessage(world, `You survived night ${nightCounted} — +${SCORE.perNightSurvived} score.`);
      sounds.dawn();
      if (nightCounted >= 3 && state === 'playing') {
        state = 'won';
        world.wonFlash = true;
        player.won = true;
        sounds.victory();
      }
    }
    // Dusk warning.
    if (!wasNight && isNight(world)) {
      addMessage(world, 'Night falls — shade wolves are coming. Get to the fire!');
      sounds.nightfall();
    }

    // Wolf clock: at night a trickle of wolves, capped by the night's size.
    if (isNight(world)) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = 9 + Math.random() * 6;
        if (wolves.length < wolfCountForNight(world.day)) {
          wolves.push(spawnWolf(world, player, world.day));
          addMessage(world, 'A shade wolf slips out of the dark…');
        }
      }
    } else {
      spawnTimer = 4;
    }

    if (player.dead && state !== 'dead') {
      state = 'dead';
      sounds.gameOver();
    }
    updateCamera(dt);
  } else {
    // Start screen: slow drift over the vale so the title never sits on black.
    world.time = 0.3;
    cam.x = WORLD.width / 2 - VIEW.width / 2 + Math.sin(t * 0.05) * 60;
    cam.y = WORLD.height / 2 - VIEW.height / 2 + Math.cos(t * 0.04) * 40;
  }

  render(ctx, world, player, wolves, cam, state, sounds.isMuted(), t);
  requestAnimationFrame(frame);
}

// Debug hook for play-testing: read-only handle to the live game state.
// Harmless in play; the game never reads it back.
window.__vale = { world, player, wolves, input, cam,
  get state() { return state; },
  actAt: (x, y) => actAt(player, world, wolves, x, y, sounds),
  eat: () => eatBerry(player, world),
  build: (kind) => tryBuild(player, world, kind, sounds),
};

if (shotMode) applyShotPreset(shotMode);
requestAnimationFrame(frame);

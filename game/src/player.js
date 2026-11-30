// Emberfall Vale — the player: Wren, warden of the vale. Movement, health and
// hunger, the inventory, eating, gathering and the axe swing. main.js calls
// updatePlayer every frame and the action functions on input.
import { PLAYER, YIELDS, SCORE, WORLD } from './config.js';
import { nearestNode, addFloater, burst, addMessage } from './world.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2 + 60,
    vx: 0, vy: 0,
    facing: 1,            // -1 left, 1 right
    walkPhase: 0,
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    attackTimer: 0,
    swing: 0,             // 0..1 axe-swing animation progress
    swingAngle: 0,
    inventory: { wood: 0, stone: 0, berries: 2, pelts: 0 },
    gathered: 0,
    wolvesDrivenOff: 0,
    structuresBuilt: 0,
    score: 0,
    dead: false,
    won: false,
  };
}

export function updatePlayer(player, input, world, dt, onDamage) {
  if (player.dead) return;
  const night = world.time >= 0.58 && world.time < 0.96;
  // Hunger always drains; faster at night. Starving eats health.
  player.hunger -= (PLAYER.hungerPerSecond + (night ? PLAYER.hungerNightExtra : 0)) * dt;
  if (player.hunger <= 0) {
    player.hunger = 0;
    player.health -= PLAYER.starveDamagePerSecond * dt;
    if (player.health <= 0) { player.health = 0; player.dead = true; }
  }
  // Shelter heals you when you rest beside it.
  const shelter = world.structures.find((s) => s.kind === 'shelter'
    && Math.hypot(s.x - player.x, s.y - player.y) < 130);
  if (shelter && player.health < PLAYER.maxHealth) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.healNearShelterPerSecond * dt);
  }

  // Movement: WASD / arrows, clamped to the world.
  let mx = 0; let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  player.moving = mx !== 0 || my !== 0;
  player.vx = (mx / len) * PLAYER.speed;
  player.vy = (my / len) * PLAYER.speed;
  player.x = Math.max(24, Math.min(WORLD.width - 24, player.x + player.vx * dt));
  player.y = Math.max(24, Math.min(WORLD.height - 24, player.y + player.vy * dt));
  if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  if (player.moving) player.walkPhase += dt * 11;

  player.attackTimer = Math.max(0, player.attackTimer - dt);
  if (player.swing > 0) player.swing = Math.max(0, player.swing - dt * 2.6);
  if (onDamage) onDamage(dt);
}

export function eatBerry(player, world) {
  if (player.inventory.berries <= 0) {
    addMessage(world, 'No emberberries — pick the glowing bushes!');
    return false;
  }
  if (player.hunger >= PLAYER.maxHunger && player.health >= PLAYER.maxHealth) {
    addMessage(world, 'Already full and healthy.');
    return false;
  }
  player.inventory.berries -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 34);
  player.health = Math.min(PLAYER.maxHealth, player.health + 6);
  addFloater(world, player.x, player.y - 34, '+34 food', '#ff9d5c');
  burst(world, player.x, player.y - 10, 'leaf', '#ff7a3c', 8, 60);
  return true;
}

// Click action: gather the nearest node in range, else swing at a wolf.
export function actAt(player, world, wolves, wx, wy, sounds) {
  if (player.dead || player.attackTimer > 0) return;
  player.attackTimer = PLAYER.attackCooldown;
  player.swing = 1;
  player.swingAngle = Math.atan2(wy - player.y, wx - player.x);
  // Wolf first: an axe swing that connects hurts.
  let hitWolf = null;
  for (const w of wolves) {
    if (Math.hypot(w.x - player.x, w.y - player.y) < PLAYER.attackRange + 14) { hitWolf = w; break; }
  }
  if (hitWolf) {
    hitWolf.health -= PLAYER.attackDamage;
    hitWolf.flash = 0.18;
    hitWolf.x += Math.cos(player.swingAngle) * 26;
    hitWolf.y += Math.sin(player.swingAngle) * 26;
    addFloater(world, hitWolf.x, hitWolf.y - 26, `-${PLAYER.attackDamage}`, '#ff6b5e');
    burst(world, hitWolf.x, hitWolf.y, 'hit', '#ffd166', 10, 120);
    sounds.swing();
    return;
  }
  const found = nearestNode(world, wx, wy, PLAYER.gatherRange + 40)
    || nearestNode(world, player.x, player.y, PLAYER.gatherRange);
  if (!found) {
    sounds.swing();
    return;
  }
  const { node, kind, list } = found;
  node.hits -= 1;
  const gain = YIELDS[kind];
  burst(world, node.x, node.y - 10, 'leaf',
    kind === 'tree' ? '#7ed957' : kind === 'rock' ? '#c9c9c9' : '#ff7a3c', 10, 110);
  if (kind === 'tree') sounds.chop();
  else if (kind === 'rock') sounds.mine();
  else sounds.pickup();
  if (node.hits <= 0) {
    const idx = list.indexOf(node);
    if (idx >= 0) list.splice(idx, 1);
    if (gain.wood) { player.inventory.wood += gain.wood; addFloater(world, node.x, node.y - 30, `+${gain.wood} wood`, '#a5d6a7'); }
    if (gain.stone) { player.inventory.stone += gain.stone; addFloater(world, node.x, node.y - 30, `+${gain.stone} stone`, '#cfd8dc'); }
    if (gain.berries) { player.inventory.berries += gain.berries; addFloater(world, node.x, node.y - 30, `+${gain.berries} berries`, '#ff9d5c'); }
    player.gathered += 1;
    player.score += SCORE.perGather;
    burst(world, node.x, node.y - 10, 'leaf', '#ffe9a8', 14, 140);
  }
}

export function canAfford(player, cost) {
  return player.inventory.wood >= (cost.wood || 0)
    && player.inventory.stone >= (cost.stone || 0);
}

export function spend(player, cost) {
  player.inventory.wood -= cost.wood || 0;
  player.inventory.stone -= cost.stone || 0;
}

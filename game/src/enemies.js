// Emberfall Vale — the threat: shade wolves. They slip out of the dark at
// night, hunt the player, and fear campfire light. main.js owns the spawn
// clock; this file owns how a wolf thinks and moves.
import { WOLF, WORLD, SCORE } from './config.js';
import { addFloater, burst, addMessage } from './world.js';

export function createWolf(x, y, day) {
  return {
    x, y,
    health: WOLF.maxHealth + (day - 1) * 12,
    maxHealth: WOLF.maxHealth + (day - 1) * 12,
    biteTimer: 0,
    flash: 0,
    phase: Math.random() * Math.PI * 2,
    howled: false,
  };
}

export function spawnWolf(world, player, day) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 420 + Math.random() * 160;
  const x = Math.max(30, Math.min(WORLD.width - 30, player.x + Math.cos(angle) * dist));
  const y = Math.max(30, Math.min(WORLD.height - 30, player.y + Math.sin(angle) * dist));
  return createWolf(x, y, day);
}

export function updateWolves(wolves, player, world, dt, sounds) {
  const night = world.time >= 0.58 && world.time < 0.96;
  for (let i = wolves.length - 1; i >= 0; i--) {
    const w = wolves[i];
    w.phase += dt * 6;
    w.biteTimer = Math.max(0, w.biteTimer - dt);
    w.flash = Math.max(0, w.flash - dt);

    if (w.health <= 0) {
      player.inventory.pelts += 1;
      player.wolvesDrivenOff += 1;
      player.score += SCORE.perWolfDrivenOff;
      addFloater(world, w.x, w.y - 24, '+1 shade pelt  +40', '#b39ddb');
      burst(world, w.x, w.y, 'hit', '#7e57c2', 18, 160);
      addMessage(world, 'Shade wolf driven off! Its pelt is yours.');
      sounds.wolfDown();
      wolves.splice(i, 1);
      continue;
    }

    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;

    // Fire fear: a lit campfire pushes wolves back and burns them inside it.
    let repelled = false;
    for (const s of world.structures) {
      if (s.kind !== 'campfire' || !s.lit) continue;
      const fd = Math.hypot(s.x - w.x, s.y - w.y);
      if (fd < WOLF.fireFearRadius) {
        repelled = true;
        const push = (WOLF.fireFearRadius - fd) / WOLF.fireFearRadius;
        w.x -= (dx / dist) * push * 60 * dt * 3;
        w.y -= (dy / dist) * push * 60 * dt * 3;
        if (fd < 90) w.health -= WOLF.fireBurnPerSecond * dt;
      }
    }

    if (player.dead) continue;
    if (!repelled) {
      const speed = (night ? WOLF.nightSpeed : WOLF.speed) * (w.flash > 0 ? 0.4 : 1);
      w.x += (dx / dist) * speed * dt;
      w.y += (dy / dist) * speed * dt;
    }

    // Bite when close enough.
    if (dist < WOLF.radius + 24 && w.biteTimer <= 0) {
      w.biteTimer = WOLF.biteCooldown;
      player.health -= WOLF.biteDamage;
      addFloater(world, player.x, player.y - 34, `-${WOLF.biteDamage}`, '#ff6b5e');
      burst(world, player.x, player.y, 'hit', '#ff6b5e', 8, 110);
      sounds.bite();
      if (player.health <= 0) {
        player.health = 0;
        player.dead = true;
        addMessage(world, 'Wren has fallen to the dark…');
      }
    }

    // At dawn the pack melts back into the woods.
    if (!night && world.time > 0.02 && world.time < 0.2 && Math.random() < dt * 0.5) {
      burst(world, w.x, w.y, 'hit', '#7e57c2', 12, 90);
      wolves.splice(i, 1);
    }
  }
}

export function wolfCountForNight(day) {
  return Math.min(2 + day, 6);
}

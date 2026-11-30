// Emberfall Vale — crafting and building. Three things the player can raise
// from gathered wood and stone, each answering a different danger:
// fire keeps the wolves back, fence buys room, shelter heals.
import { COSTS, SCORE } from './config.js';
import { canAfford, spend } from './player.js';
import { addMessage, addFloater, burst, nearestStructure } from './world.js';

export const BUILDINGS = [
  { kind: 'campfire', key: '1', name: 'Campfire', cost: COSTS.campfire,
    blurb: 'wolves fear it' },
  { kind: 'fence', key: '2', name: 'Spike Fence', cost: COSTS.fence,
    blurb: 'slows the pack' },
  { kind: 'shelter', key: '3', name: 'Shelter', cost: COSTS.shelter,
    blurb: 'rest to heal' },
];

export function tryBuild(player, world, kind, sounds) {
  const def = BUILDINGS.find((b) => b.kind === kind);
  if (!def) return false;
  if (!canAfford(player, def.cost)) {
    addMessage(world, `Need ${def.cost.wood} wood${def.cost.stone ? ` + ${def.cost.stone} stone` : ''} for a ${def.name}.`);
    sounds.deny();
    return false;
  }
  // Do not stack buildings on top of each other.
  if (nearestStructure(world, player.x, player.y + 30, 70)) {
    addMessage(world, 'Too close to another building — step aside.');
    sounds.deny();
    return false;
  }
  spend(player, def.cost);
  const built = {
    kind,
    x: player.x,
    y: player.y + 46,
    lit: kind === 'campfire',
    hp: kind === 'fence' ? 60 : 100,
    flicker: Math.random() * Math.PI * 2,
  };
  world.structures.push(built);
  player.structuresBuilt += 1;
  player.score += SCORE.perStructure;
  addFloater(world, built.x, built.y - 40, `${def.name} built!`, '#ffe9a8');
  burst(world, built.x, built.y - 10, 'leaf', '#ffe9a8', 16, 130);
  addMessage(world, `${def.name} raised — ${def.blurb}.`);
  sounds.build();
  return true;
}

// Fences slow wolves that push through them; a fence at 0 hp collapses.
export function updateStructures(world, wolves, dt) {
  for (let i = world.structures.length - 1; i >= 0; i--) {
    const s = world.structures[i];
    s.flicker += dt * 9;
    if (s.kind === 'campfire' && s.lit) {
      if (Math.random() < dt * 22) {
        world.particles.push({
          x: s.x + (Math.random() - 0.5) * 22,
          y: s.y - 8,
          vx: (Math.random() - 0.5) * 12,
          vy: -46 - Math.random() * 30,
          life: 0.5 + Math.random() * 0.5, maxLife: 1,
          size: 2 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#ffb347' : '#ff7847',
          kind: 'ember',
        });
      }
    }
    if (s.kind === 'fence') {
      for (const w of wolves) {
        if (Math.hypot(w.x - s.x, w.y - s.y) < 42) {
          s.hp -= 26 * dt;
          w.x += (w.x - s.x) * 0.02;
          w.y += (w.y - s.y) * 0.02;
        }
      }
      if (s.hp <= 0) {
        burst(world, s.x, s.y, 'leaf', '#a1887f', 14, 120);
        addMessage(world, 'A spike fence was torn down!');
        world.structures.splice(i, 1);
      }
    }
  }
}

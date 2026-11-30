// Emberfall Vale — tuning constants. One clear job: every number the game
// balances on lives here, so the other files read like rules, not magic numbers.
export const WORLD = {
  width: 2600,
  height: 1900,
  seed: 20261130,
  treeCount: 64,
  rockCount: 30,
  berryCount: 26,
  mushroomCount: 18,
  flowerCount: 90,
  pondCount: 3,
};

export const VIEW = { width: 1280, height: 800 };

// One full day lasts this long in seconds; night is the dangerous half.
export const DAY_LENGTH = 96;
export const NIGHT_START = 0.58; // fraction of the day when dusk falls
export const NIGHT_END = 0.96;   // fraction when dawn breaks

export const PLAYER = {
  radius: 20,
  speed: 235,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.55,
  hungerNightExtra: 0.35,
  starveDamagePerSecond: 2.5,
  gatherRange: 92,
  attackRange: 78,
  attackDamage: 34,
  attackCooldown: 0.42,
  healNearShelterPerSecond: 2.0,
};

export const COSTS = {
  campfire: { wood: 3, stone: 2 },
  fence: { wood: 4, stone: 0 },
  shelter: { wood: 6, stone: 4 },
};

// What each gatherable yields per hit, and how many hits it takes.
export const YIELDS = {
  tree: { wood: 2, hits: 3 },
  rock: { stone: 2, hits: 3 },
  berry: { berries: 3, hits: 1 },
  mushroom: { berries: 1, hits: 1 },
};

export const WOLF = {
  radius: 18,
  speed: 168,
  nightSpeed: 196,
  maxHealth: 70,
  biteDamage: 9,
  biteCooldown: 1.1,
  // Wolves fear fire: they will not cross this radius of a lit campfire,
  // and standing in it burns them.
  fireFearRadius: 170,
  fireBurnPerSecond: 14,
};

export const SCORE = {
  perGather: 5,
  perWolfDrivenOff: 40,
  perNightSurvived: 120,
  perStructure: 25,
};

export const KEYS = {
  eat: 'KeyE',
  campfire: 'Digit1',
  fence: 'Digit2',
  shelter: 'Digit3',
  mute: 'KeyM',
  restart: 'KeyR',
};

// @ts-check
/**
 * Shared constants, biome definitions, class blessings, relics, and run-state schema
 * for Dragons & Dungeons: Emberkeep.
 */

export const VIEW_W = 480;
export const VIEW_H = 270;
export const WORLD_W = 2400;
export const WORLD_H = 270;

export const BIOMES = [
  {
    id: 'crypts',
    index: 0,
    roman: 'I',
    title: 'THE SUNKEN CRYPTS',
    subtitle: 'Moonlit Vaults of the Fallen Guard',
    startX: 0,
    endX: 840,
  },
  {
    id: 'foundry',
    index: 1,
    roman: 'II',
    title: 'THE MAGMA FOUNDRY',
    subtitle: 'Forges of the Cinder Anvil',
    startX: 840,
    endX: 1680,
  },
  {
    id: 'sanctum',
    index: 2,
    roman: 'III',
    title: "THE WYRM'S SANCTUM",
    subtitle: 'Hoard of Ignis Rex',
    startX: 1680,
    endX: WORLD_W,
  },
];

export const BOSS_ARENA = {
  triggerX: 1790,
  minX: 1740,
  maxX: 2348,
  floorY: 224,
  bossSpawnX: 2200,
  bossSpawnY: 130,
};

export const CLASSES = {
  vanguard: {
    id: 'vanguard',
    name: 'VANGUARD',
    desc: 'HIGH HP · WIDE CLEAVE · IRON PARRY',
    maxHp: 130,
    maxMana: 70,
    maxStamina: 100,
    damageMult: 1.15,
    speedMult: 0.96,
    spellMult: 0.95,
    parryWindow: 0.24,
    flasks: 4,
    accentHex: 0xd93a32,
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'PYROMANCER',
    desc: 'HIGH MANA · SUNFIRE WAVE · SWIFT DASH',
    maxHp: 95,
    maxMana: 130,
    maxStamina: 110,
    damageMult: 0.95,
    speedMult: 1.04,
    spellMult: 1.38,
    parryWindow: 0.18,
    flasks: 3,
    accentHex: 0xff8b2c,
  },
  shadowblade: {
    id: 'shadowblade',
    name: 'SHADOWBLADE',
    desc: 'FAST COMBO · CRIT STRIKES · AGILE STEP',
    maxHp: 105,
    maxMana: 90,
    maxStamina: 130,
    damageMult: 1.1,
    speedMult: 1.14,
    spellMult: 1.05,
    parryWindow: 0.20,
    flasks: 3,
    accentHex: 0x54d8ff,
  },
};

export const RELICS = [
  {
    id: 'sunfire_edge',
    name: 'SUNFIRE SIGIL',
    desc: '+28% SWORD DAMAGE & BURNING CLEAVE',
    apply(stats) {
      stats.damageMult *= 1.28;
      stats.relics.push('SUNFIRE SIGIL');
    },
  },
  {
    id: 'aegis_heart',
    name: 'AEGIS HEART',
    desc: '+40 MAX HP, FULL HEAL & +2 FLASKS',
    apply(stats) {
      stats.maxHp += 40;
      stats.hp = stats.maxHp;
      stats.maxFlasks += 2;
      stats.flasks = stats.maxFlasks;
      stats.relics.push('AEGIS HEART');
    },
  },
  {
    id: 'frost_crown',
    name: 'ARCANE CROWN',
    desc: '+45 MAX MANA, +35% SPELL POWER & FAST REGEN',
    apply(stats) {
      stats.maxMana += 45;
      stats.mana = stats.maxMana;
      stats.spellMult *= 1.35;
      stats.manaRegenMult *= 1.6;
      stats.relics.push('ARCANE CROWN');
    },
  },
];

export const EVENTS = {
  HERO_JUMP: 'hero:jump',
  HERO_LAND: 'hero:land',
  HERO_STEP: 'hero:step',
  HERO_ATTACK: 'hero:attack',
  HERO_POGO: 'hero:pogo',
  HERO_PLUNGE: 'hero:plunge',
  HERO_WALL_SLIDE: 'hero:wall_slide',
  HERO_DASH: 'hero:dash',
  HERO_PARRY: 'hero:parry',
  HERO_BLOCK: 'hero:block',
  HERO_SPELL: 'hero:spell',
  HERO_HEAL: 'hero:heal',
  HERO_HURT: 'hero:hurt',
  HERO_DEATH: 'hero:death',
  ENEMY_HIT: 'enemy:hit',
  ENEMY_KILL: 'enemy:kill',
  GUARD_BREAK: 'enemy:guard_break',
  BOSS_WAKE: 'boss:wake',
  BOSS_ROAR: 'boss:roar',
  BOSS_PHASE: 'boss:phase',
  BOSS_STAGGER: 'boss:stagger',
  BOSS_FIRE: 'boss:fire',
  BOSS_SLAM: 'boss:slam',
  BOSS_DEFEAT: 'boss:defeat',
  LEVER_PULL: 'world:lever',
  CHEST_OPEN: 'world:chest',
  CRATE_BREAK: 'world:crate_break',
  CHECKPOINT_LIT: 'world:checkpoint',
  ALTAR_OPEN: 'world:altar',
  RELIC_PICK: 'world:relic',
  PICKUP_GOLD: 'pickup:gold',
  PICKUP_ORB: 'pickup:orb',
  BIOME_CHANGE: 'world:biome',
  WATER_SPLASH: 'world:splash',
};

/**
 * Resolve which biome contains world X.
 * @param {number} x
 */
export function biomeAt(x) {
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    if (x >= BIOMES[i].startX) return BIOMES[i];
  }
  return BIOMES[0];
}

/**
 * Create fresh run state for a new playthrough.
 * @param {'vanguard'|'pyromancer'|'shadowblade'} [classId]
 */
export function createRunState(classId = 'vanguard') {
  const cls = CLASSES[classId] || CLASSES.vanguard;
  return {
    classId: cls.id,
    className: cls.name,
    hp: cls.maxHp,
    maxHp: cls.maxHp,
    displayHp: cls.maxHp,
    mana: cls.maxMana,
    maxMana: cls.maxMana,
    stamina: cls.maxStamina,
    maxStamina: cls.maxStamina,
    flasks: cls.flasks,
    maxFlasks: cls.flasks,
    damageMult: cls.damageMult,
    speedMult: cls.speedMult,
    spellMult: cls.spellMult,
    manaRegenMult: 1.0,
    parryWindow: cls.parryWindow,
    gold: 0,
    slain: 0,
    parries: 0,
    comboCount: 0,
    comboTimer: 0,
    peakCombo: 0,
    comboBanner: '',
    dashCooldownFrac: 0,
    spellCooldownFrac: 0,
    parryActive: false,
    guarding: false,
    staminaWarnTimer: 0,
    hurtVignette: 0,
    parryFlash: 0,
    damageDealt: 0,
    damageTaken: 0,
    elapsed: 0,
    biomeIndex: 0,
    biomeName: BIOMES[0].title,
    biomeBannerTimer: 3.2,
    gateOpen: false,
    altarUsed: false,
    checkpointsLit: 0,
    checkpointX: 56,
    checkpointY: 204,
    bossActive: false,
    bossDefeated: false,
    bossStaggered: false,
    bossStaggerTimer: 0,
    bossPhaseBanner: '',
    bossPhaseBannerTimer: 0,
    bossHp: 420,
    bossMaxHp: 420,
    bossPhase: 1,
    bossName: 'IGNIS REX, THE EMBER WYRM',
    relics: /** @type {string[]} */ ([]),
    floatingTexts: /** @type {Array<{x:number,y:number,vy:number,text:string,color:number,life:number,maxLife:number,big?:boolean}>} */ ([]),
    promptText: '',
    victory: false,
    defeat: false,
    paused: false,
    altarMenuOpen: false,
    muted: false,
  };
}

/**
 * Push a floating damage or loot callout in world space.
 * @param {any} run
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {number} color
 * @param {boolean} [big]
 */
export function addFloatingText(run, x, y, text, color = 0xfff0cc, big = false) {
  run.floatingTexts.push({
    x,
    y,
    vy: big ? -26 : -18,
    text,
    color,
    life: big ? 1.15 : 0.85,
    maxLife: big ? 1.15 : 0.85,
    big,
  });
  if (run.floatingTexts.length > 48) run.floatingTexts.shift();
}

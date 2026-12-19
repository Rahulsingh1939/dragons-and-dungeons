// @ts-check
/**
 * Master dark-fantasy color ramps and deferred-lighting palette registration
 * for Dragons & Dungeons: Emberkeep.
 * Keeps total colors strictly <= 256 so PixelCore's LUT snap is crisp and band-free.
 */
import {
  rampFrom, mixRamps, buildPalette, registerPalette, hexToLinear,
} from '../engine/pixelcore.js';

// Core architectural & environment ramps (dark -> light)
export const RAMP_CRYPT = rampFrom([0x0b0e18, 0x1b2336, 0x33405a, 0x586985, 0x8ea0b8], 6);
export const RAMP_ASHLAR = rampFrom([0x121218, 0x292832, 0x484654, 0x736f7e, 0xa8a3b0], 6);
export const RAMP_OBSIDIAN = rampFrom([0x07070c, 0x14131d, 0x262434, 0x413c54, 0x67607e], 5);
export const RAMP_MOSS = rampFrom([0x091614, 0x17322c, 0x2b5749, 0x4f846e, 0x84b59c], 5);
export const RAMP_WATER = rampFrom([0x081622, 0x123045, 0x20546e, 0x478aa4, 0x9cd2e0], 5);
export const RAMP_WOOD = rampFrom([0x1a0e0a, 0x3a2116, 0x643b24, 0x915b37, 0xc48b5a], 5);
export const RAMP_IRON = rampFrom([0x0d0e13, 0x20232c, 0x3a3f4d, 0x626b7d, 0x95a1b4], 5);

// Emissive, fire, lava, gold, and magic ramps
export const RAMP_EMBER = rampFrom([0x3c0c08, 0x8c200c, 0xd94814, 0xff8b28, 0xffd260, 0xfff6cf], 6);
export const RAMP_GOLD = rampFrom([0x2e1b08, 0x6d4410, 0xb57b1c, 0xedb83e, 0xffe88c], 5);
export const RAMP_FROST = rampFrom([0x0c1e3a, 0x194e86, 0x3292d4, 0x76d4ff, 0xe2f9ff], 5);

// Hero & creature ramps
export const RAMP_SKIN = rampFrom([0x321c14, 0x784836, 0xc08666, 0xf0c8a8], 4);
export const RAMP_STEEL = rampFrom([0x141720, 0x363e50, 0x69768e, 0xa8b6ca, 0xe8eff8], 5);
export const RAMP_CRIMSON = rampFrom([0x24070a, 0x5c0f16, 0xa61d24, 0xe03d34, 0xff7b66], 5);
export const RAMP_BONE = rampFrom([0x1c1a18, 0x4a453c, 0x8a8272, 0xc8bfab, 0xf2ebd8], 5);
export const RAMP_GOBLIN = rampFrom([0x121d10, 0x2b4522, 0x4f7438, 0x82a85a], 4);

// Ancient Dragon Boss (Ignis Rex) ramps
export const RAMP_DRAGON_SCALE = rampFrom([0x12080a, 0x341114, 0x681f1d, 0xa43424, 0xd85c34], 5);
export const RAMP_DRAGON_BELLY = rampFrom([0x2d120a, 0x6c2e14, 0xb8581e, 0xf09c38, 0xffe07c], 5);
export const RAMP_DRAGON_WING = rampFrom([0x1c080c, 0x441216, 0x76211c, 0xb23b26], 4);

// Linear RGB light colors for WebGL2 lights
export const LIGHT_TORCH = hexToLinear(0xff9238);
export const LIGHT_LAVA = hexToLinear(0xff4e14);
export const LIGHT_MOON = hexToLinear(0x6c9ce8);
export const LIGHT_FROST = hexToLinear(0x52c8ff);
export const LIGHT_GOLD = hexToLinear(0xffcf58);
export const LIGHT_CRIMSON = hexToLinear(0xff3830);
export const LIGHT_DRAGON_FIRE = hexToLinear(0xff781c);

export const OUTLINE_DARK = 0x09080e;

// Lit mixed ramps so torchlight, lava glow, and cold moonlight never band under palette snap
const MIX_CRYPT_TORCH = mixRamps(RAMP_CRYPT, RAMP_EMBER, [0.35, 0.7]);
const MIX_ASHLAR_TORCH = mixRamps(RAMP_ASHLAR, RAMP_EMBER, [0.35, 0.7]);
const MIX_OBSIDIAN_LAVA = mixRamps(RAMP_OBSIDIAN, RAMP_EMBER, [0.4, 0.75]);
const MIX_CRYPT_MOON = mixRamps(RAMP_CRYPT, RAMP_FROST, [0.3, 0.6]);
const MIX_DRAGON_FIRE = mixRamps(RAMP_DRAGON_SCALE, RAMP_EMBER, [0.45, 0.8]);

export const ALL_RAMPS = [
  RAMP_CRYPT,
  RAMP_ASHLAR,
  RAMP_OBSIDIAN,
  RAMP_MOSS,
  RAMP_WATER,
  RAMP_WOOD,
  RAMP_IRON,
  RAMP_EMBER,
  RAMP_GOLD,
  RAMP_FROST,
  RAMP_SKIN,
  RAMP_STEEL,
  RAMP_CRIMSON,
  RAMP_BONE,
  RAMP_GOBLIN,
  RAMP_DRAGON_SCALE,
  RAMP_DRAGON_BELLY,
  RAMP_DRAGON_WING,
  ...MIX_CRYPT_TORCH,
  ...MIX_ASHLAR_TORCH,
  ...MIX_OBSIDIAN_LAVA,
  ...MIX_CRYPT_MOON,
  ...MIX_DRAGON_FIRE,
];

let registered = false;

export const PALETTE_NAME = 'emberkeep';

export function initPalette() {
  if (registered) return PALETTE_NAME;
  const pal = buildPalette({
    ramps: ALL_RAMPS,
    colors: [OUTLINE_DARK, 0x05060a, 0x0f1320, 0xfff8e6, 0xffffff],
  });
  registerPalette(PALETTE_NAME, pal);
  registered = true;
  return PALETTE_NAME;
}

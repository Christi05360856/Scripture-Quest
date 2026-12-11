/**
 * ScriptureQuest v2 — Avatar engine
 *
 * Cartoon people generated locally with DiceBear's "Avataaars" style (no network, works offline).
 * An avatar is a small JSON config, so it is cheap to store on the user's profile and to render
 * anywhere. Anyone without a saved avatar gets a stable, friendly one derived from their user id.
 *
 * Style licence: "Free for personal and commercial use" (Pablo Stanley's Avataaars, via DiceBear).
 */
import { createAvatar } from '@dicebear/core';
import * as style from '@dicebear/avataaars';

/* ---------------------------------------------------------------- catalogue (builder + defaults) */
export const AVATAR_OPTIONS = {
  skinColor: ['ffdbb4', 'edb98a', 'd08b5b', 'ae5d29', '614335'],
  top: [
    'shortFlat', 'shortRound', 'shortCurly', 'shortWaved', 'theCaesar', 'theCaesarAndSidePart', 'sides', 'shavedSides',
    'fro', 'froBand', 'dreads01', 'dreads02', 'dreads', 'frizzle', 'shaggy', 'shaggyMullet',
    'straight01', 'straight02', 'straightAndStrand', 'longButNotTooLong', 'curly', 'curvy', 'bob', 'bun', 'bigHair', 'frida',
    'hijab', 'turban', 'hat', 'winterHat02'
  ],
  hairColor: ['2c1b18', '4a312c', '724133', 'a55728', 'b58143', 'd6b370', 'ecdcbf', 'e8e1e1', 'c93305', 'f59797'],
  facialHair: ['none', 'beardLight', 'beardMedium', 'beardMajestic', 'moustacheFancy', 'moustacheMagnum'],
  eyes: ['default', 'happy', 'wink', 'squint', 'side', 'surprised', 'closed'],
  eyebrows: ['defaultNatural', 'default', 'raisedExcitedNatural', 'raisedExcited', 'flatNatural', 'upDownNatural'],
  mouth: ['smile', 'default', 'twinkle', 'serious', 'tongue', 'concerned', 'eating'],
  accessories: ['none', 'prescription01', 'prescription02', 'round', 'wayfarers', 'sunglasses', 'kurt'],
  clothing: ['shirtCrewNeck', 'shirtVNeck', 'shirtScoopNeck', 'hoodie', 'collarAndSweater', 'blazerAndShirt', 'blazerAndSweater', 'overall', 'graphicShirt'],
  clothesColor: ['262e33', '3c4f5c', '25557c', '5199e4', '65c9ff', 'b1e2ff', 'a7ffc4', 'ffffb1', 'ffafb9', 'ff488e', 'ff5c5c', '929598', 'e6e6e6', 'ffffff'],
  backgroundColor: ['dbeafe', 'e0e7ff', 'fce7f3', 'fef3c7', 'dcfce7', 'ccfbf1', 'fee2e2', 'e5e7eb']
};

// Hair styles that already include headwear: hat colour follows the outfit colour.
const HEADWEAR = new Set(['hijab', 'turban', 'hat', 'winterHat02']);

// Friendly pools used for generated defaults (no hats, no odd faces).
const DEFAULT_POOLS = {
  skinColor: AVATAR_OPTIONS.skinColor,
  top: AVATAR_OPTIONS.top.filter((t) => !HEADWEAR.has(t)),
  hairColor: ['2c1b18', '4a312c', '724133', 'a55728', 'b58143', 'd6b370'],
  facialHair: ['none', 'none', 'none', 'beardLight', 'beardMedium', 'moustacheFancy'],
  eyes: ['default', 'happy', 'wink', 'squint'],
  eyebrows: ['defaultNatural', 'default', 'raisedExcitedNatural', 'flatNatural'],
  mouth: ['smile', 'default', 'twinkle'],
  accessories: ['none', 'none', 'none', 'prescription01', 'prescription02', 'round', 'wayfarers'],
  clothing: ['shirtCrewNeck', 'shirtVNeck', 'shirtScoopNeck', 'hoodie', 'collarAndSweater', 'blazerAndShirt', 'overall'],
  clothesColor: AVATAR_OPTIONS.clothesColor,
  backgroundColor: AVATAR_OPTIONS.backgroundColor
};

export const AVATAR_KEYS = Object.keys(AVATAR_OPTIONS);

/* ---------------------------------------------------------------- deterministic defaults */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = hash(String(seed || 'guest')) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Longer / styled hair: generated defaults never pair these with facial hair.
const NO_BEARD_WITH = new Set(['bob', 'bun', 'curly', 'curvy', 'frida', 'longButNotTooLong', 'straight01', 'straight02',
  'straightAndStrand', 'bigHair', 'froBand', 'hijab']);

export function defaultAvatarConfig(seed) {
  const next = rng(seed);
  const pick = (arr) => arr[Math.floor(next() * arr.length)];
  const cfg = { v: 1 };
  AVATAR_KEYS.forEach((k) => { cfg[k] = pick(DEFAULT_POOLS[k]); });
  if (NO_BEARD_WITH.has(cfg.top)) cfg.facialHair = 'none';
  return cfg;
}

/** Fills gaps and drops invalid values so a stale or tampered config can never break rendering. */
export function normalizeAvatarConfig(config, seed) {
  const base = defaultAvatarConfig(seed);
  if (!config || typeof config !== 'object') return base;
  const out = { v: 1 };
  AVATAR_KEYS.forEach((k) => {
    out[k] = AVATAR_OPTIONS[k].includes(config[k]) ? config[k] : base[k];
  });
  return out;
}

/* ---------------------------------------------------------------- rendering */
const cache = new Map();
const CACHE_MAX = 400;

function toOptions(cfg, size) {
  const none = (v) => v === 'none';
  return {
    size,
    radius: 0,
    seed: 'sq',
    backgroundColor: [cfg.backgroundColor],
    top: [cfg.top],
    topProbability: 100,
    hairColor: [cfg.hairColor],
    hatColor: [cfg.clothesColor],
    accessories: none(cfg.accessories) ? ['round'] : [cfg.accessories],
    accessoriesProbability: none(cfg.accessories) ? 0 : 100,
    accessoriesColor: ['262e33'],
    facialHair: none(cfg.facialHair) ? ['beardLight'] : [cfg.facialHair],
    facialHairProbability: none(cfg.facialHair) ? 0 : 100,
    facialHairColor: [cfg.hairColor],
    eyes: [cfg.eyes],
    eyebrows: [cfg.eyebrows],
    mouth: [cfg.mouth],
    nose: ['default'],
    skinColor: [cfg.skinColor],
    clothing: [cfg.clothing],
    clothesColor: [cfg.clothesColor],
    clothingGraphic: ['bear']
  };
}

/** Data URI for an <img>. `who` is a saved config object, or any string seed (e.g. a user id). */
export function avatarUri(who, { size = 96, seed = '' } = {}) {
  const cfg = typeof who === 'string'
    ? defaultAvatarConfig(who)
    : normalizeAvatarConfig(who, seed || 'guest');
  const key = `${size}|${AVATAR_KEYS.map((k) => cfg[k]).join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const uri = createAvatar(style, toOptions(cfg, size)).toDataUri();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, uri);
  return uri;
}

/** Ready-to-insert circular avatar. `who`: config object or seed string. */
export function avatarHTML(who, { size = 44, seed = '', className = '', label = '' } = {}) {
  const px = Math.round(size * 2); // 2x for crisp screens
  const src = avatarUri(who, { size: px, seed });
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const alt = label ? ` alt="${esc(label)}"` : ' alt="" aria-hidden="true"';
  return `<img class="sq-avatar ${className}" src="${src}" width="${size}" height="${size}"${alt} draggable="false" />`;
}
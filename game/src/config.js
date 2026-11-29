// Ember Clash — shared constants and the two fighter definitions.
// Everything about how a fighter feels (speed, reach, damage, timing) lives
// here so the engine and the renderer never hard-code a number.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 604;          // y of the arena floor line
export const GRAVITY = 2600;         // px / s^2
export const JUMP_VELOCITY = 1180;   // px / s upward
export const ROUND_SECONDS = 99;
export const MAX_HEALTH = 100;
export const ROUNDS_TO_WIN = 2;      // best of three
export const ARENA_MIN_X = 70;
export const ARENA_MAX_X = VIEW_W - 70;

// Move timing is in seconds: startup (wind-up, harmless), active (hitbox
// live), recovery (vulnerable follow-through). range is measured in px from
// the attacker's centre to the far edge of the hitbox.
export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    tagline: 'Fast hands, faster feet. Her fireball crosses the whole arena.',
    walkSpeed: 355,
    bodyW: 54,
    bodyH: 148,
    mass: 0.82,               // lighter: takes more knockback
    colors: {
      main: '#e8542f', dark: '#8f2413', light: '#ffb03a', skin: '#ffd9b0',
      accent: '#ffe9a8', cloth: '#5c1a2e',
    },
    moves: {
      punch:   { startup: 0.06, active: 0.09, recovery: 0.14, range: 96,  damage: 5,  knockback: 170, hitstun: 0.22, label: 'Ember Jab' },
      kick:    { startup: 0.13, active: 0.11, recovery: 0.24, range: 122, damage: 9,  knockback: 300, hitstun: 0.32, label: 'Roundhouse' },
      special: { startup: 0.18, active: 0.02, recovery: 0.38, range: 0,   damage: 11, knockback: 330, hitstun: 0.36, label: 'Foxfire Bolt', kind: 'projectile', projectileSpeed: 640 },
    },
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Ox',
    tagline: 'A wall that walks. Every hit lands like a falling pillar.',
    walkSpeed: 252,
    bodyW: 76,
    bodyH: 158,
    mass: 1.35,               // heavier: shrugs off knockback
    colors: {
      main: '#5b7fa6', dark: '#2e4358', light: '#a8c4de', skin: '#e8b98d',
      accent: '#d8dee6', cloth: '#26303c',
    },
    moves: {
      punch:   { startup: 0.11, active: 0.10, recovery: 0.22, range: 104, damage: 8,  knockback: 300, hitstun: 0.30, label: 'Pillar Chop' },
      kick:    { startup: 0.16, active: 0.12, recovery: 0.30, range: 118, damage: 12, knockback: 430, hitstun: 0.40, label: 'Quake Uppercut' },
      special: { startup: 0.14, active: 0.34, recovery: 0.34, range: 0,   damage: 13, knockback: 520, hitstun: 0.44, label: 'Ox Charge', kind: 'charge', chargeSpeed: 760 },
    },
  },
};

export const CONTROLS = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'Comma', kick: 'Period', special: 'Slash' },
];

export const CONTROL_LABELS = [
  { move: 'A / D', jump: 'W', block: 'S', punch: 'F', kick: 'G', special: 'H' },
  { move: '← / →', jump: '↑', block: '↓', punch: ',', kick: '.', special: '/' },
];

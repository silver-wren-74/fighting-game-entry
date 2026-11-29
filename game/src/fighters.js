// Ember Clash — the Fighter entity: position, physics state and the attack
// state machine. A fighter is always in exactly one state:
//   idle | walk | jump | attack | hitstun | blockstun | down | win
// Attacks move through startup -> active -> recovery using the timing table
// in config.js; the engine asks `activeHitbox()` whether a blow can land.

import { FLOOR_Y, GRAVITY, JUMP_VELOCITY, ARENA_MIN_X, ARENA_MAX_X } from './config.js';

export class Fighter {
  constructor(def, x, facing, controls) {
    this.def = def;
    this.controls = controls;
    this.homeX = x;
    this.facing = facing;          // 1 = facing right, -1 = facing left
    this.roundsWon = 0;
    this.reset(x, facing);
  }

  reset(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.state = 'idle';
    this.stateT = 0;               // seconds spent in the current state
    this.move = null;              // move key being performed ('punch' ...)
    this.moveDef = null;
    this.hitDone = false;          // current attack has already connected
    this.boltSpawned = false;      // projectile special has fired its bolt
    this.blocking = false;
    this.walkPhase = 0;            // drives the walk-cycle animation
    this.flashT = 0;               // white flash right after taking a hit
    this.chargeHitDone = false;
  }

  get grounded() { return this.y >= FLOOR_Y - 0.01; }
  get busy() { return this.state === 'attack' || this.state === 'hitstun' || this.state === 'blockstun' || this.state === 'down'; }

  startMove(kind) {
    this.move = kind;
    this.moveDef = this.def.moves[kind];
    this.state = 'attack';
    this.stateT = 0;
    this.hitDone = false;
    this.chargeHitDone = false;
    this.boltSpawned = false;
  }

  // Phase of the current attack: 'startup' | 'active' | 'recovery' | null.
  attackPhase() {
    if (this.state !== 'attack' || !this.moveDef) return null;
    const m = this.moveDef;
    if (this.stateT < m.startup) return 'startup';
    if (this.stateT < m.startup + m.active) return 'active';
    return 'recovery';
  }

  attackTotal() {
    const m = this.moveDef;
    return m ? m.startup + m.active + m.recovery : 0;
  }

  // World-space hitbox while the attack is active, or null. Melee moves
  // reach `range` px in front of the body; a charge special uses the body
  // itself, stretched by the dash.
  activeHitbox() {
    if (this.state !== 'attack' || this.attackPhase() !== 'active') return null;
    const m = this.moveDef;
    const top = this.y - this.def.bodyH + 18;
    const bottom = this.y - 8;
    if (m.kind === 'charge') {
      const w = this.def.bodyW + 46;
      return { x0: this.x - w / 2, x1: this.x + w / 2, y0: top, y1: bottom };
    }
    if (m.kind === 'projectile') return null;   // the bolt itself is the hitbox
    const front = this.x + this.facing * (this.def.bodyW / 2);
    const tip = front + this.facing * m.range;
    return { x0: Math.min(front, tip), x1: Math.max(front, tip), y0: top, y1: bottom };
  }

  // Body box used for push-apart, projectile hits and charge hits.
  bodyBox() {
    return {
      x0: this.x - this.def.bodyW / 2,
      x1: this.x + this.def.bodyW / 2,
      y0: this.y - this.def.bodyH,
      y1: this.y,
    };
  }

  takeHit(moveDef, fromFacing, blocked) {
    const chip = blocked ? Math.max(1, Math.round(moveDef.damage * 0.12)) : 0;
    this.hp = Math.max(0, this.hp - (blocked ? chip : moveDef.damage));
    this.vx = fromFacing * (moveDef.knockback / this.def.mass) * (blocked ? 0.35 : 1);
    this.state = blocked ? 'blockstun' : 'hitstun';
    this.stateT = 0;
    this.move = null;
    this.moveDef = null;
    this.flashT = 0.09;
    if (this.hp <= 0) {
      this.state = 'down';
      this.vy = -420;
      this.vx = fromFacing * 260 / this.def.mass;
    }
    return this.hp <= 0;
  }

  update(dt, input, foe) {
    this.stateT += dt;
    if (this.flashT > 0) this.flashT -= dt;

    // Gravity and floor.
    if (!this.grounded || this.vy < 0) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= FLOOR_Y) { this.y = FLOOR_Y; this.vy = 0; }
    }

    const stunOver = (this.state === 'hitstun' && this.stateT > (this.lastHitstun || 0.3)) ||
                     (this.state === 'blockstun' && this.stateT > 0.18);

    if (this.state === 'down') {
      this.x += this.vx * dt;
      this.vx *= Math.pow(0.02, dt);
    } else if (this.state === 'attack') {
      const m = this.moveDef;
      if (m && m.kind === 'charge' && this.attackPhase() === 'active') {
        this.x += this.facing * m.chargeSpeed * dt;
      } else {
        this.x += this.vx * dt;
        this.vx *= Math.pow(0.0001, dt);
      }
      if (this.stateT >= this.attackTotal()) {
        this.state = 'idle';
        this.move = null;
        this.moveDef = null;
      }
    } else if (this.state === 'hitstun' || this.state === 'blockstun') {
      this.x += this.vx * dt;
      this.vx *= Math.pow(0.001, dt);
      if (stunOver) this.state = 'idle';
    } else if (input) {
      // Free to act: read this player's controls.
      const c = this.controls;
      this.blocking = input.held.has(c.block) && this.grounded;
      let dir = 0;
      if (!this.blocking) {
        if (input.held.has(c.left)) dir -= 1;
        if (input.held.has(c.right)) dir += 1;
      }
      if (dir !== 0) {
        this.x += dir * this.def.walkSpeed * dt;
        this.walkPhase += dt * 11;
        if (this.grounded) this.state = 'walk';
      } else if (this.grounded && this.state === 'walk') {
        this.state = 'idle';
      }
      if (input.pressed.has(c.jump) && this.grounded && !this.blocking) {
        this.vy = -JUMP_VELOCITY;
        this.y -= 1;
        this.state = 'jump';
      }
      if (this.grounded && !this.blocking) {
        if (input.pressed.has(c.punch)) this.startMove('punch');
        else if (input.pressed.has(c.kick)) this.startMove('kick');
        else if (input.pressed.has(c.special)) this.startMove('special');
      }
      if (this.grounded && this.state === 'jump') this.state = 'idle';
    }

    // Face the opponent whenever free and grounded.
    if (input && !this.busy && this.grounded && foe) {
      this.facing = foe.x >= this.x ? 1 : -1;
    }
    this.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, this.x));
  }
}

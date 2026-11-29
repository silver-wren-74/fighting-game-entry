// Ember Clash — the match engine: screens, rounds, the clock, hit
// resolution, projectiles and particles. Rendering lives in render.js and
// only reads this state; everything that changes the game happens here.
//
// Screens: title -> intro -> fight -> roundEnd -> (intro | matchEnd)

import { FIGHTERS, CONTROLS, ROUND_SECONDS, ROUNDS_TO_WIN, FLOOR_Y, VIEW_W } from './config.js';
import { Fighter } from './fighters.js';
import { sfx } from './audio.js';

const P1_X = 380;
const P2_X = 900;

export class Game {
  constructor(input) {
    this.input = input;
    this.fighters = [
      new Fighter(FIGHTERS.kira, P1_X, 1, CONTROLS[0]),
      new Fighter(FIGHTERS.bram, P2_X, -1, CONTROLS[1]),
    ];
    this.screen = 'title';
    this.round = 1;
    this.timer = ROUND_SECONDS;
    this.projectiles = [];
    this.particles = [];
    this.texts = [];               // floating damage numbers
    this.embers = [];
    this.hitstopT = 0;
    this.slowmoT = 0;
    this.bannerT = 0;
    this.bannerText = '';
    this.subBanner = '';
    this.roundWinner = null;
    this.matchWinner = null;
    this.frozen = false;           // screenshot staging sets this
    this.time = 0;
    for (let i = 0; i < 42; i++) {
      this.embers.push({
        x: Math.random() * VIEW_W,
        y: Math.random() * 720,
        s: 0.5 + Math.random() * 1.6,
        v: 12 + Math.random() * 30,
        drift: Math.random() * Math.PI * 2,
      });
    }
    this.buttons = {
      start:   { x: VIEW_W / 2 - 130, y: 596, w: 260, h: 56, label: 'START FIGHT' },
      rematch: { x: VIEW_W / 2 - 270, y: 560, w: 250, h: 56, label: 'REMATCH' },
      title:   { x: VIEW_W / 2 + 20,  y: 560, w: 250, h: 56, label: 'TITLE SCREEN' },
    };
  }

  startMatch() {
    this.fighters[0].roundsWon = 0;
    this.fighters[1].roundsWon = 0;
    this.round = 1;
    this.matchWinner = null;
    this.startRound();
    sfx.bell();
  }

  startRound() {
    const [a, b] = this.fighters;
    a.reset(P1_X, 1);
    b.reset(P2_X, -1);
    this.projectiles = [];
    this.particles = [];
    this.timer = ROUND_SECONDS;
    this.roundWinner = null;
    this.screen = 'intro';
    this.bannerText = 'ROUND ' + this.round;
    this.subBanner = this.round === 3 ? 'FINAL ROUND' : '';
    this.bannerT = 1.5;
  }

  endRound(winner, reason) {
    this.roundWinner = winner;
    if (winner) winner.roundsWon++;
    this.screen = 'roundEnd';
    this.bannerT = 2.6;
    this.slowmoT = 1.1;
    this.bannerText = reason === 'ko' ? 'K.O.!' : 'TIME UP';
    this.subBanner = winner ? winner.def.name + ' TAKES THE ROUND' : 'DRAW ROUND';
    if (reason === 'ko') sfx.ko(); else sfx.bell();
  }

  spawnSparks(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * power;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.28 + Math.random() * 0.25, t: 0, color,
        size: 2 + Math.random() * 3.5,
      });
    }
  }

  resolveHit(attacker, defender) {
    const move = attacker.moveDef;
    const facingToward = Math.sign(attacker.x - defender.x) === defender.facing || defender.x === attacker.x;
    const blocked = defender.blocking && defender.grounded && facingToward && defender.state !== 'down';
    defender.lastHitstun = move.hitstun;
    const hpBefore = defender.hp;
    const ko = defender.takeHit(move, attacker.facing, blocked);
    const dealt = Math.round(hpBefore - defender.hp);
    if (dealt > 0) {
      this.texts.push({
        x: defender.x + (Math.random() * 30 - 15),
        y: defender.y - defender.def.bodyH - 26,
        t: 0, life: 0.85,
        text: blocked ? `-${dealt} CHIP` : `-${dealt}`,
        color: blocked ? '#bcd8ff' : (move.damage >= 9 ? '#ffb03a' : '#ffffff'),
        big: move.damage >= 9 && !blocked,
      });
    }
    attacker.hitDone = true;
    const midY = defender.y - defender.def.bodyH * 0.55;
    if (blocked) {
      sfx.block();
      this.spawnSparks(defender.x + defender.facing * -defender.def.bodyW / 2, midY, '#cfe6ff', 7, 260);
      this.hitstopT = Math.max(this.hitstopT, 0.03);
    } else {
      if (move.damage >= 9) { sfx.heavy(); this.hitstopT = Math.max(this.hitstopT, 0.085); }
      else { sfx.hit(); this.hitstopT = Math.max(this.hitstopT, 0.05); }
      this.spawnSparks(defender.x, midY, attacker.def.colors.light, move.damage >= 9 ? 18 : 11, 380);
    }
    if (ko) this.endRound(attacker, 'ko');
  }

  tryMeleeHits() {
    const [a, b] = this.fighters;
    for (const [atk, def] of [[a, b], [b, a]]) {
      if (atk.state !== 'attack' || atk.hitDone || def.state === 'down') continue;
      const hb = atk.activeHitbox();
      if (!hb) continue;
      const bb = def.bodyBox();
      if (hb.x1 >= bb.x0 && hb.x0 <= bb.x1 && hb.y1 >= bb.y0 && hb.y0 <= bb.y1) {
        this.resolveHit(atk, def);
      }
    }
  }

  updateProjectiles(dt) {
    const [a, b] = this.fighters;
    // Spawn Kira's bolt the moment her special turns active.
    for (const f of [a, b]) {
      if (f.state === 'attack' && f.moveDef && f.moveDef.kind === 'projectile' &&
          f.attackPhase() === 'active' && !f.boltSpawned) {
        f.boltSpawned = true;
        this.projectiles.push({
          x: f.x + f.facing * (f.def.bodyW / 2 + 16),
          y: f.y - f.def.bodyH * 0.62,
          vx: f.facing * f.moveDef.projectileSpeed,
          owner: f, moveDef: f.moveDef, t: 0,
        });
        sfx.fire();
      }
    }
    for (const p of this.projectiles) {
      p.t += dt;
      p.x += p.vx * dt;
      const foe = p.owner === a ? b : a;
      const bb = foe.bodyBox();
      if (foe.state !== 'down' && p.x >= bb.x0 - 8 && p.x <= bb.x1 + 8 && p.y >= bb.y0 && p.y <= bb.y1) {
        const saved = p.owner.moveDef;
        p.owner.moveDef = p.moveDef;
        this.resolveHit(p.owner, foe);
        p.owner.moveDef = saved;
        p.dead = true;
      }
      if (p.x < -40 || p.x > VIEW_W + 40 || p.t > 2.2) p.dead = true;
    }
    // Opposing bolts cancel each other in a burst of sparks.
    const live = this.projectiles.filter((p) => !p.dead);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        if (Math.abs(live[i].x - live[j].x) < 26 && Math.abs(live[i].y - live[j].y) < 26) {
          this.spawnSparks(live[i].x, live[i].y, '#ffd27a', 14, 320);
          live[i].dead = true;
          live[j].dead = true;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  pushApart() {
    const [a, b] = this.fighters;
    if (a.state === 'down' || b.state === 'down') return;
    const overlap = (a.def.bodyW / 2 + b.def.bodyW / 2) - Math.abs(a.x - b.x);
    if (overlap > 0 && Math.abs(a.y - b.y) < 40) {
      const dir = a.x <= b.x ? 1 : -1;
      a.x -= dir * overlap / 2;
      b.x += dir * overlap / 2;
    }
  }

  clickIn(btn) {
    const m = this.input.mouse;
    return m.clicked && m.cx >= btn.x && m.cx <= btn.x + btn.w && m.cy >= btn.y && m.cy <= btn.y + btn.h;
  }

  update(dt) {
    this.time += dt;
    for (const e of this.embers) {
      e.y -= e.v * dt;
      e.x += Math.sin(this.time * 0.7 + e.drift) * 9 * dt;
      if (e.y < -6) { e.y = 726; e.x = Math.random() * VIEW_W; }
    }
    for (const p of this.particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);
    for (const t of this.texts) { t.t += dt; t.y -= 44 * dt; }
    this.texts = this.texts.filter((t) => t.t < t.life);
    if (this.frozen) return;

    const inp = this.input;

    if (this.screen === 'title') {
      if (this.clickIn(this.buttons.start) || inp.pressed.has('Enter') || inp.pressed.has('Space')) {
        sfx.click();
        this.startMatch();
      }
      return;
    }

    if (this.screen === 'matchEnd') {
      if (this.clickIn(this.buttons.rematch) || inp.pressed.has('Enter')) { sfx.click(); this.startMatch(); }
      if (this.clickIn(this.buttons.title) || inp.pressed.has('Escape')) { sfx.click(); this.screen = 'title'; }
      return;
    }

    if (this.screen === 'intro') {
      this.bannerT -= dt;
      if (this.bannerT <= 0.55 && this.bannerText !== 'FIGHT!') {
        this.bannerText = 'FIGHT!';
        this.subBanner = '';
        sfx.bell();
      }
      if (this.bannerT <= 0) this.screen = 'fight';
      return;
    }

    if (this.screen === 'roundEnd') {
      const scale = this.slowmoT > 0 ? 0.25 : 1;
      this.slowmoT -= dt;
      this.bannerT -= dt;
      for (const f of this.fighters) f.update(dt * scale, null, null);
      this.updateProjectiles(dt * scale);
      if (this.bannerT <= 0) {
        const [a, b] = this.fighters;
        if (a.roundsWon >= ROUNDS_TO_WIN || b.roundsWon >= ROUNDS_TO_WIN) {
          this.matchWinner = a.roundsWon > b.roundsWon ? a : b;
          this.matchWinner.state = 'win';
          this.screen = 'matchEnd';
        } else {
          this.round++;
          this.startRound();
        }
      }
      return;
    }

    // screen === 'fight'
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      return;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0;
      const [a, b] = this.fighters;
      const winner = a.hp === b.hp ? null : (a.hp > b.hp ? a : b);
      this.endRound(winner, 'time');
      return;
    }
    const [a, b] = this.fighters;
    a.update(dt, inp, b);
    b.update(dt, inp, a);
    this.pushApart();
    this.tryMeleeHits();
    this.updateProjectiles(dt);
  }
}

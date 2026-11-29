// Ember Clash — all drawing. The renderer only reads game state; it never
// changes it. Fighters are procedural canvas figures (no image assets):
// each pose is computed from the fighter's state and attack phase, so a
// punch, a block and a KO all read clearly in a still screenshot.

import { VIEW_W, VIEW_H, FLOOR_Y, ROUND_SECONDS } from './config.js';
import { CONTROL_LABELS } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawArena(ctx, game) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#160d24');
  sky.addColorStop(0.55, '#2a1638');
  sky.addColorStop(0.78, '#3d1c2e');
  sky.addColorStop(1, '#1a0f16');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Moon and its halo.
  const moon = ctx.createRadialGradient(1085, 108, 8, 1085, 108, 120);
  moon.addColorStop(0, 'rgba(255,236,190,0.85)');
  moon.addColorStop(0.25, 'rgba(255,214,150,0.28)');
  moon.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(940, 0, 300, 260);
  ctx.fillStyle = '#ffeec4';
  ctx.beginPath();
  ctx.arc(1085, 108, 34, 0, Math.PI * 2);
  ctx.fill();

  // Distant ruined pillars and an arch, silhouetted.
  ctx.fillStyle = '#241231';
  for (const [x, h] of [[60, 300], [170, 380], [1010, 350], [1140, 270]]) {
    ctx.fillRect(x, FLOOR_Y - h, 54, h);
    ctx.fillRect(x - 8, FLOOR_Y - h, 70, 16);
  }
  ctx.strokeStyle = '#241231';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, FLOOR_Y - 120, 330, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // Braziers with living flames at both ends of the arena.
  for (const bx of [110, VIEW_W - 110]) {
    ctx.fillStyle = '#120a1c';
    ctx.fillRect(bx - 8, FLOOR_Y - 128, 16, 128);
    rr(ctx, bx - 30, FLOOR_Y - 148, 60, 22, 6);
    ctx.fillStyle = '#3a2b18';
    ctx.fill();
    const flick = Math.sin(game.time * 11 + bx) * 4;
    const flame = ctx.createRadialGradient(bx, FLOOR_Y - 158, 2, bx, FLOOR_Y - 158, 34 + flick);
    flame.addColorStop(0, 'rgba(255,240,180,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,50,0.75)');
    flame.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(bx, FLOOR_Y - 160, 20 + flick * 0.4, 32 + flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stone floor with a warm centre strip and perspective seams.
  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_H);
  floor.addColorStop(0, '#4a2c33');
  floor.addColorStop(0.12, '#38222c');
  floor.addColorStop(1, '#17101d');
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
  ctx.fillStyle = 'rgba(255,170,80,0.10)';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 5);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const x = (VIEW_W / 10) * i;
    ctx.beginPath();
    ctx.moveTo(VIEW_W / 2 + (x - VIEW_W / 2) * 0.55, FLOOR_Y + 4);
    ctx.lineTo(x, VIEW_H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 52);
  ctx.lineTo(VIEW_W, FLOOR_Y + 52);
  ctx.stroke();

  // Drifting embers.
  for (const e of game.embers) {
    ctx.fillStyle = 'rgba(255,160,70,0.55)';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function limb(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// Pose numbers for one fighter, derived from its state machine.
function poseOf(f) {
  const p = {
    armF: { x: 26, y: 16 },   // front hand offset from shoulder
    armB: { x: -8, y: 22 },
    legF: { x: 16, y: 0 },
    legB: { x: -16, y: 0 },
    lean: 0,
    crouch: 0,
    tailSway: Math.sin(f.walkPhase * 0.6 + f.x * 0.01) * 4,
  };
  const phase = f.attackPhase();
  if (f.state === 'walk') {
    const s = Math.sin(f.walkPhase);
    p.legF.x = 16 + s * 15;
    p.legB.x = -16 - s * 15;
    p.armF.y = 16 + s * 3;
    p.armB.y = 22 - s * 3;
  }
  if (f.state === 'jump') { p.legF = { x: 20, y: -16 }; p.legB = { x: -12, y: -22 }; }
  if (f.blocking || f.state === 'blockstun') {
    p.armF = { x: 20, y: 6 };
    p.armB = { x: 18, y: 26 };
    p.crouch = 5;
    p.lean = -0.05;
  }
  if (f.state === 'hitstun') { p.lean = -0.16; p.armF = { x: 4, y: 30 }; p.armB = { x: -20, y: 30 }; }
  if (f.state === 'attack' && f.move) {
    const m = f.moveDef;
    const reach = m.range || 90;
    if (f.move === 'punch') {
      if (phase === 'startup') p.armF = { x: 8, y: 14 };
      else if (phase === 'active') p.armF = { x: reach * 0.72, y: 8 };
      else p.armF = { x: reach * 0.34, y: 12 };
      p.lean = phase === 'active' ? 0.14 : 0.05;
    } else if (f.move === 'kick') {
      if (phase === 'startup') { p.legF = { x: 6, y: -6 }; p.crouch = 4; }
      else if (phase === 'active') { p.legF = { x: reach * 0.74, y: -52 }; p.lean = 0.10; }
      else { p.legF = { x: reach * 0.3, y: -20 }; }
      p.armB = { x: -22, y: 10 };
    } else if (f.move === 'special' && m.kind === 'projectile') {
      if (phase === 'active' || phase === 'startup') {
        p.armF = { x: 44, y: 12 };
        p.armB = { x: 40, y: 26 };
        p.lean = 0.12;
      }
    } else if (f.move === 'special' && m.kind === 'charge') {
      p.lean = phase === 'active' ? 0.38 : 0.18;
      p.armF = { x: 34, y: 20 };
      p.armB = { x: 10, y: 30 };
      p.legF = { x: 24, y: -4 };
      p.legB = { x: -26, y: -2 };
    }
  }
  if (f.state === 'win') {
    const bounce = Math.abs(Math.sin(f.stateT * 5)) * 10;
    p.armF = { x: 20, y: -44 - bounce * 0.3 };
    p.armB = { x: -20, y: -44 - bounce * 0.3 };
    p.crouch = -bounce;
  }
  return p;
}

export function drawFighter(ctx, f) {
  const d = f.def;
  const c = d.colors;
  const p = poseOf(f);
  const H = d.bodyH;
  const hipY = -H * 0.52 + p.crouch;
  const shoulderY = -H + 30 + p.crouch;

  ctx.save();
  // Shadow stays on the floor even when the fighter jumps.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 14, d.bodyW * 0.85, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(f.x, f.y);
  if (f.state === 'down') {
    ctx.translate(0, -14);
    ctx.rotate(-Math.PI / 2 * 0.92);
    ctx.translate(0, 10);
  }
  ctx.scale(f.facing, 1);
  ctx.rotate(p.lean);

  // Kira's fox tail, behind everything.
  if (d.id === 'kira') {
    ctx.strokeStyle = c.main;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, hipY + 6);
    ctx.quadraticCurveTo(-44, hipY + 16 + p.tailSway, -52, hipY - 14 + p.tailSway);
    ctx.stroke();
    ctx.strokeStyle = c.light;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-47, hipY - 6 + p.tailSway);
    ctx.quadraticCurveTo(-52, hipY - 14 + p.tailSway, -50, hipY - 20 + p.tailSway);
    ctx.stroke();
  }

  // Legs (pants + boots).
  limb(ctx, -6, hipY, p.legB.x, p.legB.y - 4, 15, c.cloth);
  limb(ctx, 6, hipY, p.legF.x, p.legF.y - 4, 15, c.cloth);
  ctx.fillStyle = c.dark;
  rr(ctx, p.legB.x - 11, p.legB.y - 9, 24, 9, 4); ctx.fill();
  rr(ctx, p.legF.x - 11, p.legF.y - 9, 24, 9, 4); ctx.fill();

  // Back arm.
  limb(ctx, -6, shoulderY, p.armB.x - 12, shoulderY + p.armB.y + 16, 12, c.dark);
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(p.armB.x - 14, shoulderY + p.armB.y + 18, 7, 0, Math.PI * 2); ctx.fill();

  // Torso.
  const tw = d.bodyW;
  const grad = ctx.createLinearGradient(0, shoulderY - 8, 0, hipY + 8);
  grad.addColorStop(0, c.main);
  grad.addColorStop(1, c.dark);
  ctx.fillStyle = grad;
  rr(ctx, -tw / 2, shoulderY - 10, tw, hipY - shoulderY + 16, 14);
  ctx.fill();
  // Belt and chest trim.
  ctx.fillStyle = c.accent;
  ctx.fillRect(-tw / 2, hipY - 4, tw, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(-tw / 2 + 6, shoulderY - 4, 8, hipY - shoulderY - 8);

  // Bram's shoulder pads.
  if (d.id === 'bram') {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(-tw / 2 + 4, shoulderY - 2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tw / 2 - 4, shoulderY - 2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.light;
    ctx.beginPath(); ctx.arc(tw / 2 - 4, shoulderY - 6, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Front arm + fist.
  limb(ctx, 8, shoulderY, p.armF.x, shoulderY + p.armF.y + 14, 13, c.main);
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(p.armF.x + 4, shoulderY + p.armF.y + 15, 8, 0, Math.PI * 2); ctx.fill();

  // Head.
  const headY = shoulderY - 26;
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(2, headY, 21, 0, Math.PI * 2); ctx.fill();
  if (d.id === 'kira') {
    // Fox ears + swept hair fringe.
    ctx.fillStyle = c.main;
    for (const ex of [-13, 12]) {
      ctx.beginPath();
      ctx.moveTo(ex - 7, headY - 14);
      ctx.lineTo(ex + 2, headY - 38);
      ctx.lineTo(ex + 9, headY - 12);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(2, headY - 8, 21, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(2, headY - 20);
    ctx.closePath(); ctx.fill();
  } else {
    // Ox-horn helmet band.
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 22, headY - 12, 13, s > 0 ? -0.4 : Math.PI - 1.1, s > 0 ? 1.2 : Math.PI + 0.4, s < 0);
      ctx.stroke();
    }
    ctx.fillStyle = c.dark;
    rr(ctx, -21, headY - 20, 46, 12, 6); ctx.fill();
  }
  // Eye (cross when down).
  if (f.state === 'down') {
    ctx.strokeStyle = '#40260f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(8, headY - 5); ctx.lineTo(16, headY + 3);
    ctx.moveTo(16, headY - 5); ctx.lineTo(8, headY + 3);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(11, headY - 1, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#26130a';
    ctx.beginPath(); ctx.arc(13.4, headY - 1, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(60,25,5,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(5, headY - 10); ctx.lineTo(17, headY - 9); ctx.stroke();
  }

  // Hit flash: a white echo of the torso and head, fading fast.
  if (f.flashT > 0) {
    ctx.globalAlpha = Math.min(1, f.flashT / 0.09) * 0.8;
    ctx.fillStyle = '#ffffff';
    rr(ctx, -tw / 2, shoulderY - 10, tw, hipY - shoulderY + 16, 14);
    ctx.fill();
    ctx.beginPath(); ctx.arc(2, headY, 21, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Block shield arc (drawn un-flipped, in front of the body).
  if (f.blocking || f.state === 'blockstun') {
    ctx.save();
    ctx.strokeStyle = 'rgba(160,210,255,0.85)';
    ctx.lineWidth = 5;
    ctx.shadowColor = 'rgba(120,190,255,0.9)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * (d.bodyW / 2 + 14), f.y - d.bodyH / 2, 62, -1.15, 1.15, f.facing < 0);
    ctx.stroke();
    ctx.restore();
  }
}

function drawProjectiles(ctx, game) {
  for (const p of game.projectiles) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
    grad.addColorStop(0, 'rgba(255,246,200,1)');
    grad.addColorStop(0.35, 'rgba(255,170,60,0.9)');
    grad.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    // Trail.
    ctx.strokeStyle = 'rgba(255,140,50,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x - Math.sign(p.vx) * 34, p.y + 3);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating damage numbers rise and fade above the fighter who was hit.
  for (const t of game.texts) {
    const a = 1 - t.t / t.life;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = `bold ${t.big ? 34 : 25}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(16,4,8,0.85)';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
}

function healthBar(ctx, game, f, alignRight) {
  const w = 470;
  const y = 30;
  const x = alignRight ? VIEW_W - 36 - w : 36;
  const pct = Math.max(0, f.hp / 100);
  // Ghost bar (recent damage) lags behind the real value.
  f.ghostHp = f.ghostHp === undefined ? f.hp : Math.max(f.hp, f.ghostHp - 14 * 0.016);
  const ghost = Math.max(0, f.ghostHp / 100);
  // The left player's bar drains toward the centre; the right player's too.
  const fillX = (frac) => (alignRight ? x + w * (1 - frac) : x);
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,14,0.72)';
  rr(ctx, x - 6, y - 6, w + 12, 40, 9); ctx.fill();
  ctx.fillStyle = '#3d1420';
  rr(ctx, x, y, w, 28, 6); ctx.fill();
  ctx.fillStyle = '#e8e3d8';
  if (ghost > 0) { rr(ctx, fillX(ghost), y, w * ghost, 28, 6); ctx.fill(); }
  const grad = ctx.createLinearGradient(x, y, x, y + 28);
  grad.addColorStop(0, f.hp > 30 ? '#ffd23e' : '#ff9a3e');
  grad.addColorStop(0.55, f.hp > 30 ? '#f5a623' : '#f06423');
  grad.addColorStop(1, f.hp > 30 ? '#c93b1d' : '#b81d1d');
  ctx.fillStyle = grad;
  if (pct > 0) { rr(ctx, fillX(pct), y, w * pct, 28, 6); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  const nameX = alignRight ? x + w : x;
  ctx.fillText(f.def.name, nameX, y + 56);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = 'rgba(255,235,200,0.75)';
  ctx.fillText(f.def.title, nameX, y + 76);
  // Round pips, growing from the outer edge inward.
  for (let i = 0; i < 2; i++) {
    const px = alignRight ? x + w - 12 - i * 24 : x + 12 + i * 24;
    ctx.beginPath();
    ctx.arc(px, y + 96, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < f.roundsWon ? '#ffb03a' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,120,0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHUD(ctx, game) {
  const [a, b] = game.fighters;
  healthBar(ctx, game, a, false);
  healthBar(ctx, game, b, true);
  // Timer medallion.
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,14,0.8)';
  ctx.beginPath(); ctx.arc(VIEW_W / 2, 52, 36, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = game.timer <= 10 && game.screen === 'fight' ? '#ff5340' : '#ffb03a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = game.timer <= 10 && game.screen === 'fight' ? '#ff7a5e' : '#ffe9a8';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), VIEW_W / 2, 65);
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,235,200,0.8)';
  ctx.fillText('ROUND ' + game.round, VIEW_W / 2, 108);
  ctx.restore();
}

function banner(ctx, game) {
  if (!game.bannerText) return;
  if (game.screen !== 'intro' && game.screen !== 'roundEnd') return;
  ctx.save();
  ctx.textAlign = 'center';
  const pop = game.bannerText === 'FIGHT!' || game.bannerText === 'K.O.!' ? 1.12 : 1;
  ctx.translate(VIEW_W / 2, 268);
  ctx.scale(pop, pop);
  ctx.font = 'bold 92px Georgia, serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20,4,8,0.85)';
  ctx.strokeText(game.bannerText, 0, 0);
  const grad = ctx.createLinearGradient(0, -70, 0, 10);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.55, '#ffb03a');
  grad.addColorStop(1, '#e8542f');
  ctx.fillStyle = grad;
  ctx.fillText(game.bannerText, 0, 0);
  if (game.subBanner) {
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillStyle = '#ffe9d0';
    ctx.lineWidth = 6;
    ctx.strokeText(game.subBanner, 0, 44);
    ctx.fillText(game.subBanner, 0, 44);
  }
  ctx.restore();
}

function drawButton(ctx, game, btn) {
  const m = game.input.mouse;
  const hover = m.x >= btn.x && m.x <= btn.x + btn.w && m.y >= btn.y && m.y <= btn.y + btn.h;
  ctx.save();
  const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  grad.addColorStop(0, hover ? '#ff8a3e' : '#d8542a');
  grad.addColorStop(1, hover ? '#c93b1d' : '#932410');
  ctx.fillStyle = grad;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 2;
  rr(ctx, btn.x + 2, btn.y + 2, btn.w - 4, btn.h - 4, 10); ctx.stroke();
  ctx.fillStyle = '#fff6e6';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 8);
  ctx.restore();
  return hover;
}

function fighterCard(ctx, game, f, cx) {
  const w = 400;
  const x = cx - w / 2;
  const y = 218;
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,18,0.66)';
  rr(ctx, x, y, w, 300, 16); ctx.fill();
  ctx.strokeStyle = f.def.colors.main;
  ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, 300, 16); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(f.def.name, cx, y + 44);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = f.def.colors.light;
  ctx.fillText(f.def.title, cx, y + 70);
  ctx.restore();
  // Portrait: the fighter itself, scaled to fit the card's portrait zone.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 80, w - 8, 138);
  ctx.clip();
  ctx.translate(cx, y + 214);
  ctx.scale(0.72, 0.72);
  ctx.translate(-cx, -(y + 214));
  const savedY = f.y;
  const savedX = f.x;
  const savedFacing = f.facing;
  f.x = cx;
  f.y = y + 214;
  f.facing = f === game.fighters[0] ? 1 : -1;
  drawFighter(ctx, f);
  f.x = savedX; f.y = savedY; f.facing = savedFacing;
  ctx.restore();
  // Stat bars.
  const stats = f.def.id === 'kira'
    ? [['SPEED', 0.92], ['POWER', 0.52], ['RANGE', 0.95]]
    : [['SPEED', 0.45], ['POWER', 0.97], ['RANGE', 0.55]];
  ctx.save();
  ctx.font = 'bold 13px Georgia, serif';
  stats.forEach(([label, v], i) => {
    const sy = y + 226 + i * 24;
    ctx.fillStyle = 'rgba(255,240,210,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 22, sy + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, x + 96, sy - 7, w - 122, 11, 5); ctx.fill();
    ctx.fillStyle = f.def.colors.main;
    rr(ctx, x + 96, sy - 7, (w - 122) * v, 11, 5); ctx.fill();
  });
  ctx.restore();
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,3,14,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.textAlign = 'center';
  const grad = ctx.createLinearGradient(0, 52, 0, 140);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.5, '#ffb03a');
  grad.addColorStop(1, '#e83e1d');
  ctx.font = 'bold 96px Georgia, serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(24,4,8,0.9)';
  ctx.strokeText('EMBER CLASH', VIEW_W / 2, 138);
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', VIEW_W / 2, 138);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#ffdcae';
  ctx.fillText('Two fighters. One screen. Best of three rounds — settle it with a friend.', VIEW_W / 2, 176);
  ctx.restore();

  fighterCard(ctx, game, game.fighters[0], 330);
  fighterCard(ctx, game, game.fighters[1], 950);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = '#ffe9c9';
  ctx.fillText('PLAYER 1 — A/D move · W jump · S block · F punch · G kick · H special', VIEW_W / 2, 552);
  ctx.fillText('PLAYER 2 — ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special', VIEW_W / 2, 578);
  ctx.restore();

  drawButton(ctx, game, game.buttons.start);
}

function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(8,3,14,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = game.matchWinner;
  if (!w) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillStyle = '#ffdcae';
  ctx.fillText('— MATCH RESULT —', VIEW_W / 2, 120);
  const grad = ctx.createLinearGradient(0, 140, 0, 220);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.6, '#ffb03a');
  grad.addColorStop(1, '#e8542f');
  ctx.font = 'bold 74px Georgia, serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(24,4,8,0.9)';
  const line = w.def.name + ' WINS!';
  ctx.strokeText(line, VIEW_W / 2, 208);
  ctx.fillStyle = grad;
  ctx.fillText(line, VIEW_W / 2, 208);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#ffe9d0';
  const [a, b] = game.fighters;
  ctx.fillText(`Rounds ${a.roundsWon} — ${b.roundsWon} · ${w.def.title} takes the ember crown`, VIEW_W / 2, 248);
  ctx.restore();

  // The winner itself is already on stage in its win pose (drawn with the
  // other fighter before this overlay); only the buttons are added here.
  drawButton(ctx, game, game.buttons.rematch);
  drawButton(ctx, game, game.buttons.title);
}

export function render(ctx, game) {
  drawArena(ctx, game);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  // Fighters sorted so the one in back draws first.
  const sorted = [...game.fighters].sort((p, q) => p.y - q.y);
  for (const f of sorted) drawFighter(ctx, f);
  drawProjectiles(ctx, game);
  drawParticles(ctx, game);
  drawHUD(ctx, game);
  banner(ctx, game);
  if (game.screen === 'matchEnd') drawMatchEnd(ctx, game);
}

// Ember Clash — deterministic screenshot staging. The kit photographs the
// game through URLs like ?shot=play&seed=1 (see shots.json); each name
// arranges a fixed, representative scene and freezes the simulation so the
// picture is identical on every run. Normal play never passes ?shot.

import { FLOOR_Y } from './config.js';

export function stageShot(game, name) {
  const [kira, bram] = game.fighters;
  game.frozen = true;

  if (name === 'start') {
    game.screen = 'title';
    return;
  }

  if (name === 'play') {
    game.screen = 'fight';
    game.round = 1;
    game.timer = 61;
    kira.hp = 72;
    bram.hp = 45;
    kira.x = 505;
    kira.y = FLOOR_Y;
    kira.facing = 1;
    kira.startMove('punch');
    kira.stateT = kira.moveDef.startup + 0.03;   // fist fully extended
    bram.x = 640;
    bram.y = FLOOR_Y;
    bram.facing = -1;
    bram.state = 'hitstun';
    bram.stateT = 0.05;
    bram.flashT = 0.06;
    game.spawnSparks(bram.x - 20, bram.y - 90, '#ffb03a', 10, 340);
    game.texts.push({ x: bram.x + 6, y: bram.y - bram.def.bodyH - 30, t: 0.25, life: 99, text: '-5', color: '#ffffff', big: false });
    return;
  }

  if (name === 'ko') {
    game.screen = 'roundEnd';
    game.round = 2;
    game.timer = 47;
    kira.hp = 38;
    kira.roundsWon = 1;
    kira.x = 470;
    kira.y = FLOOR_Y;
    kira.facing = 1;
    kira.state = 'idle';
    bram.hp = 0;
    bram.x = 760;
    bram.y = FLOOR_Y;
    bram.facing = -1;
    bram.state = 'down';
    game.bannerText = 'K.O.!';
    game.subBanner = 'KIRA TAKES THE ROUND';
    game.bannerT = 99;
    return;
  }

  if (name === 'end') {
    game.screen = 'matchEnd';
    game.round = 3;
    game.timer = 23;
    kira.roundsWon = 2;
    bram.roundsWon = 1;
    kira.hp = 38;
    bram.hp = 0;
    kira.state = 'win';
    kira.stateT = 0.7;
    kira.x = 620;
    kira.y = FLOOR_Y;
    kira.facing = 1;
    bram.state = 'down';
    bram.x = 985;
    bram.y = FLOOR_Y;
    bram.facing = -1;
    game.matchWinner = kira;
    return;
  }

  game.screen = 'title';
}

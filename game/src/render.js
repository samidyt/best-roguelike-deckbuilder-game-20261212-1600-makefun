// The renderer: every screen of Emberdeep Delve on one 1280x720 canvas.
// It also builds the hit-test layout (`hot`) the input module reads: each drawn
// button, card and enemy registers a rectangle with a kind and a reference.

import { FIELD, FONT, FONT_DISPLAY, PALETTE as P } from './config.js';
import { statsOf, textOf, typeColor } from './cards.js';
import { RELICS } from './relics.js';
import { intentText } from './enemies.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_EVENT = 'event';
export const SCREEN_TREASURE = 'treasure';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_DEFEAT = 'defeat';

const CARD_W = 150;
const CARD_H = 200;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawButton(ctx, hot, x, y, w, h, label, sub, enabled = true, accent = false) {
  ctx.save();
  ctx.fillStyle = enabled ? (accent ? '#7a3c10' : P.panelLight) : '#1c1712';
  ctx.strokeStyle = enabled ? (accent ? P.ember : P.panelEdge) : '#3a3128';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = enabled ? P.text : P.dim;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 - (sub ? 9 : 0));
  if (sub) {
    ctx.fillStyle = P.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(sub, x + w / 2, y + h / 2 + 13);
  }
  ctx.restore();
  return { x, y, w, h };
}

function hpBar(ctx, x, y, w, h, hp, maxHp, color = P.hpGreen) {
  ctx.save();
  ctx.fillStyle = '#1a1210';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w * frac, h, h / 2);
    ctx.fill();
  }
  ctx.fillStyle = P.text;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${hp} / ${maxHp}`, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
}

function drawCardFace(ctx, x, y, w, h, card, opts = {}) {
  const s = statsOf(card);
  const hovered = opts.hovered;
  const selected = opts.selected;
  const dimmed = opts.dimmed;
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.45;
  ctx.translate(x + w / 2, y + h / 2);
  if (hovered) ctx.scale(1.06, 1.06);
  if (selected) ctx.translate(0, -6);
  ctx.translate(-w / 2, -h / 2);
  // Face
  ctx.fillStyle = P.cardFace;
  ctx.strokeStyle = selected ? P.gold : P.cardEdge;
  ctx.lineWidth = selected ? 3 : 2;
  roundRect(ctx, 0, 0, w, h, 10);
  ctx.fill();
  ctx.stroke();
  // Type band
  ctx.fillStyle = typeColor(s.type);
  roundRect(ctx, 0, 0, w, 26, 10);
  ctx.fill();
  ctx.fillRect(0, 13, w, 13);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.type.toUpperCase(), 10, 14);
  // Cost orb
  ctx.fillStyle = P.cardCost;
  ctx.beginPath();
  ctx.arc(w - 18, 13, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(s.cost), w - 18, 14);
  // Name
  ctx.fillStyle = '#2a1c0e';
  ctx.font = `bold 15px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText(s.name, w / 2, 44);
  // Divider
  ctx.strokeStyle = '#b09a7a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, 56);
  ctx.lineTo(w - 12, 56);
  ctx.stroke();
  // Rules text
  ctx.fillStyle = '#3a2a16';
  ctx.font = `13px ${FONT}`;
  const lines = wrapText(ctx, textOf(card), w - 20);
  lines.forEach((line, i) => ctx.fillText(line, w / 2, 76 + i * 17));
  // Upgrade star
  if (card.upgraded) {
    ctx.fillStyle = P.gold;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('★', w - 8, h - 10);
  }
  ctx.restore();
}

function drawIntentIcon(ctx, x, y, intent) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let glyph = '?';
  let color = P.text;
  if (intent.kind === 'attack') { glyph = '⚔️'; color = P.intentAttack; }
  else if (intent.kind === 'big') { glyph = '💥'; color = P.intentAttack; }
  else if (intent.kind === 'block') { glyph = '🛡️'; color = P.intentBlock; }
  else if (intent.kind === 'buff') { glyph = '⬆️'; color = P.intentBuff; }
  else if (intent.kind === 'debuff') { glyph = '☠️'; color = P.intentDebuff; }
  ctx.font = '22px sans-serif';
  ctx.fillText(glyph, x, y);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = color;
  const num = intent.kind === 'attack' || intent.kind === 'big' ? String(intent.dmg)
    : intent.kind === 'block' ? String(intent.block)
    : intent.kind === 'buff' ? `+${intent.str}` : '';
  if (num) ctx.fillText(num, x, y + 22);
  ctx.restore();
}

function drawStatusPips(ctx, x, y, enemy) {
  const pips = [];
  if (enemy.strength) pips.push({ t: `STR ${enemy.strength}`, c: '#ffb347' });
  if (enemy.weak) pips.push({ t: `WEAK ${enemy.weak}`, c: P.intentDebuff });
  if (enemy.vuln) pips.push({ t: `VULN ${enemy.vuln}`, c: '#ff9ecf' });
  if (enemy.burn) pips.push({ t: `BURN ${enemy.burn}`, c: P.ember });
  if (enemy.block) pips.push({ t: `BLOCK ${enemy.block}`, c: P.blockBlue });
  ctx.save();
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let cx = x;
  for (const p of pips) {
    const w = ctx.measureText(p.t).width + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, cx, y - 9, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = p.c;
    ctx.fillText(p.t, cx + 5, y);
    cx += w + 4;
  }
  ctx.restore();
}

function drawEnemy(ctx, enemy, x, y, hovered) {
  const r = enemy.boss ? 62 : enemy.elite ? 54 : 46;
  const shakeX = enemy.shake > 0 ? (Math.random() - 0.5) * 6 : 0;
  ctx.save();
  ctx.translate(x + shakeX, y);
  // Aura
  ctx.fillStyle = enemy.color;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Body
  ctx.fillStyle = '#241a12';
  ctx.strokeStyle = enemy.flash > 0 ? '#fff' : enemy.color;
  ctx.lineWidth = enemy.flash > 0 ? 4 : 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = `${r}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(enemy.glyph, 0, 2);
  if (hovered) {
    ctx.strokeStyle = P.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Intent above
  if (enemy.hp > 0 && enemy.intent) drawIntentIcon(ctx, x, y - r - 34, enemy.intent);
  // Name + HP below
  ctx.save();
  ctx.fillStyle = P.text;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(enemy.name + (enemy.elite ? ' ★' : ''), x, y + r + 16);
  hpBar(ctx, x - 55, y + r + 26, 110, 16, enemy.hp, enemy.maxHp, P.enemyHp);
  drawStatusPips(ctx, x - 55, y + r + 56, enemy);
  ctx.restore();
}

const NODE_GLYPH = { combat: '⚔️', elite: '💀', rest: '🔥', event: '?', treasure: '💰', boss: '👑' };

function drawNode(ctx, node, x, y, state) {
  const isCurrent = node.current;
  const isAvailable = node.available;
  const isCleared = node.cleared;
  const r = node.type === 'boss' ? 34 : 24;
  ctx.save();
  if (isAvailable) {
    ctx.fillStyle = P.mapNodeNext;
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(state.time * 3);
    ctx.beginPath();
    ctx.arc(x, y, r + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = isCleared ? '#3d5a2e' : node.type === 'boss' ? P.bossNode : isAvailable ? '#5a4423' : '#2e241a';
  ctx.strokeStyle = isAvailable ? P.mapNodeNext : isCleared ? P.mapNodeDone : P.panelEdge;
  ctx.lineWidth = isAvailable ? 3 : 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isCleared ? '#cfe8b0' : P.text;
  ctx.font = `${node.type === 'boss' ? 26 : 20}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isCleared ? '✓' : NODE_GLYPH[node.type], x, y + 1);
  if (isCurrent) {
    ctx.strokeStyle = P.gold;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function frame(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    // Backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, P.backdropTop);
    grad.addColorStop(1, P.backdrop);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Ember motes
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 24; i++) {
      const mx = ((i * 137.5) % FIELD.width);
      const my = (FIELD.height - ((state.time * (12 + (i % 5) * 6) + i * 89) % (FIELD.height + 40))) ;
      ctx.fillStyle = i % 3 === 0 ? P.ember : '#7a5a34';
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(state.time + i);
      ctx.beginPath();
      ctx.arc(mx, my, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function topBar(state, hot) {
    const run = state.run;
    ctx.save();
    ctx.fillStyle = 'rgba(10,7,5,0.85)';
    ctx.fillRect(0, 0, FIELD.width, 52);
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.lineTo(FIELD.width, 52);
    ctx.stroke();
    // HP
    ctx.fillStyle = P.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('❤️', 16, 27);
    hpBar(ctx, 40, 17, 170, 18, run.hp, run.maxHp);
    // Gold
    ctx.fillStyle = P.gold;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`🪙 ${run.gold}`, 230, 27);
    // Floor
    ctx.fillStyle = P.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Floor ${run.floor} / 11`, 330, 27);
    // Deck count
    ctx.fillStyle = P.text;
    ctx.fillText(`🂠 Deck: ${run.deck.length}`, 440, 27);
    // Relics
    let rx = 560;
    ctx.font = '18px sans-serif';
    for (const relicId of run.relics) {
      const relic = RELICS[relicId];
      if (!relic) continue;
      ctx.fillText(relic.glyph, rx, 27);
      rx += 26;
    }
    // Deck + map buttons
    const deckBtn = drawButton(ctx, hot, FIELD.width - 220, 10, 96, 32, 'Deck (D)', null, true);
    hot.push({ ...deckBtn, kind: 'deck' });
    const mapBtn = drawButton(ctx, hot, FIELD.width - 112, 10, 96, 32, 'Map (M)', null, true);
    hot.push({ ...mapBtn, kind: 'map' });
    ctx.restore();
  }

  function combatLog(state) {
    const run = state.run;
    const combat = run.combat;
    if (!combat) return;
    ctx.save();
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = combat.log.slice(-4);
    lines.forEach((line, i) => {
      ctx.fillStyle = `rgba(176,154,122,${0.9 - i * 0.15})`;
      ctx.fillText(line, 16, 60 + i * 16);
    });
    ctx.restore();
  }

  function drawCombat(state, hot) {
    const run = state.run;
    const combat = run.combat;
    topBar(state, hot);
    combatLog(state);
    if (!combat) return;
    // Player status (bottom-left, above the hand)
    ctx.save();
    ctx.fillStyle = P.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const pips = [];
    if (combat.strength) pips.push(`STR ${combat.strength}`);
    if (combat.weak) pips.push(`WEAK ${combat.weak}`);
    if (combat.vuln) pips.push(`VULN ${combat.vuln}`);
    if (combat.powers.emberheart) pips.push('EMBERHEART');
    if (combat.powers.ward) pips.push('WARD');
    ctx.fillText(`You  ${pips.join('  ·  ')}`, 16, 470);
    if (combat.block > 0) {
      ctx.fillStyle = P.blockBlue;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`🛡️ ${combat.block} Block`, 16, 494);
    }
    ctx.restore();

    // Enemies
    const living = combat.enemies;
    const n = living.length;
    living.forEach((enemy, i) => {
      const x = FIELD.width / 2 + (i - (n - 1) / 2) * 260;
      const y = 230;
      const hovered = state.hoverKind === 'enemy' && state.hoverRef === i;
      drawEnemy(ctx, enemy, x, y, hovered);
      hot.push({ x: x - 70, y: y - 70, w: 140, h: 190, kind: 'enemy', ref: i });
      // Intent words under the enemy
      if (enemy.hp > 0 && enemy.intent) {
        ctx.save();
        ctx.fillStyle = P.muted;
        ctx.font = `12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(intentText(enemy.intent), x, y + 118);
        ctx.restore();
      }
    });

    // Energy orb
    const ex = 70;
    const ey = 640;
    ctx.save();
    ctx.fillStyle = '#12344d';
    ctx.strokeStyle = P.energy;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${combat.energy}/${combat.maxEnergy}`, ex, ey + 1);
    ctx.fillStyle = P.energy;
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('ENERGY', ex, ey + 48);
    ctx.restore();

    // Draw / discard piles
    ctx.save();
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    const drawRect = { x: 120, y: 600, w: 74, h: 96 };
    ctx.fillStyle = P.panel;
    ctx.strokeStyle = P.panelEdge;
    roundRect(ctx, drawRect.x, drawRect.y, drawRect.w, drawRect.h, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.text;
    ctx.fillText('DRAW', drawRect.x + 37, drawRect.y + 34);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(String(combat.drawPile.length), drawRect.x + 37, drawRect.y + 62);
    hot.push({ ...drawRect, kind: 'drawPile' });
    const discRect = { x: FIELD.width - 200, y: 600, w: 74, h: 96 };
    ctx.fillStyle = P.panel;
    roundRect(ctx, discRect.x, discRect.y, discRect.w, discRect.h, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('DISCARD', discRect.x + 37, discRect.y + 34);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(String(combat.discardPile.length), discRect.x + 37, discRect.y + 62);
    hot.push({ ...discRect, kind: 'discardPile' });
    ctx.restore();

    // End Turn button
    const endRect = drawButton(ctx, hot, FIELD.width - 116, 616, 100, 44, 'End Turn', 'E / Space', combat.energy >= 0, true);
    hot.push({ ...endRect, kind: 'endTurn' });

    // Hand
    const hand = combat.hand;
    const totalW = hand.length * (CARD_W + 10) - 10;
    let hx = (FIELD.width - totalW) / 2;
    const hy = 492;
    hand.forEach((card, i) => {
      const hovered = state.hoverKind === 'card' && state.hoverRef === card.uid;
      const selected = combat.selectedUid === card.uid;
      const y = hy - (hovered || selected ? 34 : 0);
      const s = statsOf(card);
      const dimmed = combat.energy < s.cost;
      drawCardFace(ctx, hx, y, CARD_W, CARD_H, card, { hovered, selected, dimmed });
      hot.push({ x: hx, y, w: CARD_W, h: CARD_H, kind: 'card', ref: card.uid });
      // Key hint
      ctx.save();
      ctx.fillStyle = P.muted;
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`[${i + 1}]`, hx + CARD_W / 2, hy + CARD_H + 14);
      ctx.restore();
      hx += CARD_W + 10;
    });

    // Selected-card hint
    if (combat.selectedUid) {
      ctx.save();
      ctx.fillStyle = P.gold;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Choose a target — click an enemy (or press Esc to cancel)', FIELD.width / 2, 470);
      ctx.restore();
    }

    if (combat.over) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = combat.won ? P.gold : P.blood;
      ctx.font = `bold 52px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText(combat.won ? 'VICTORY' : 'DEFEAT', FIELD.width / 2, 300);
      ctx.fillStyle = P.text;
      ctx.font = `17px ${FONT}`;
      ctx.fillText(combat.won ? 'The room is yours. Claim your reward.' : 'The Emberdeep claims you…', FIELD.width / 2, 340);
      ctx.restore();
      const cont = drawButton(ctx, hot, FIELD.width / 2 - 110, 380, 220, 48, combat.won ? 'Claim Reward' : 'See How You Fell', null, true, true);
      hot.push({ ...cont, kind: 'combatOver' });
    }
  }

  function drawMap(state, hot) {
    const run = state.run;
    topBar(state, hot);
    ctx.save();
    ctx.fillStyle = P.text;
    ctx.font = `bold 30px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('The Emberdeep — choose your path', FIELD.width / 2, 92);
    ctx.fillStyle = P.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Every room ends the run one step closer to the Hollow King. Click a glowing node to enter it.', FIELD.width / 2, 118);
    ctx.restore();
    const map = run.map;
    const topY = 150;
    const bottomY = 640;
    const rowGap = (bottomY - topY) / MAP_ROWS(map);
    const colX = (c) => 340 + c * 300;
    // Edges
    ctx.save();
    ctx.strokeStyle = '#5a4423';
    ctx.lineWidth = 2;
    for (const row of map.rows) {
      for (const node of row) {
        const x1 = colX(node.col);
        const y1 = topY + node.row * rowGap;
        for (const nextId of node.next) {
          const next = findNodeIn(map, nextId);
          if (!next) continue;
          const x2 = colX(next.col);
          const y2 = topY + next.row * rowGap;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    // Nodes
    for (const row of map.rows) {
      for (const node of row) {
        const x = colX(node.col);
        const y = topY + node.row * rowGap;
        drawNode(ctx, node, x, y, state);
        if (node.available && !node.cleared) {
          hot.push({ x: x - 30, y: y - 30, w: 60, h: 60, kind: 'mapNode', ref: node.id });
        }
      }
    }
    // Legend
    ctx.save();
    ctx.fillStyle = P.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('⚔️ Combat   💀 Elite   🔥 Rest   ? Event   💰 Treasure   👑 Boss — the run ends there', FIELD.width / 2, 690);
    ctx.restore();
  }

  function MAP_ROWS(map) { return map.rows.length - 1; }
  function findNodeIn(map, id) {
    for (const row of map.rows) {
      const n = row.find((x) => x.id === id);
      if (n) return n;
    }
    return null;
  }

  function drawReward(state, hot) {
    const run = state.run;
    const reward = run.reward;
    topBar(state, hot);
    ctx.save();
    ctx.fillStyle = P.gold;
    ctx.font = `bold 34px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('Spoils of the fight', FIELD.width / 2, 110);
    ctx.fillStyle = P.text;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`+${reward.gold} gold`, FIELD.width / 2, 142);
    if (reward.relic) {
      const relic = RELICS[reward.relic];
      ctx.fillStyle = P.ember;
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText(`🏆 Relic found: ${relic.name} — ${relic.text}`, FIELD.width / 2, 168);
    }
    ctx.fillStyle = P.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Choose a card for your deck — or skip and keep moving.', FIELD.width / 2, 196);
    ctx.restore();
    const totalW = reward.choices.length * (CARD_W + 16) - 16;
    let cx = (FIELD.width - totalW) / 2;
    const cy = 240;
    reward.choices.forEach((card) => {
      const hovered = state.hoverKind === 'card' && state.hoverRef === card.uid;
      drawCardFace(ctx, cx, cy, CARD_W, CARD_H, card, { hovered });
      hot.push({ x: cx, y: cy, w: CARD_W, h: CARD_H, kind: 'rewardCard', ref: card.uid });
      cx += CARD_W + 16;
    });
    const skip = drawButton(ctx, hot, FIELD.width / 2 - 90, 480, 180, 46, 'Skip', 'Keep the deck as it is', true);
    hot.push({ ...skip, kind: 'rewardSkip' });
  }

  function drawRest(state, hot) {
    const run = state.run;
    topBar(state, hot);
    ctx.save();
    ctx.fillStyle = P.ember;
    ctx.font = `bold 34px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('🔥 Campfire', FIELD.width / 2, 130);
    ctx.fillStyle = P.text;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('A warm fire in the dark. You may rest — but only once each.', FIELD.width / 2, 164);
    ctx.restore();
    const heal = drawButton(ctx, hot, FIELD.width / 2 - 320, 240, 300, 90,
      'Rest & Heal', `Recover ${Math.floor(run.maxHp * 0.3)} HP`, !run.rest.healed, true);
    hot.push({ ...heal, kind: 'restHeal' });
    const up = drawButton(ctx, hot, FIELD.width / 2 + 20, 240, 300, 90,
      'Sharpen a Card', 'Upgrade a random card', !run.rest.upgraded && run.deck.some((c) => !c.upgraded), true);
    hot.push({ ...up, kind: 'restUpgrade' });
    if (run.rest.healed || run.rest.upgraded) {
      ctx.save();
      ctx.fillStyle = P.muted;
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(run.log[run.log.length - 1] ?? '', FIELD.width / 2, 380);
      ctx.restore();
    }
    const leave = drawButton(ctx, hot, FIELD.width / 2 - 90, 440, 180, 46, 'Move On', null, true);
    hot.push({ ...leave, kind: 'leaveRoom' });
  }

  function drawEvent(state, hot) {
    const run = state.run;
    const event = run.event;
    topBar(state, hot);
    ctx.save();
    ctx.fillStyle = P.text;
    ctx.font = `bold 32px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(event.title, FIELD.width / 2, 130);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = P.muted;
    const lines = wrapText(ctx, event.text, 700);
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 170 + i * 24));
    ctx.restore();
    if (event.result) {
      ctx.save();
      ctx.fillStyle = P.gold;
      ctx.font = `bold 18px ${FONT}`;
      ctx.textAlign = 'center';
      const rlines = wrapText(ctx, event.result, 700);
      rlines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 260 + i * 24));
      ctx.restore();
      const leave = drawButton(ctx, hot, FIELD.width / 2 - 90, 340, 180, 46, 'Move On', null, true, true);
      hot.push({ ...leave, kind: 'leaveRoom' });
    } else {
      event.options.forEach((opt, i) => {
        const y = 250 + i * 100;
        const btn = drawButton(ctx, hot, FIELD.width / 2 - 260, y, 520, 72, opt.label, opt.sub, true, i === 0);
        hot.push({ ...btn, kind: 'eventOption', ref: i });
      });
    }
  }

  function drawTreasure(state, hot) {
    const run = state.run;
    const treasure = run.treasure;
    topBar(state, hot);
    ctx.save();
    ctx.fillStyle = P.gold;
    ctx.font = `bold 34px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('💰 Treasure Cache', FIELD.width / 2, 150);
    ctx.fillStyle = P.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`You pry open a sealed cache: +${treasure.gold} gold.`, FIELD.width / 2, 200);
    if (treasure.relic) {
      const relic = RELICS[treasure.relic];
      ctx.fillStyle = P.ember;
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(`Inside, a relic: ${relic.glyph} ${relic.name} — ${relic.text}`, FIELD.width / 2, 236);
    }
    ctx.restore();
    const leave = drawButton(ctx, hot, FIELD.width / 2 - 90, 300, 180, 46, 'Move On', null, true, true);
    hot.push({ ...leave, kind: 'leaveRoom' });
  }

  function drawTitle(state, hot) {
    ctx.save();
    ctx.fillStyle = P.ember;
    ctx.font = `bold 64px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBERDEEP DELVE', FIELD.width / 2, 210);
    ctx.fillStyle = P.gold;
    ctx.font = `20px ${FONT_DISPLAY}`;
    ctx.fillText('— a roguelike deckbuilder —', FIELD.width / 2, 250);
    ctx.fillStyle = P.text;
    ctx.font = `16px ${FONT}`;
    const lines = [
      'Descend through ten floors of ember and ash. Build your deck,',
      'read each enemy’s intent, spend your energy well — and end the run',
      'by unmaking the Hollow King.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 310 + i * 26));
    ctx.fillStyle = P.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Click a card to play it · 1–9 play cards · E ends your turn · D views your deck · M views the map', FIELD.width / 2, 420);
    ctx.restore();
    const start = drawButton(ctx, hot, FIELD.width / 2 - 130, 460, 260, 56, 'Begin the Delve', 'Click or press Enter', true, true);
    hot.push({ ...start, kind: 'start' });
    if (state.best > 0) {
      ctx.save();
      ctx.fillStyle = P.muted;
      ctx.font = `14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`Best run so far: floor ${state.best}`, FIELD.width / 2, 550);
      ctx.restore();
    }
  }

  function drawEndScreen(state, hot, won) {
    const run = state.run;
    topBar(state, hot);
    ctx.save();
    ctx.fillStyle = won ? P.gold : P.blood;
    ctx.font = `bold 56px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(won ? 'THE HOLLOW KING FALLS' : 'THE DELVE CLAIMS YOU', FIELD.width / 2, 200);
    ctx.fillStyle = P.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(won
      ? 'The Emberdeep is yours. The run is complete.'
      : 'Your deck scatters like ash. The run ends here.', FIELD.width / 2, 244);
    ctx.fillStyle = P.muted;
    ctx.font = `16px ${FONT}`;
    const lines = [
      `Floors cleared: ${run.floor} / 11`,
      `Fights won: ${run.stats.fights}  ·  Elites beaten: ${run.stats.elites}`,
      `Deck size: ${run.deck.length} cards  ·  Relics: ${run.relics.length}  ·  Gold: ${run.gold}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 300 + i * 28));
    ctx.restore();
    const again = drawButton(ctx, hot, FIELD.width / 2 - 130, 430, 260, 56, 'Delve Again', 'A new seed, a new deck', true, true);
    hot.push({ ...again, kind: 'restart' });
  }

  function drawDeckOverlay(state, hot) {
    const run = state.run;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = P.text;
    ctx.font = `bold 26px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Your deck — ${run.deck.length} cards`, FIELD.width / 2, 80);
    ctx.restore();
    const perRow = 7;
    const gap = 12;
    const totalW = perRow * (CARD_W + gap) - gap;
    let x = (FIELD.width - totalW) / 2;
    let y = 110;
    run.deck.forEach((card, i) => {
      if (i > 0 && i % perRow === 0) { x = (FIELD.width - totalW) / 2; y += CARD_H + 16; }
      drawCardFace(ctx, x, y, CARD_W, CARD_H, card, {});
      x += CARD_W + gap;
    });
    const close = drawButton(ctx, hot, FIELD.width / 2 - 90, 640, 180, 44, 'Close', 'D / Esc', true, true);
    hot.push({ ...close, kind: 'closeOverlay' });
  }

  function draw(state) {
    const hot = [];
    frame(state);
    const run = state.run;
    const screen = run.screen;
    // A read-only peek at the map from inside a fight.
    if (state.viewingMap && screen === SCREEN_COMBAT) {
      drawMap(state, hot);
      const back = drawButton(ctx, hot, FIELD.width - 240, 64, 220, 40, 'Return to the Fight', 'M / Esc', true, true);
      hot.push({ ...back, kind: 'returnToCombat' });
      state.hot = hot;
      return hot;
    }
    if (screen === SCREEN_TITLE) drawTitle(state, hot);
    else if (screen === SCREEN_MAP) drawMap(state, hot);
    else if (screen === SCREEN_COMBAT) drawCombat(state, hot);
    else if (screen === SCREEN_REWARD) drawReward(state, hot);
    else if (screen === SCREEN_REST) drawRest(state, hot);
    else if (screen === SCREEN_EVENT) drawEvent(state, hot);
    else if (screen === SCREEN_TREASURE) drawTreasure(state, hot);
    else if (screen === SCREEN_VICTORY) drawEndScreen(state, hot, true);
    else if (screen === SCREEN_DEFEAT) drawEndScreen(state, hot, false);
    if (state.showDeck) drawDeckOverlay(state, hot);
    state.hot = hot;
    return hot;
  }

  return { draw, resize, toLogical };
}

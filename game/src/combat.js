// The combat engine: turns, energy, hand/draw/discard, intents, status effects.
// A combat is plain data; the renderer draws it and the run module owns it.
//
// Status effects: strength (deal +N), weak (deal 25% less, ticks down at the end of
// the creature's turn), vulnerable (take 50% more), burn (takes N at the start of
// the enemy's turn, then N drops by 1). Block absorbs damage and resets at the
// start of the creature's next turn.

import { PLAYER } from './config.js';
import { statsOf } from './cards.js';
import { ENCOUNTERS, rollIntent, spawnEnemy } from './enemies.js';
import { hasRelic } from './relics.js';

/** Pick the encounter for a map node type on this stretch of the map. */
export function encounterFor(nodeType, row, rng) {
  if (nodeType === 'boss') return ['hollowKing'];
  if (nodeType === 'elite') return [rng.pick(ENCOUNTERS.elite)];
  const pool = row < 3 ? ENCOUNTERS.early : row < 7 ? ENCOUNTERS.mid : ENCOUNTERS.late;
  const count = row < 2 ? 1 : rng.chance(0.6) ? 2 : 1;
  const ids = rng.shuffle(pool).slice(0, count);
  return ids;
}

/** Begin a fight. The run's deck is shuffled into a fresh draw pile. */
export function startCombat(run, nodeType, rng) {
  const ids = encounterFor(nodeType, run.floor, rng);
  const combat = {
    nodeType,
    enemies: ids.map((id) => spawnEnemy(id, rng)),
    turn: 0,
    energy: 0,
    maxEnergy: PLAYER.baseEnergy,
    hand: [],
    drawPile: rng.shuffle(run.deck.map((c) => ({ ...c }))),
    discardPile: [],
    exhaustPile: [],
    block: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    powers: { emberheart: false, ward: false, wardBlock: 0 },
    selectedUid: null,
    log: [],
    over: false,
    won: false,
    firstTurn: true,
  };
  // Relic hooks at combat start.
  if (hasRelic(run, 'sharpWhetstone')) combat.strength += 2;
  if (hasRelic(run, 'hollowLantern')) combat.block += 6;
  for (const e of combat.enemies) rollIntent(e);
  startPlayerTurn(combat, run);
  return combat;
}

/** Draw n cards, reshuffling the discard pile when the draw pile runs dry. */
export function drawCards(combat, n, rng) {
  for (let i = 0; i < n; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      combat.log.push('Shuffled the discard pile into the draw pile.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

/** Start the player's turn: fresh energy and block, draw a hand, fire powers. */
export function startPlayerTurn(combat, run) {
  combat.turn += 1;
  combat.block = 0;
  combat.energy = combat.maxEnergy;
  if (combat.powers.emberheart) combat.energy += 1;
  if (combat.powers.ward) combat.block += combat.powers.wardBlock;
  if (combat.weak > 0) combat.weak -= 1;
  if (combat.vuln > 0) combat.vuln -= 1;
  let handSize = PLAYER.handSize;
  if (combat.firstTurn && hasRelic(run, 'swiftBoots')) handSize += 1;
  drawCards(combat, handSize, run.rng);
  combat.firstTurn = false;
  combat.log.push(`Turn ${combat.turn}: drew ${handSize} cards, ${combat.energy} energy.`);
}

/** Damage one enemy, honouring its block and vulnerability. Returns damage dealt. */
export function damageEnemy(combat, enemy, raw) {
  let dmg = raw;
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let dealt = dmg;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, dmg);
    enemy.block -= absorbed;
    dealt = dmg - absorbed;
  }
  enemy.hp -= dealt;
  enemy.flash = 0.25;
  enemy.shake = 0.3;
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    combat.log.push(`${enemy.name} is defeated!`);
  }
  return dealt;
}

/** Damage the player, honouring block and vulnerability. Returns damage taken. */
export function damagePlayer(combat, run, raw) {
  let dmg = raw;
  if (combat.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let taken = dmg;
  if (combat.block > 0) {
    const absorbed = Math.min(combat.block, dmg);
    combat.block -= absorbed;
    taken = dmg - absorbed;
  }
  run.hp -= taken;
  combat.log.push(`You take ${taken} damage.`);
  if (run.hp <= 0) {
    run.hp = 0;
    combat.over = true;
    combat.won = false;
  }
  return taken;
}

/** Can this card be played right now? (energy + a living target for attacks) */
export function canPlay(combat, card) {
  const s = statsOf(card);
  if (combat.energy < s.cost) return false;
  if (s.type === 'attack' || (s.type === 'skill' && s.target === 'enemy')) {
    return combat.enemies.some((e) => e.hp > 0);
  }
  return true;
}

/**
 * Play a card from the hand. For a targeted card, targetIndex picks the enemy;
 * pass null to let the engine pick the first living enemy.
 * Returns true when the card was played.
 */
export function playCard(combat, run, uid, targetIndex = null) {
  const idx = combat.hand.findIndex((c) => c.uid === uid);
  if (idx === -1) return false;
  const card = combat.hand[idx];
  const s = statsOf(card);
  if (!canPlay(combat, card)) return false;

  combat.energy -= s.cost;
  combat.hand.splice(idx, 1);

  // Weak shrinks the player's outgoing damage; Strength grows it.
  const outgoing = (base) => {
    let dmg = base + combat.strength;
    if (combat.weak > 0) dmg = Math.floor(dmg * 0.75);
    return Math.max(0, dmg);
  };
  const living = combat.enemies.filter((e) => e.hp > 0);
  const target = targetIndex !== null && combat.enemies[targetIndex]?.hp > 0
    ? combat.enemies[targetIndex]
    : living[0];
  const targets = s.target === 'all' ? living : [target];

  if (s.type === 'attack') {
    for (const enemy of targets) {
      if (!enemy || enemy.hp <= 0) continue;
      for (let h = 0; h < s.hits; h++) {
        if (enemy.hp <= 0) break;
        damageEnemy(combat, enemy, outgoing(s.dmg));
      }
      if (s.burn) { enemy.burn += s.burn; combat.log.push(`${enemy.name} is Burning (${enemy.burn}).`); }
      if (s.weak) { enemy.weak += s.weak; combat.log.push(`${enemy.name} is Weak (${enemy.weak}).`); }
      if (s.vuln) { enemy.vuln += s.vuln; combat.log.push(`${enemy.name} is Vulnerable (${enemy.vuln}).`); }
    }
    if (s.heal) {
      run.hp = Math.min(run.maxHp, run.hp + s.heal);
      combat.log.push(`Healed ${s.heal} HP.`);
    }
    if (hasRelic(run, 'bloodVial')) {
      run.hp = Math.min(run.maxHp, run.hp + 2);
      combat.log.push('Blood Vial heals 2 HP.');
    }
  } else if (s.type === 'skill') {
    if (s.block) { combat.block += s.block; combat.log.push(`Gained ${s.block} Block.`); }
    if (s.draw) drawCards(combat, s.draw, run.rng);
    if (s.energy) { combat.energy += s.energy; combat.log.push(`Gained ${s.energy} Energy.`); }
    if (s.heal) {
      run.hp = Math.min(run.maxHp, run.hp + s.heal);
      combat.log.push(`Healed ${s.heal} HP.`);
    }
    if (target && s.target === 'enemy') {
      if (s.weak) { target.weak += s.weak; combat.log.push(`${target.name} is Weak (${target.weak}).`); }
      if (s.vuln) { target.vuln += s.vuln; combat.log.push(`${target.name} is Vulnerable (${target.vuln}).`); }
    }
  } else if (s.type === 'power') {
    if (s.power === 'emberheart') combat.powers.emberheart = true;
    if (s.power === 'sharpen') { combat.strength += s.strength; combat.log.push(`Gained ${s.strength} Strength.`); }
    if (s.power === 'ward') { combat.powers.ward = true; combat.powers.wardBlock = s.wardBlock; }
    combat.log.push(`${s.name} takes hold.`);
  }

  // Powers are exhausted; everything else goes to the discard pile.
  if (s.type === 'power') combat.exhaustPile.push(card);
  else combat.discardPile.push(card);

  combat.selectedUid = null;
  checkCombatEnd(combat, run);
  return true;
}

/** End the player's turn: every living enemy burns, then acts, then a new turn. */
export function endTurn(combat, run) {
  if (combat.over) return;
  combat.selectedUid = null;
  combat.hand.forEach((c) => combat.discardPile.push(c));
  combat.hand = [];

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;
    // Burn ticks at the start of the enemy's turn, then fades.
    if (enemy.burn > 0) {
      const burnDmg = enemy.burn;
      enemy.hp -= burnDmg;
      combat.log.push(`${enemy.name} burns for ${burnDmg}.`);
      enemy.burn = Math.max(0, enemy.burn - 1);
      if (enemy.hp <= 0) {
        enemy.hp = 0;
        combat.log.push(`${enemy.name} is defeated!`);
      }
    }
    if (enemy.hp <= 0) continue;
    // Old Block expires as the enemy acts; a Block intent then raises fresh Block
    // that shields it through the player's next turn.
    enemy.block = 0;
    enemyAct(combat, run, enemy);
    if (combat.over) return;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
    rollIntent(enemy);
  }
  checkCombatEnd(combat, run);
  if (!combat.over) startPlayerTurn(combat, run);
}

/** One enemy carries out its intent against the player. */
export function enemyAct(combat, run, enemy) {
  const intent = enemy.intent;
  if (!intent) return;
  switch (intent.kind) {
    case 'attack':
    case 'big':
      damagePlayer(combat, run, intent.dmg);
      break;
    case 'block':
      enemy.block += intent.block;
      combat.log.push(`${enemy.name} gains ${intent.block} Block.`);
      break;
    case 'buff':
      enemy.strength += intent.str;
      combat.log.push(`${enemy.name} gains ${intent.str} Strength.`);
      break;
    case 'debuff':
      if (intent.weak) { combat.weak += intent.weak; combat.log.push(`You are Weak (${combat.weak}).`); }
      if (intent.vuln) { combat.vuln += intent.vuln; combat.log.push(`You are Vulnerable (${combat.vuln}).`); }
      break;
    default:
      break;
  }
}

/** Mark the fight won or lost when one side is gone. */
export function checkCombatEnd(combat, run) {
  if (combat.over) return;
  if (combat.enemies.every((e) => e.hp <= 0)) {
    combat.over = true;
    combat.won = true;
    combat.log.push('Victory!');
  } else if (run.hp <= 0) {
    combat.over = true;
    combat.won = false;
  }
}

// The run: one delve from the mouth of the Emberdeep to the Hollow King.
// Screens: title → map → (combat | elite | rest | event | treasure) → map … →
// boss → victory | defeat. The run owns the deck, gold, relics and stats; combat.js
// owns each fight.

import { PLAYER } from './config.js';
import { REWARD_POOL, makeCard, starterDeck } from './cards.js';
import { checkCombatEnd, startCombat } from './combat.js';
import { clearNode, enterNode, findNode, generateMap } from './map.js';
import { ELITE_RELIC_POOL, TREASURE_RELIC_POOL, hasRelic, rollRelic } from './relics.js';

/** A brand-new run. */
export function createRun(seed, rng) {
  const map = generateMap(rng);
  for (const node of map.rows[0]) node.available = true;
  return {
    seed,
    rng,
    screen: 'title',
    map,
    currentNodeId: null,
    floor: 0,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    gold: PLAYER.startGold,
    deck: starterDeck(),
    relics: [],
    combat: null,
    reward: null,
    rest: null,
    event: null,
    treasure: null,
    stats: { fights: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, turns: 0 },
    log: ['The delve begins. Reach the Hollow King.'],
    victory: false,
    defeat: false,
  };
}

/** Enter a map node: start its encounter or open its room. */
export function enterMapNode(run, nodeId) {
  const node = findNode(run.map, nodeId);
  if (!node || !node.available || node.cleared) return false;
  // Lock the rest of this row: the player commits to the room they entered.
  for (const sibling of run.map.rows[node.row]) sibling.available = false;
  node.available = false;
  run.currentNodeId = nodeId;
  run.floor = node.row + 1;
  enterNode(run.map, nodeId);
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    run.combat = startCombat(run, node.type, run.rng);
    run.screen = 'combat';
    run.log.push(`Floor ${run.floor}: ${node.type === 'boss' ? 'The Hollow King stirs.' : node.type === 'elite' ? 'An elite bars the way!' : 'Enemies approach.'}`);
  } else if (node.type === 'rest') {
    run.rest = { healed: false, upgraded: false };
    run.screen = 'rest';
  } else if (node.type === 'event') {
    run.event = rollEvent(run);
    run.screen = 'event';
  } else if (node.type === 'treasure') {
    const relic = rollRelic(run, run.rng, TREASURE_RELIC_POOL);
    run.treasure = { relic, gold: run.rng.int(20, 40) };
    if (relic) run.relics.push(relic);
    run.gold += run.treasure.gold;
    run.screen = 'treasure';
  }
  return true;
}

/** Leave the current room, open the next row, and return to the map. */
export function leaveRoom(run) {
  if (run.currentNodeId) clearNode(run.map, run.currentNodeId);
  run.currentNodeId = null;
  run.combat = null;
  run.reward = null;
  run.rest = null;
  run.event = null;
  run.treasure = null;
  run.screen = 'map';
}

/** Called when a fight ends: hand out gold, a card reward and maybe a relic. */
export function resolveCombatEnd(run) {
  const combat = run.combat;
  if (!combat || !combat.over) return;
  run.stats.fights += 1;
  if (combat.nodeType === 'elite') run.stats.elites += 1;
  if (!combat.won) {
    run.screen = 'defeat';
    run.defeat = true;
    run.log.push('The delve claims another wanderer.');
    return;
  }
  // Gold: the enemies' purses, plus the Ember Coin relic's bonus.
  let gold = combat.enemies.reduce((sum, e) => sum + (e.gold ?? 0), 0);
  if (hasRelic(run, 'emberCoin')) gold += 12;
  run.gold += gold;
  if (hasRelic(run, 'warmStone')) {
    run.hp = Math.min(run.maxHp, run.hp + 4);
    run.log.push('Warm Stone heals 4 HP.');
  }
  if (combat.nodeType === 'boss') {
    run.screen = 'victory';
    run.victory = true;
    leaveRoomKeepScreen(run, 'victory');
    run.log.push('The Hollow King is unmade. The Emberdeep is yours.');
    return;
  }
  // A card reward: three cards to choose from (or skip).
  const pool = REWARD_POOL.filter((id) => !run.deck.some((c) => c.id === id && !hasRelic(run, 'luckyCharm')) || hasRelic(run, 'luckyCharm'));
  const choices = run.rng.shuffle(pool).slice(0, 3).map((id) => makeCard(id));
  let relic = null;
  if (combat.nodeType === 'elite') {
    relic = rollRelic(run, run.rng, ELITE_RELIC_POOL);
    if (relic) run.relics.push(relic);
  }
  run.reward = { gold, choices, relic };
  run.screen = 'reward';
}

/** Clear the current node but keep the given screen (victory / defeat). */
function leaveRoomKeepScreen(run, screen) {
  if (run.currentNodeId) clearNode(run.map, run.currentNodeId);
  run.currentNodeId = null;
  run.combat = null;
  run.reward = null;
  run.screen = screen;
}

/** Take one of the reward cards (or null to skip) and return to the map. */
export function takeRewardCard(run, cardUid) {
  if (!run.reward) return;
  if (cardUid) {
    const pick = run.reward.choices.find((c) => c.uid === cardUid);
    if (pick) {
      run.deck.push(pick);
      run.log.push(`Added ${pick.id} to the deck.`);
    }
  }
  leaveRoom(run);
}

/** Rest site: heal 30% of max HP (once) or upgrade a random card (once). */
export function restHeal(run) {
  if (!run.rest || run.rest.healed) return;
  run.rest.healed = true;
  const amount = Math.floor(run.maxHp * 0.3);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  run.log.push(`Rested by the fire. Healed ${amount} HP.`);
}

export function restUpgrade(run) {
  if (!run.rest || run.rest.upgraded) return;
  const plain = run.deck.filter((c) => !c.upgraded);
  if (plain.length === 0) return;
  const pick = run.rng.pick(plain);
  pick.upgraded = true;
  run.rest.upgraded = true;
  run.log.push(`Upgraded ${pick.id} at the whetstone.`);
}

/** Roll one of the delve's events. */
function rollEvent(run) {
  const events = [
    {
      id: 'shrine',
      title: 'Ember Shrine',
      text: 'A small shrine burns with a cold blue flame. An offering bowl waits, empty.',
      options: [
        { label: 'Offer 6 HP', sub: 'Gain a random relic', apply: () => {
          run.hp = Math.max(1, run.hp - 6);
          const relic = rollRelic(run, run.rng, ELITE_RELIC_POOL);
          if (relic) { run.relics.push(relic); return `The flame accepts. You gain ${relic}.`; }
          return 'The flame accepts, but nothing answers.';
        } },
        { label: 'Leave it be', sub: 'Walk on', apply: () => 'You leave the shrine burning.' },
      ],
    },
    {
      id: 'trader',
      title: 'Wandering Trader',
      text: 'A hooded trader spreads a cloth of oddments. "Cards, friend. Fine cards."',
      options: [
        { label: 'Buy a card — 35 gold', sub: 'A random card joins your deck', apply: () => {
          if (run.gold < 35) return 'Not enough gold. The trader shrugs.';
          run.gold -= 35;
          const card = makeCard(run.rng.pick(REWARD_POOL));
          run.deck.push(card);
          return `You buy ${card.id}. The trader bows.`;
        } },
        { label: 'Buy a relic — 80 gold', sub: 'A random relic, if any remain', apply: () => {
          if (run.gold < 80) return 'Not enough gold. The trader shrugs.';
          const relic = rollRelic(run, run.rng, ELITE_RELIC_POOL);
          if (!relic) return 'The trader has nothing left you do not own.';
          run.gold -= 80;
          run.relics.push(relic);
          return `You buy ${relic}. The trader bows.`;
        } },
        { label: 'Walk away', sub: 'Keep your gold', apply: () => 'You walk on. The trader watches you go.' },
      ],
    },
    {
      id: 'bones',
      title: 'Old Bones',
      text: 'A skeleton slumps against the wall, a pouch still clutched in its hand.',
      options: [
        { label: 'Take the pouch', sub: 'Gain 40 gold', apply: () => {
          run.gold += 40;
          return '40 gold. The bones do not object.';
        } },
        { label: 'Search the bones', sub: 'Risk 8 HP for a card', apply: () => {
          run.hp = Math.max(1, run.hp - 8);
          const card = makeCard(run.rng.pick(REWARD_POOL));
          run.deck.push(card);
          return `You find ${card.id} hidden in the ribs. It cost you 8 HP.`;
        } },
        { label: 'Leave them in peace', sub: 'Walk on', apply: () => 'You nod to the dead and walk on.' },
      ],
    },
  ];
  return run.rng.pick(events);
}

/** Choose an event option, show its result, then return to the map. */
export function chooseEventOption(run, index) {
  const event = run.event;
  if (!event || !event.options[index]) return;
  const result = event.options[index].apply();
  run.event = { ...event, result, chosen: index };
  run.log.push(result);
}

/** Restart the run from the title screen with a fresh seed. */
export function restartRun(run, seed) {
  const fresh = createRun(seed, run.rng);
  // Keep the same RNG object but reseed it through a new one is cleaner; the
  // caller passes a fresh RNG, so just copy the fresh run's fields over.
  Object.assign(run, fresh);
  run.screen = 'title';
}

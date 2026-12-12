// Headless full-run simulation: plays Emberdeep Delve's logic (no DOM) greedily
// to victory or defeat, exercising every room type, reward, rest, event and
// the boss. Run with: node sim-run.mjs [seed]
import { createRandom } from './game/src/random.js';
import { createRun, enterMapNode, takeRewardCard, restHeal, restUpgrade, chooseEventOption, resolveCombatEnd, leaveRoom } from './game/src/run.js';
import { canPlay, playCard, endTurn } from './game/src/combat.js';
import { statsOf } from './game/src/cards.js';

const seed = Number(process.argv[2] ?? 1);
const rng = createRandom(seed);
const run = createRun(seed, rng);
run.screen = 'map';

let guard = 0;
while (run.screen !== 'victory' && run.screen !== 'defeat' && guard++ < 500) {
  if (run.screen === 'map') {
    const { availableNodes } = await import('./game/src/map.js');
    const nodes = availableNodes(run.map);
    if (nodes.length === 0) { console.log('STUCK: no available nodes on map'); break; }
    const node = nodes[0];
    enterMapNode(run, node.id);
    continue;
  }
  if (run.screen === 'combat') {
    const combat = run.combat;
    // Greedy: play every playable card (attacks first), then end turn.
    let played = true;
    let inner = 0;
    while (!combat.over && played && inner++ < 50) {
      played = false;
      const hand = [...combat.hand].sort((a, b) => {
        const sa = statsOf(a), sb = statsOf(b);
        return (sb.type === 'attack' ? 1 : 0) - (sa.type === 'attack' ? 1 : 0);
      });
      for (const card of hand) {
        if (combat.over) break;
        if (canPlay(combat, card)) {
          const s = statsOf(card);
          const target = (s.type === 'attack' || (s.type === 'skill' && s.target === 'enemy'))
            ? combat.enemies.findIndex((e) => e.hp > 0) : null;
          if (playCard(combat, run, card.uid, target)) { played = true; run.stats.cardsPlayed++; }
        }
      }
    }
    if (!combat.over) endTurn(combat, run);
    if (combat.over && run.screen === 'combat') resolveCombatEnd(run);
    continue;
  }
  if (run.screen === 'reward') {
    takeRewardCard(run, run.reward.choices[0]?.uid ?? null);
    continue;
  }
  if (run.screen === 'rest') {
    if (run.hp < run.maxHp * 0.7) restHeal(run);
    else restUpgrade(run);
    leaveRoom(run);
    continue;
  }
  if (run.screen === 'event') {
    if (!run.event.result) chooseEventOption(run, 0);
    else leaveRoom(run);
    continue;
  }
  if (run.screen === 'treasure') {
    leaveRoom(run);
    continue;
  }
  console.log('UNKNOWN SCREEN', run.screen);
  break;
}

console.log(`seed=${seed} result=${run.screen} floor=${run.floor} hp=${run.hp}/${run.maxHp} gold=${run.gold} deck=${run.deck.length} relics=${run.relics.length} fights=${run.stats.fights} elites=${run.stats.elites} cardsPlayed=${run.stats.cardsPlayed} turns=${run.combat?.turn ?? 0}`);
console.log('log tail:', run.log.slice(-5));

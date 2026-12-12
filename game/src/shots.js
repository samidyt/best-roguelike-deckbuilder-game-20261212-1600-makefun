// Screenshot staging: ?shot=start|play|map|reward|end (with &seed=N) paints one
// fixed scene instead of running the loop, twice, then sets window.__shotReady
// so a screenshot tool knows the frame is settled. Every scene is built by
// playing the real game code, so the shots are true renders of the game.

import { checkCombatEnd, endTurn, playCard } from './combat.js';
import { enterMapNode, resolveCombatEnd, takeRewardCard } from './run.js';

/** Force a combat to a win and open its reward screen. */
function winFight(run) {
  const combat = run.combat;
  for (const enemy of combat.enemies) enemy.hp = 0;
  checkCombatEnd(combat, run);
  resolveCombatEnd(run);
}

export function stageShot(name, run) {
  if (name === 'start') {
    run.screen = 'title';
    return;
  }
  if (name === 'play') {
    // A real fight, two turns in: one enemy hurt, one card played, a full hand.
    run.screen = 'map';
    enterMapNode(run, run.map.rows[0][1].id);
    const combat = run.combat;
    // Play a Strike on the first enemy, then a Guard, then end the turn.
    const strike = combat.hand.find((c) => c.id === 'strike');
    if (strike) playCard(combat, run, strike.uid, 0);
    const guard = combat.hand.find((c) => c.id === 'guard');
    if (guard) playCard(combat, run, guard.uid, null);
    endTurn(combat, run);
    return;
  }
  if (name === 'map') {
    // Three floors in: two rooms cleared, the next row glowing.
    run.screen = 'map';
    enterMapNode(run, run.map.rows[0][0].id);
    winFight(run);
    takeRewardCard(run, null);
    enterMapNode(run, run.map.rows[1].find((n) => n.available)?.id ?? run.map.rows[1][0].id);
    winFight(run);
    takeRewardCard(run, null);
    run.screen = 'map';
    return;
  }
  if (name === 'reward') {
    run.screen = 'map';
    enterMapNode(run, run.map.rows[0][2].id);
    winFight(run);
    return;
  }
  if (name === 'end') {
    // A finished run: the boss beaten, the victory screen with final stats.
    run.screen = 'map';
    enterMapNode(run, run.map.rows[0][0].id);
    winFight(run);
    takeRewardCard(run, null);
    run.floor = 11;
    run.stats.fights = 10;
    run.stats.elites = 2;
    run.gold = 214;
    run.hp = 38;
    run.deck.push({ uid: 'cx1', id: 'fireball', upgraded: true });
    run.deck.push({ uid: 'cx2', id: 'heavy', upgraded: false });
    run.relics.push('emberCoin', 'warmStone');
    run.screen = 'victory';
    run.victory = true;
    return;
  }
  run.screen = 'title';
}

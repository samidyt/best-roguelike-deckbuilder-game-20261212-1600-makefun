// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// screens — title, map, combat, reward, rest, event, treasure, victory, defeat —
// and a deck overlay can open over any of them.
//
// ?seed=N fixes the run's randomness. ?shot=start|play|map|reward|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { statsOf } from './cards.js';
import { canPlay, endTurn, playCard } from './combat.js';
import {
  ACTION_CANCEL, ACTION_CONFIRM, ACTION_DECK, ACTION_END_TURN, ACTION_MAP,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import {
  chooseEventOption, createRun, enterMapNode, leaveRoom, resolveCombatEnd,
  restHeal, restUpgrade, restartRun, takeRewardCard,
} from './run.js';
import { stageShot } from './shots.js';
import { playSound } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const run = createRun(seed, rng);
const renderer = createRenderer(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

const state = {
  run,
  time: 0,
  best: readBest(),
  showDeck: false,
  viewingMap: false,   // read-only map peek during combat
  hoverKind: null,
  hoverRef: null,
  mouseX: -1,
  mouseY: -1,
  hot: [],
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function markShotReady() {
  // Signal on the DOM as well as on window: some hardened browsers run module
  // scripts against a different global object, so a window property set by a
  // module is not always visible to the page's other contexts — DOM attributes
  // always are.
  window.__shotReady = true;
  document.documentElement.dataset.shotReady = 'true';
}

function runShot(name) {
  window.__shotDebug = 'runShot called';
  try {
    stageShot(name, run);
    window.__shotDebug = 'staged';
  } catch (err) {
    window.__shotDebug = `stageShot threw: ${err.message}`;
    document.documentElement.dataset.shotError = String(err && err.stack ? err.stack : err);
    return;
  }
  let painted = 0;
  function paint() {
    try {
      renderer.draw(state);
    } catch (err) {
      window.__shotDebug = `draw threw: ${err.message}`;
      document.documentElement.dataset.shotError = String(err && err.stack ? err.stack : err);
      return;
    }
    painted += 1;
    window.__shotDebug = `painted ${painted}`;
    if (painted < 2) requestAnimationFrame(paint);
    else markShotReady();
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer, state);
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startDelve() {
    run.screen = 'map';
    announce('The map is open. Choose a room.');
    playSound('click');
  }

  function resolveCombatIfOver() {
    const combat = run.combat;
    if (combat && combat.over && run.screen === 'combat') {
      if (combat.won) playSound('win');
      else playSound('lose');
      if (run.floor > state.best) {
        state.best = run.floor;
        saveBest(state.best);
      }
      resolveCombatEnd(run);
    }
  }

  function handleClick() {
    if (!input.hasClick()) return;
    const hot = input.clickedHot();
    input.takeClick();
    // A read-only map peek during combat: only the return button works.
    if (state.viewingMap) {
      if (hot && hot.kind === 'returnToCombat') {
        state.viewingMap = false;
        playSound('click');
      }
      return;
    }
    if (!hot) {
      // Clicked empty space in combat with a card selected: cancel the target.
      if (run.combat) run.combat.selectedUid = null;
      return;
    }
    if (state.showDeck) {
      if (hot.kind === 'closeOverlay') {
        state.showDeck = false;
        playSound('click');
      }
      return;
    }
    switch (hot.kind) {
      case 'start':
        startDelve();
        break;
      case 'restart': {
        const newSeed = Math.floor(Math.random() * 4294967296);
        restartRun(run, newSeed);
        run.screen = 'title';
        announce('Emberdeep Delve. Press Enter or click to start.');
        playSound('click');
        break;
      }
      case 'deck':
        state.showDeck = true;
        playSound('click');
        break;
      case 'map':
        // On the map screen this is a no-op; in combat it peeks at the map.
        if (run.screen === 'combat') {
          state.viewingMap = true;
          playSound('click');
        }
        break;
      case 'mapNode':
        if (run.screen === 'map' && enterMapNode(run, hot.ref)) {
          playSound('click');
          announce(`Entered a ${run.map.rows.flat().find((n) => n.id === hot.ref)?.type ?? 'room'}.`);
        }
        break;
      case 'card': {
        const combat = run.combat;
        if (!combat || combat.over) break;
        const card = combat.hand.find((c) => c.uid === hot.ref);
        if (!card) break;
        const s = statsOf(card);
        if (!canPlay(combat, card)) {
          announce(`Not enough energy for ${s.name}.`);
          break;
        }
        if (s.type === 'attack' || (s.type === 'skill' && s.target === 'enemy')) {
          const living = combat.enemies.filter((e) => e.hp > 0);
          if (living.length === 1) {
            playCardAndResolve(combat, card.uid, combat.enemies.indexOf(living[0]));
          } else {
            combat.selectedUid = card.uid;
            announce(`${s.name} selected. Choose a target.`);
          }
        } else {
          playCardAndResolve(combat, card.uid, null);
        }
        break;
      }
      case 'enemy': {
        const combat = run.combat;
        if (!combat || combat.over) break;
        if (combat.selectedUid) {
          playCardAndResolve(combat, combat.selectedUid, hot.ref);
        }
        break;
      }
      case 'endTurn':
        if (run.combat && !run.combat.over) {
          endTurn(run.combat, run);
          playSound('click');
          resolveCombatIfOver();
        }
        break;
      case 'combatOver':
        resolveCombatIfOver();
        break;
      case 'rewardCard':
        takeRewardCard(run, hot.ref);
        playSound('gold');
        break;
      case 'rewardSkip':
        takeRewardCard(run, null);
        playSound('click');
        break;
      case 'restHeal':
        restHeal(run);
        playSound('click');
        break;
      case 'restUpgrade':
        restUpgrade(run);
        playSound('click');
        break;
      case 'eventOption':
        chooseEventOption(run, hot.ref);
        playSound('click');
        break;
      case 'leaveRoom':
        leaveRoom(run);
        playSound('click');
        break;
      default:
        break;
    }
  }

  function playCardAndResolve(combat, uid, targetIndex) {
    const before = combat.enemies.reduce((s, e) => s + e.hp, 0);
    const played = playCard(combat, run, uid, targetIndex);
    if (!played) return;
    const after = combat.enemies.reduce((s, e) => s + e.hp, 0);
    run.stats.cardsPlayed += 1;
    run.stats.damageDealt += Math.max(0, before - after);
    playSound('card');
    if (after < before) playSound('hit');
    resolveCombatIfOver();
  }

  function handleActions() {
    const actions = input.takeActions();
    const keyCard = input.takeKeyCard();
    if (actions & ACTION_CANCEL) {
      if (state.showDeck) state.showDeck = false;
      else if (state.viewingMap) state.viewingMap = false;
      else if (run.combat) run.combat.selectedUid = null;
      return;
    }
    if (actions & ACTION_DECK) {
      state.showDeck = !state.showDeck;
      return;
    }
    if (actions & ACTION_MAP) {
      if (run.screen === 'combat') state.viewingMap = !state.viewingMap;
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (run.screen === 'title') startDelve();
      else if (run.screen === 'victory' || run.screen === 'defeat') {
        const newSeed = Math.floor(Math.random() * 4294967296);
        restartRun(run, newSeed);
        run.screen = 'title';
      } else if (run.combat?.over) resolveCombatIfOver();
      return;
    }
    if (actions & ACTION_END_TURN) {
      if (run.combat && !run.combat.over && run.screen === 'combat') {
        endTurn(run.combat, run);
        resolveCombatIfOver();
      }
      return;
    }
    if (keyCard >= 0 && run.combat && run.screen === 'combat' && !run.combat.over) {
      const card = run.combat.hand[keyCard];
      if (card) {
        const s = statsOf(card);
        if (s.type === 'attack' || (s.type === 'skill' && s.target === 'enemy')) {
          const living = run.combat.enemies.filter((e) => e.hp > 0);
          if (living.length === 1) playCardAndResolve(run.combat, card.uid, run.combat.enemies.indexOf(living[0]));
          else run.combat.selectedUid = card.uid;
        } else {
          playCardAndResolve(run.combat, card.uid, null);
        }
      }
    }
  }

  function step(dt) {
    state.time += dt;
    // Hit-flash and shake timers tick down.
    if (run.combat) {
      for (const enemy of run.combat.enemies) {
        if (enemy.flash > 0) enemy.flash = Math.max(0, enemy.flash - dt);
        if (enemy.shake > 0) enemy.shake = Math.max(0, enemy.shake - dt);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClick();
    handleActions();
    while (accumulator >= STEP) {
      step(STEP);
      accumulator -= STEP;
    }
    renderer.draw(state);
  }

  // Leaving the tab pauses nothing (turn-based), but the click state is cleared.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) input.takeClick();
  });

  announce('Emberdeep Delve. Press Enter or click to start.');
  requestAnimationFrame(frame);
}


// The game starts below: ?shot= stages a screenshot scene, otherwise the loop.
if (shot) runShot(shot);
else runGame();

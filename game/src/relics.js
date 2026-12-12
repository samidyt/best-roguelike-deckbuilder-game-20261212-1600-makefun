// Relics: lasting treasures a run can earn from elites, treasure rooms and shrines.
// Each relic has a hook the combat engine and run logic call at the right moment.

export const RELICS = {
  emberCoin: {
    name: 'Ember Coin', glyph: '🪙',
    text: 'Gain 12 Gold after every combat.',
    hook: 'afterCombat',
  },
  warmStone: {
    name: 'Warm Stone', glyph: '🪨',
    text: 'Heal 4 HP after every combat.',
    hook: 'afterCombat',
  },
  swiftBoots: {
    name: 'Swift Boots', glyph: '🥾',
    text: 'Draw 1 extra card on the first turn of combat.',
    hook: 'firstTurnDraw',
  },
  ironHeart: {
    name: 'Iron Heart', glyph: '❤️',
    text: 'Raise your max HP by 8 and heal 8 HP.',
    hook: 'onPickup',
  },
  sharpWhetstone: {
    name: 'Whetstone', glyph: '🗡️',
    text: 'Start every combat with 2 Strength.',
    hook: 'combatStart',
  },
  hollowLantern: {
    name: 'Hollow Lantern', glyph: '🏮',
    text: 'Start every combat with 6 Block.',
    hook: 'combatStart',
  },
  luckyCharm: {
    name: 'Lucky Charm', glyph: '🍀',
    text: 'Combat rewards offer better cards.',
    hook: 'reward',
  },
  bloodVial: {
    name: 'Blood Vial', glyph: '🧪',
    text: 'Heal 2 HP whenever you play an attack.',
    hook: 'onAttack',
  },
};

/** Relics an elite fight can drop. */
export const ELITE_RELIC_POOL = ['emberCoin', 'warmStone', 'swiftBoots', 'ironHeart', 'sharpWhetstone', 'hollowLantern', 'luckyCharm', 'bloodVial'];

/** Relics a treasure room can hold. */
export const TREASURE_RELIC_POOL = ['emberCoin', 'warmStone', 'ironHeart', 'hollowLantern', 'luckyCharm'];

/** Does the run already hold this relic? */
export function hasRelic(run, id) {
  return run.relics.some((r) => r === id);
}

/** Pick a relic the run does not already hold, from a pool. */
export function rollRelic(run, rng, pool) {
  const open = pool.filter((id) => !hasRelic(run, id));
  if (open.length === 0) return null;
  return rng.pick(open);
}

// The enemies of the Emberdeep. Each one has an intent pattern: a small cycle of moves
// it walks through, so the player can read what is coming and plan around it.
// An intent: { kind: 'attack'|'block'|'buff'|'debuff'|'big', dmg, block, str, weak, vuln }
//
// Status effects: strength (+damage), weak (deals 25% less), vulnerable (takes 50%
// more), burn (takes damage at the start of its turn).

export const ENEMIES = {
  emberRat: {
    name: 'Ember Rat', hp: [14, 18], glyph: '🐀', color: '#b08954',
    pattern: [
      { kind: 'attack', dmg: 5 },
      { kind: 'attack', dmg: 6 },
      { kind: 'block', block: 6 },
    ],
    gold: [8, 14],
  },
  cinderImp: {
    name: 'Cinder Imp', hp: [16, 21], glyph: '😈', color: '#d96a3d',
    pattern: [
      { kind: 'attack', dmg: 4 },
      { kind: 'debuff', weak: 1 },
      { kind: 'attack', dmg: 7 },
    ],
    gold: [9, 15],
  },
  ashHound: {
    name: 'Ash Hound', hp: [20, 26], glyph: '🐺', color: '#8a7a6a',
    pattern: [
      { kind: 'attack', dmg: 7 },
      { kind: 'attack', dmg: 5 },
      { kind: 'attack', dmg: 9 },
    ],
    gold: [10, 16],
  },
  flameCultist: {
    name: 'Flame Cultist', hp: [26, 32], glyph: '🧙', color: '#a04fd6',
    pattern: [
      { kind: 'buff', str: 2 },
      { kind: 'attack', dmg: 8 },
      { kind: 'debuff', vuln: 2 },
      { kind: 'attack', dmg: 6 },
    ],
    gold: [13, 20],
  },
  slagGolem: {
    name: 'Slag Golem', hp: [34, 42], glyph: '🗿', color: '#6a6a72',
    pattern: [
      { kind: 'block', block: 12 },
      { kind: 'attack', dmg: 10 },
      { kind: 'attack', dmg: 8 },
    ],
    gold: [14, 22],
  },
  emberKnight: {
    name: 'Ember Knight', hp: [30, 38], glyph: '⚔️', color: '#c9a227',
    pattern: [
      { kind: 'attack', dmg: 8 },
      { kind: 'block', block: 9 },
      { kind: 'big', dmg: 14 },
      { kind: 'attack', dmg: 7 },
    ],
    gold: [15, 23],
  },
  pyreWarden: {
    name: 'Pyre Warden', hp: [44, 50], glyph: '🔥', color: '#e5534b', elite: true,
    pattern: [
      { kind: 'buff', str: 3 },
      { kind: 'attack', dmg: 11 },
      { kind: 'big', dmg: 16 },
      { kind: 'debuff', weak: 2 },
    ],
    gold: [25, 35],
  },
  moltenBrute: {
    name: 'Molten Brute', hp: [52, 60], glyph: '👹', color: '#c33d12', elite: true,
    pattern: [
      { kind: 'attack', dmg: 12 },
      { kind: 'block', block: 14 },
      { kind: 'big', dmg: 18 },
      { kind: 'attack', dmg: 10 },
    ],
    gold: [28, 38],
  },
  hollowKing: {
    name: 'The Hollow King', hp: [88, 88], glyph: '👑', color: '#8a2be2', boss: true,
    pattern: [
      { kind: 'buff', str: 2 },
      { kind: 'attack', dmg: 11 },
      { kind: 'debuff', vuln: 2 },
      { kind: 'big', dmg: 20 },
      { kind: 'attack', dmg: 9 },
      { kind: 'block', block: 15 },
    ],
    gold: [60, 60],
  },
};

/** Which enemies can appear in a normal fight on each stretch of the map. */
export const ENCOUNTERS = {
  early: ['emberRat', 'cinderImp', 'ashHound'],
  mid: ['ashHound', 'flameCultist', 'slagGolem', 'cinderImp'],
  late: ['flameCultist', 'slagGolem', 'emberKnight'],
  elite: ['pyreWarden', 'moltenBrute'],
};

/** Build a live enemy from a definition id and the run's RNG. */
export function spawnEnemy(id, rng) {
  const def = ENEMIES[id];
  const hp = rng.int(def.hp[0], def.hp[1]);
  return {
    id,
    name: def.name,
    glyph: def.glyph,
    color: def.color,
    hp, maxHp: hp,
    block: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    burn: 0,
    patternIndex: rng.int(0, def.pattern.length - 1),
    intent: null,
    elite: !!def.elite,
    boss: !!def.boss,
    gold: rng.int(def.gold[0], def.gold[1]),
    flash: 0,       // hit animation timer
    shake: 0,       // hit shake timer
  };
}

/** Roll the enemy's next intent from its pattern and return it. */
export function rollIntent(enemy) {
  const def = ENEMIES[enemy.id];
  const intent = { ...def.pattern[enemy.patternIndex % def.pattern.length] };
  enemy.patternIndex += 1;
  // Strength grows the attack's damage; Weak shrinks it. The intent shows the real number.
  if (intent.kind === 'attack' || intent.kind === 'big') {
    let dmg = intent.dmg + enemy.strength;
    if (enemy.weak > 0) dmg = Math.max(0, Math.floor(dmg * 0.75));
    intent.dmg = dmg;
  }
  enemy.intent = intent;
  return intent;
}

/** Human words for an intent, shown under the enemy and in the tooltip. */
export function intentText(intent) {
  if (!intent) return '';
  switch (intent.kind) {
    case 'attack': return `Attacks for ${intent.dmg}`;
    case 'big': return `Heavy attack for ${intent.dmg}!`;
    case 'block': return `Gains ${intent.block} Block`;
    case 'buff': return `Gains ${intent.str} Strength`;
    case 'debuff':
      if (intent.weak) return `Applies ${intent.weak} Weak`;
      if (intent.vuln) return `Applies ${intent.vuln} Vulnerable`;
      return 'Curses you';
    default: return '';
  }
}

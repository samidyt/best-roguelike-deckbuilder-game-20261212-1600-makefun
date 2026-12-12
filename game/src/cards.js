// The card pool. A card definition is data; a card instance in a deck is
// { uid, id, upgraded }. Numbers here are the base values; upgraded cards add the
// bonus shown in `upgradedText`. Effects are resolved in combat.js from these fields.
//
// Types: attack (needs a target), skill (self), power (a lasting effect for the fight).
// target: 'enemy' | 'all' | 'self'

export const CARDS = {
  // ---- starter attacks ----
  strike:   { name: 'Strike',      cost: 1, type: 'attack', target: 'enemy', dmg: 6,  up: { dmg: 3 },  text: 'Deal 6 damage.' },
  ember:    { name: 'Ember Slash', cost: 2, type: 'attack', target: 'enemy', dmg: 9,  burn: 2, up: { dmg: 4, burn: 1 }, text: 'Deal 9 damage. Apply 2 Burn.' },
  jab:      { name: 'Quick Jab',   cost: 0, type: 'attack', target: 'enemy', dmg: 3,  up: { dmg: 2 },  text: 'Deal 3 damage.' },
  // ---- heavier attacks ----
  heavy:    { name: 'Heavy Blow',  cost: 2, type: 'attack', target: 'enemy', dmg: 13, up: { dmg: 5 },  text: 'Deal 13 damage.' },
  double:   { name: 'Twin Cuts',   cost: 1, type: 'attack', target: 'enemy', dmg: 3,  hits: 2, up: { dmg: 2 }, text: 'Deal 3 damage twice.' },
  cleave:   { name: 'Cleave',      cost: 2, type: 'attack', target: 'all',   dmg: 6,  up: { dmg: 3 },  text: 'Deal 6 damage to ALL enemies.' },
  leech:    { name: 'Leech Bite',  cost: 1, type: 'attack', target: 'enemy', dmg: 4,  heal: 4, up: { dmg: 2, heal: 2 }, text: 'Deal 4 damage. Heal 4 HP.' },
  fireball: { name: 'Fireball',    cost: 2, type: 'attack', target: 'enemy', dmg: 10, burn: 3, up: { dmg: 4, burn: 1 }, text: 'Deal 10 damage. Apply 3 Burn.' },
  frost:    { name: 'Frostbite',   cost: 1, type: 'attack', target: 'enemy', dmg: 4,  weak: 2, up: { dmg: 3, weak: 1 }, text: 'Deal 4 damage. Apply 2 Weak.' },
  pierce:   { name: 'Pierce',      cost: 1, type: 'attack', target: 'enemy', dmg: 8,  up: { dmg: 4 },  text: 'Deal 8 damage.' },
  rend:     { name: 'Rend',        cost: 1, type: 'attack', target: 'enemy', dmg: 5,  vuln: 2, up: { dmg: 3, vuln: 1 }, text: 'Deal 5 damage. Apply 2 Vulnerable.' },
  // ---- skills ----
  guard:    { name: 'Guard',       cost: 1, type: 'skill',  target: 'self', block: 5,  up: { block: 3 }, text: 'Gain 5 Block.' },
  wall:     { name: 'Iron Wall',   cost: 2, type: 'skill',  target: 'self', block: 13, up: { block: 5 }, text: 'Gain 13 Block.' },
  dodge:    { name: 'Sidestep',    cost: 0, type: 'skill',  target: 'self', block: 3,  draw: 1, up: { block: 2, draw: 1 }, text: 'Gain 3 Block. Draw 1 card.' },
  focus:    { name: 'Focus',       cost: 0, type: 'skill',  target: 'self', draw: 2,  up: { draw: 1 },  text: 'Draw 2 cards.' },
  surge:    { name: 'Surge',       cost: 0, type: 'skill',  target: 'self', energy: 2, up: { energy: 1 }, text: 'Gain 2 Energy.' },
  meditate: { name: 'Meditate',    cost: 1, type: 'skill',  target: 'self', draw: 2, heal: 3, up: { draw: 1, heal: 3 }, text: 'Draw 2 cards. Heal 3 HP.' },
  weaken:   { name: 'Cripple',     cost: 1, type: 'skill',  target: 'enemy', weak: 3, up: { weak: 2 }, text: 'Apply 3 Weak to an enemy.' },
  shatter:  { name: 'Shatter',     cost: 1, type: 'skill',  target: 'enemy', vuln: 3, up: { vuln: 2 }, text: 'Apply 3 Vulnerable to an enemy.' },
  // ---- powers ----
  emberheart: { name: 'Emberheart', cost: 2, type: 'power', target: 'self', power: 'emberheart', up: { cost: 1 }, text: 'At the start of your turn, gain 1 Energy.' },
  sharpen:  { name: 'Sharpen',     cost: 1, type: 'power', target: 'self', power: 'sharpen', strength: 2, up: { strength: 2 }, text: 'Gain 2 Strength.' },
  ward:     { name: 'Stone Ward',  cost: 1, type: 'power', target: 'self', power: 'ward', wardBlock: 4, up: { wardBlock: 3 }, text: 'At the start of your turn, gain 4 Block.' },
};

/** Card ids offered as combat rewards (starter cards are not re-offered). */
export const REWARD_POOL = [
  'heavy', 'double', 'cleave', 'leech', 'fireball', 'frost', 'pierce', 'rend',
  'wall', 'dodge', 'focus', 'surge', 'meditate', 'weaken', 'shatter',
  'emberheart', 'sharpen', 'ward', 'ember', 'jab',
];

/** The deck a new run starts with. */
export function starterDeck() {
  const ids = ['strike', 'strike', 'strike', 'strike', 'strike',
    'guard', 'guard', 'guard', 'guard', 'ember'];
  return ids.map((id, i) => ({ uid: `c${i}`, id, upgraded: false }));
}

let uidCounter = 1000;
/** Make a fresh card instance (a reward pick, a shop buy). */
export function makeCard(id) {
  return { uid: `c${uidCounter++}`, id, upgraded: false };
}

/** The definition of a card instance. */
export function defOf(card) {
  return CARDS[card.id];
}

/** Effective numbers for a card instance (upgraded values applied). */
export function statsOf(card) {
  const d = CARDS[card.id];
  const up = card.upgraded ? d.up ?? {} : {};
  const get = (k) => (d[k] ?? 0) + (up[k] ?? 0);
  return {
    name: d.name + (card.upgraded ? '+' : ''),
    cost: up.cost !== undefined ? up.cost : d.cost,
    type: d.type,
    target: d.target,
    dmg: get('dmg'),
    block: get('block'),
    draw: get('draw'),
    energy: get('energy'),
    heal: get('heal'),
    burn: get('burn'),
    weak: get('weak'),
    vuln: get('vuln'),
    hits: d.hits ?? 1,
    strength: get('strength'),
    wardBlock: get('wardBlock'),
    power: d.power ?? null,
  };
}

/** The rules text shown on the card, with upgraded numbers in place. */
export function textOf(card) {
  const d = CARDS[card.id];
  const s = statsOf(card);
  const bits = [];
  if (s.dmg) bits.push(`Deal ${s.dmg} damage${s.hits > 1 ? ` ${s.hits} times` : ''}${s.target === 'all' ? ' to ALL enemies' : ''}.`);
  if (s.block) bits.push(`Gain ${s.block} Block.`);
  if (s.draw) bits.push(`Draw ${s.draw} card${s.draw > 1 ? 's' : ''}.`);
  if (s.energy) bits.push(`Gain ${s.energy} Energy.`);
  if (s.heal) bits.push(`Heal ${s.heal} HP.`);
  if (s.burn) bits.push(`Apply ${s.burn} Burn.`);
  if (s.weak) bits.push(`Apply ${s.weak} Weak.`);
  if (s.vuln) bits.push(`Apply ${s.vuln} Vulnerable.`);
  if (s.power === 'emberheart') bits.push('At the start of your turn, gain 1 Energy.');
  if (s.power === 'sharpen') bits.push(`Gain ${s.strength} Strength.`);
  if (s.power === 'ward') bits.push(`At the start of your turn, gain ${s.wardBlock} Block.`);
  return bits.join(' ') || d.text;
}

/** Colour band for a card by type, used by the renderer. */
export function typeColor(type) {
  if (type === 'attack') return '#c33d12';
  if (type === 'skill') return '#2f6db3';
  return '#7a4fb3'; // power
}

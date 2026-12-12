// The map: a branching road of rooms from the delve's mouth to the Hollow King.
// Rows run top to bottom; each row holds up to 3 nodes and each node links to 1–2
// nodes in the next row. A run ends when the boss node is cleared.
//
// Node types: combat, elite, rest, event, treasure, boss.
// Row layout (0-based): 0 combat · 1 combat · 2 combat/event · 3 elite · 4 rest ·
// 5 combat · 6 event/treasure · 7 elite · 8 rest · 9 combat · 10 boss.

import { MAP } from './config.js';

const ROW_TYPES = [
  ['combat', 'combat', 'combat'],
  ['combat', 'combat', 'event'],
  ['combat', 'event', 'combat'],
  ['elite', 'combat', 'elite'],
  ['rest', 'rest', 'rest'],
  ['combat', 'combat', 'combat'],
  ['event', 'treasure', 'combat'],
  ['elite', 'combat', 'elite'],
  ['rest', 'rest', 'rest'],
  ['combat', 'combat', 'combat'],
];

/** Generate a fresh map with the run's RNG. */
export function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < MAP.rows; r++) {
    const nodes = [];
    for (let c = 0; c < MAP.nodesPerRow; c++) {
      nodes.push({
        id: `r${r}c${c}`,
        row: r,
        col: c,
        type: ROW_TYPES[r][c],
        next: [],      // ids of nodes in the next row this one reaches
        cleared: false,
        current: false,
        available: false,
      });
    }
    rows.push(nodes);
  }
  // Link each node to one or two neighbours in the next row (never a dead end:
  // every node in a row is reachable from at least one node above it).
  for (let r = 0; r < MAP.rows - 1; r++) {
    for (const node of rows[r]) {
      const reach = [node.col - 1, node.col, node.col + 1]
        .filter((c) => c >= 0 && c < MAP.nodesPerRow);
      const picks = rng.shuffle(reach).slice(0, rng.chance(0.55) ? 2 : 1);
      node.next = picks.map((c) => rows[r + 1][c].id);
    }
    // Guarantee reachability: any node with no incoming link gets one from above.
    for (const node of rows[r + 1]) {
      const incoming = rows[r].some((n) => n.next.includes(node.id));
      if (!incoming) {
        const above = rng.pick(rows[r]);
        if (!above.next.includes(node.id)) above.next.push(node.id);
      }
    }
  }
  // The boss row: a single node every last-row node reaches.
  const boss = {
    id: 'boss', row: MAP.bossRow, col: 1, type: 'boss',
    next: [], cleared: false, current: false, available: false,
  };
  for (const node of rows[MAP.rows - 1]) node.next = ['boss'];
  rows.push([boss]);
  return { rows, bossId: 'boss' };
}

/** Find a node by id. */
export function findNode(map, id) {
  for (const row of map.rows) {
    const node = row.find((n) => n.id === id);
    if (node) return node;
  }
  return null;
}

/** The nodes the player may enter right now (the row-0 nodes at run start, then the
 *  `next` links of the node just cleared). */
export function availableNodes(map) {
  const out = [];
  for (const row of map.rows) {
    for (const node of row) if (node.available && !node.cleared) out.push(node);
  }
  return out;
}

/** Mark a node as the player's current position. */
export function enterNode(map, id) {
  for (const row of map.rows) {
    for (const node of row) node.current = node.id === id;
  }
}

/** After a node is cleared, open its links and close the rest of its row. */
export function clearNode(map, id) {
  const node = findNode(map, id);
  if (!node) return;
  node.cleared = true;
  node.current = false;
  node.available = false;
  for (const nextId of node.next) {
    const next = findNode(map, nextId);
    if (next) next.available = true;
  }
}

// Ember Arcana — the branching climb up the Cinder Spire.
// Seven floors of rooms plus the boss floor at the top. Each floor holds 2-3 nodes;
// every node links to one or two nodes on the floor above, so the road ahead is
// always visible and the player always chooses their own path. Node types:
// combat, elite (harder fight, richer gold), rest (heal), treasure (pick a relic).

import { MAP } from './config.js';

export const NODE_TYPES = ['combat', 'elite', 'rest', 'treasure', 'boss'];

/** A short label for a node type, shown on the map and in the legend. */
export function nodeLabel(type) {
  if (type === 'combat') return 'Fight';
  if (type === 'elite') return 'Elite';
  if (type === 'rest') return 'Rest';
  if (type === 'treasure') return 'Treasure';
  return 'Boss';
}

/** Pick a room type for a floor: rest and treasure are rarer, elites appear from floor 3. */
function rollType(random, floor) {
  if (floor === 1) return 'combat';
  const roll = random.next();
  if (floor >= 3 && roll < 0.16) return 'elite';
  if (roll < 0.32) return 'rest';
  if (roll < 0.46) return 'treasure';
  return 'combat';
}

/** Build the whole map for a run. `random` is the run's seeded generator. */
export function generateMap(random) {
  const floors = [];
  let idCounter = 0;
  for (let floor = 1; floor <= MAP.floors; floor += 1) {
    const count = floor === 1 ? 2 : random.range(MAP.minNodes, MAP.maxNodes);
    const nodes = [];
    for (let i = 0; i < count; i += 1) {
      // Floor 1 sits at the bottom; the climb rises toward the boss at the top.
      const t = MAP.bottomY - ((MAP.bottomY - MAP.topY) * (floor - 1)) / (MAP.floors - 1);
      const x = count === 1
        ? (MAP.leftX + MAP.rightX) / 2
        : MAP.leftX + ((MAP.rightX - MAP.leftX) * i) / (count - 1);
      nodes.push({
        id: idCounter, floor, x: Math.round(x), y: Math.round(t),
        type: rollType(random, floor), next: [], visited: false, available: false,
      });
      idCounter += 1;
    }
    floors.push(nodes);
  }
  // The boss floor: a single node at the top.
  const boss = {
    id: idCounter, floor: MAP.floors + 1, x: Math.round((MAP.leftX + MAP.rightX) / 2),
    y: Math.round(MAP.topY - 75), type: 'boss', next: [], visited: false, available: false,
  };
  floors.push([boss]);

  // Link each node to one or two nodes on the floor above (nearest first).
  for (let f = 0; f < floors.length - 1; f += 1) {
    for (const node of floors[f]) {
      const above = floors[f + 1].slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(above[0].id);
      if (above.length > 1 && random.chance(0.55)) node.next.push(above[1].id);
    }
  }
  // Every node above floor 1 must be reachable from below.
  for (let f = 1; f < floors.length; f += 1) {
    for (const node of floors[f]) {
      const reachable = floors[f - 1].some((below) => below.next.includes(node.id));
      if (!reachable) {
        const nearest = floors[f - 1].slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0];
        nearest.next.push(node.id);
      }
    }
  }
  return { floors, currentId: null, started: false };
}

/** All nodes in one flat list, floor order. */
export function allNodes(map) {
  return map.floors.flat();
}

/** Find a node by id. */
export function findNode(map, id) {
  return allNodes(map).find((node) => node.id === id);
}

/** Mark the nodes the player may travel to next: the first floor at the start,
 *  otherwise the outgoing links of the node they stand on. */
export function markAvailable(map) {
  for (const node of allNodes(map)) node.available = false;
  if (!map.started) {
    for (const node of map.floors[0]) node.available = true;
    return;
  }
  const current = findNode(map, map.currentId);
  if (!current) return;
  for (const nextId of current.next) {
    const node = findNode(map, nextId);
    if (node) node.available = true;
  }
}

/** Step onto a node (it must be available); returns the node stepped onto. */
export function travelTo(map, id) {
  const node = findNode(map, id);
  if (!node || !node.available) return null;
  node.visited = true;
  map.currentId = id;
  map.started = true;
  markAvailable(map);
  return node;
}

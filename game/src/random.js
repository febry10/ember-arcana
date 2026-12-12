// Ember Arcana — deterministic seeded random numbers (mulberry32).
// Every run, map, draw and enemy choice comes from one of these, so ?seed=N
// reproduces the exact same run, map and screenshot scenes.

/** Turn a seed string or number into a 32-bit unsigned integer. */
export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  const text = String(seed);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small fast seeded generator: next() in [0,1), int(n) in [0,n), pick, shuffle. */
export function createRandom(seed) {
  let state = hashSeed(seed);
  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function int(n) {
    return Math.floor(next() * n);
  }
  function range(min, max) {
    return min + int(max - min + 1);
  }
  function pick(array) {
    return array[int(array.length)];
  }
  function shuffle(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = int(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }
  function chance(p) {
    return next() < p;
  }
  return { next, int, range, pick, shuffle, chance };
}

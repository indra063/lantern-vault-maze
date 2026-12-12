// A tiny seeded random source (mulberry32). Seeding matters: a vault must
// be reproducible from its seed so screenshot scenes and replays match,
// and a fresh run still gets a fresh maze from a fresh seed.

export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** Integer in [0, bound). */
    int(bound) { return Math.floor(next() * bound); },
    /** One element of a non-empty list. */
    pick(list) { return list[Math.floor(next() * list.length)]; },
    /** In-place Fisher-Yates, returns the list. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    },
  };
}

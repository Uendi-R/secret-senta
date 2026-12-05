/**
 * Secret Santa draw — pure logic, no DOM.
 *
 * buildDraw() is only run once, by tools/make-letters.mjs, with a random seed
 * that is thrown away afterwards. The site itself only ships locked letters
 * (js/letters.js), so the pairs can't be recomputed from the source.
 */

export const FRIENDS = Object.freeze(["Uendi", "Arjana", "Alisa", "Estela", "Megi", "Ejona"]);

/** String -> 32-bit seed (xmur3-style hash). */
const hashString = (str) => {
  let h = 1779033703 ^ str.length;
  for (const ch of str) {
    h = Math.imul(h ^ ch.codePointAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Seeded PRNG (mulberry32): returns floats in [0, 1). */
const seededRandom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
};

/**
 * Secret Santa rules via Sattolo's algorithm. The result is ONE cycle through
 * everybody, so:
 *   - nobody draws themselves,
 *   - every name is drawn exactly once (no duplicates),
 *   - everybody gives exactly one gift and receives exactly one.
 * @returns {Map<string, string>} giver -> recipient
 */
export const buildDraw = (friends, seed) => {
  const rand = seededRandom(hashString(`${seed}|${friends.join("|")}`));
  const perm = friends.map((_, i) => i);
  for (let i = perm.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * i); // j < i — this is what makes it Sattolo
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  return new Map(friends.map((giver, i) => [giver, friends[perm[i]]]));
};

/** "  Saint méGI " -> "megi" */
export const normalizeName = (str) =>
  String(str)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(?:saint|st\.?)\s+/, "");

/** Canonical spelling from the list, or null. */
export const findFriend = (input, friends = FRIENDS) => {
  const wanted = normalizeName(input);
  if (!wanted) return null;
  return friends.find((f) => normalizeName(f) === wanted) ?? null;
};

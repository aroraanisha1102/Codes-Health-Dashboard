/** Deterministic random helpers. Same seed → same dataset on every load. */

export type Rng = () => number;

/** mulberry32: small, fast, good-enough PRNG for mock data. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeTools(rng: Rng) {
  const normal = (mean = 0, sd = 1) => {
    const u = Math.max(rng(), 1e-12);
    const v = rng();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return {
    rand: rng,
    normal,
    /** log-normal with a given median and log-sd */
    lognormal: (median: number, sigma: number) => median * Math.exp(normal(0, sigma)),
    int: (min: number, max: number) => min + Math.floor(rng() * (max - min + 1)),
    chance: (p: number) => rng() < p,
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)],
    weighted: <T,>(items: readonly T[], weights: readonly number[]): T => {
      const total = weights.reduce((s, w) => s + w, 0);
      let x = rng() * total;
      for (let i = 0; i < items.length; i++) {
        x -= weights[i];
        if (x <= 0) return items[i];
      }
      return items[items.length - 1];
    },
    /** round with random fractional rounding so averages stay unbiased */
    sround: (x: number) => {
      const f = Math.floor(x);
      return f + (rng() < x - f ? 1 : 0);
    },
  };
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const pad = (n: number, width: number) => String(n).padStart(width, "0");

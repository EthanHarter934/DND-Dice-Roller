export type Rng = (sides: number) => number;

const forced: number[] = [];

/** Dev/testing only: set the exact faces the next rolls will produce (replaces any queue). */
export function forceRolls(values: number[]): void {
  forced.splice(0, forced.length, ...values);
}

/** Uniform integer in [1, sides] from the OS CSPRNG, without modulo bias. */
export const secureRandomInt: Rng = (sides) => {
  if (forced.length) return Math.min(Math.max(1, forced.shift()!), sides);
  const range = 2 ** 32;
  const limit = range - (range % sides);
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return (buf[0] % sides) + 1;
};

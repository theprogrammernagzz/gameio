// Deterministic pseudo-random generator (Lehmer / MINSTD).
// Shared across modules so the city, traffic and goals are reproducible.

let seed = 20260618;

export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const rrange = (a, b) => a + (b - a) * rnd();
export const pick = (arr) => arr[(rnd() * arr.length) | 0];

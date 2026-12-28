/** Money is always integer piastres. This is the only place that rounds. */
export type Piastres = number;

export function assertMoney(value: number, label = "amount"): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative integer of piastres, got ${value}`);
  }
}

/** Share of an amount in basis points, rounded half up. Exact for any safe integer. */
export function bps(amount: Piastres, basisPoints: number): Piastres {
  assertMoney(amount);
  assertMoney(basisPoints, "basisPoints");
  return Number((BigInt(amount) * BigInt(basisPoints) + 5000n) / 10000n);
}

/** Split `total` across weights so the parts always add up to it (largest remainder). */
export function allocate(total: Piastres, weights: readonly number[]): Piastres[] {
  assertMoney(total);
  weights.forEach((w) => assertMoney(w, "weight"));
  const sum = weights.reduce((a, b) => a + BigInt(b), 0n);
  if (sum === 0n) {
    if (total === 0) return weights.map(() => 0);
    throw new RangeError("cannot allocate across zero weights");
  }
  const t = BigInt(total);
  const parts = weights.map((w, i) => ({
    i,
    base: (t * BigInt(w)) / sum,
    rem: (t * BigInt(w)) % sum,
  }));
  let left = Number(t - parts.reduce((a, p) => a + p.base, 0n));
  const out = parts.map((p) => Number(p.base));
  for (const p of [...parts].sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1))) {
    if (left-- <= 0) break;
    out[p.i]! += 1;
  }
  return out;
}

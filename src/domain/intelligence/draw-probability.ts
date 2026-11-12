function combinationsThrough(total: number, limit: number) {
  const values = [1n];
  for (let i = 1; i <= Math.min(total, limit); i++) {
    values.push(values[i - 1] * BigInt(total - i + 1) / BigInt(i));
  }
  return values;
}

export function probabilityRatio(numerator: bigint, denominator: bigint) {
  const precision = 10n ** 15n;
  return Number((numerator * precision + denominator / 2n) / denominator) / Number(precision);
}

export function drawProbabilitySeries(total: number, groups: readonly number[], requestedDraws: number) {
  const desired = groups.reduce((sum, copies) => sum + copies, 0);
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(requestedDraws) ||
    requestedDraws < 0 || groups.some(count => !Number.isSafeInteger(count) || count < 1) || desired > total) {
    throw new RangeError("Invalid deck, selected copies or number of draws.");
  }
  const limit = Math.min(total, requestedDraws);
  const hands = combinationsThrough(total, limit);
  const other = combinationsThrough(total - desired, limit);

  // Multiply the choice counts for each selected identity, omitting the zero-copy term.
  let combo = groups.length <= limit ? [1n] : [];
  for (const [index, copies] of groups.entries()) {
    if (!combo.length) break;
    const choices = combinationsThrough(copies, limit);
    const next = Array<bigint>(Math.min(limit + 1, combo.length + choices.length - 1)).fill(0n);
    for (let k = 1; k < choices.length; k++) {
      for (let drawn = index; drawn < combo.length && drawn + k <= limit; drawn++) {
        next[drawn + k] += combo[drawn] * choices[k];
      }
    }
    combo = next;
  }
  return hands.map((denominator, draws) => {
    const none = other[draws] ?? 0n;
    let all = 0n;
    for (let taken = groups.length; taken <= draws && taken < combo.length; taken++) {
      all += combo[taken] * (other[draws - taken] ?? 0n);
    }
    return { draws, denominator, none, any: denominator - none, all };
  });
}

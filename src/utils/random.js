import { randomInt } from 'node:crypto';

export const cryptoRoll = (max) => randomInt(max);

export function rollBetween(min, max, roll = cryptoRoll) {
  return min + roll(max - min + 1);
}

export function pickWeighted(entries, roll = cryptoRoll) {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let point = roll(total);
  for (const entry of entries) {
    if (point < entry.weight) return entry;
    point -= entry.weight;
  }
  return entries[entries.length - 1];
}

export function pickOne(items, roll = cryptoRoll) {
  return items[roll(items.length)];
}

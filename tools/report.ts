/** Helpers for printing measurements. */
import type { Tally } from '../src/types/index.ts';

export function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

export function average(values: number[]) {
  return values.length > 0 ? sum(values) / values.length : 0;
}

export function percent(share: number) {
  return `${Math.round(share * 100)}%`;
}

/** The share of a list for which something holds, such as "40%". Empty for an empty list. */
export function shareOf<T>(items: T[], condition: (item: T) => boolean) {
  return items.length > 0 ? percent(items.filter(condition).length / items.length) : '';
}

export function addTallies(tallies: Tally[]) {
  const total: Tally = {};
  for (const [name, amount] of tallies.flatMap((tally) => Object.entries(tally))) {
    total[name] = (total[name] ?? 0) + amount;
  }
  return total;
}

/** The biggest parts of a tally, such as "bolt 60%, bells 40%". */
export function describeTally(tally: Tally, count: number) {
  const total = sum(Object.values(tally));
  return Object.entries(tally)
    .sort(([, first], [, second]) => second - first)
    .slice(0, count)
    .map(([name, amount]) => `${name} ${percent(amount / total)}`)
    .join(', ');
}

/** A table for the terminal. Its rows are objects with the same keys, which become the header. */
export function formatTable(rows: Record<string, string | number>[]) {
  if (rows.length === 0) {
    return '  nothing to show';
  }
  const header = Object.keys(rows[0]);
  const lines = [header, ...rows.map((row) => header.map((key) => String(row[key])))];
  const widths = header.map((_, column) => Math.max(...lines.map((line) => line[column].length)));
  return lines
    .map((line) => `  ${line.map((cell, column) => cell.padEnd(widths[column])).join('  ')}`)
    .map((line) => line.trimEnd())
    .join('\n');
}

/**
 * Pure sequencing math — no network, no React — so it can be tested on its own.
 *
 * Problem: given a travel-time matrix between N stops, find the visiting order
 * with the smallest total time, where stop 0 is the fixed starting point and
 * the truck does NOT have to come back (an "open path").
 *
 * - Up to EXACT_LIMIT movable stops we try every possible order (done smartly
 *   with Held-Karp dynamic programming, which gives the same answer as testing
 *   a,b,c then a,c,b then ... but without the factorial blow-up).
 * - Beyond that we fall back to nearest-neighbour + 2-opt, which is very close
 *   to optimal in practice and stays instant even for 40+ stops.
 */

export const EXACT_LIMIT = 12;

/** Total time of visiting `order` (indices into the matrix) in sequence. */
export function pathCost(matrix: number[][], order: number[]): number {
  let total = 0;
  for (let i = 0; i < order.length - 1; i++) total += matrix[order[i]][order[i + 1]];
  return total;
}

/** Returns the best visiting order as matrix indices, always beginning with index 0. */
export function solveOpenPath(matrix: number[][]): { order: number[]; exact: boolean } {
  const n = matrix.length;
  if (n <= 2) return { order: Array.from({ length: n }, (_, i) => i), exact: true };
  return n - 1 <= EXACT_LIMIT ? { order: heldKarp(matrix), exact: true } : { order: heuristic(matrix), exact: false };
}

function heldKarp(matrix: number[][]): number[] {
  const m = matrix.length - 1; // movable stops are matrix indices 1..m
  const full = (1 << m) - 1;
  const dp: Float64Array[] = Array.from({ length: 1 << m }, () => new Float64Array(m).fill(Infinity));
  const parent: Int8Array[] = Array.from({ length: 1 << m }, () => new Int8Array(m).fill(-1));

  for (let j = 0; j < m; j++) dp[1 << j][j] = matrix[0][j + 1];

  for (let mask = 1; mask <= full; mask++) {
    for (let last = 0; last < m; last++) {
      if (!(mask & (1 << last))) continue;
      const base = dp[mask][last];
      if (base === Infinity) continue;
      for (let next = 0; next < m; next++) {
        if (mask & (1 << next)) continue;
        const nextMask = mask | (1 << next);
        const cost = base + matrix[last + 1][next + 1];
        if (cost < dp[nextMask][next]) {
          dp[nextMask][next] = cost;
          parent[nextMask][next] = last;
        }
      }
    }
  }

  let bestLast = 0;
  for (let j = 1; j < m; j++) if (dp[full][j] < dp[full][bestLast]) bestLast = j;

  const reversed: number[] = [];
  let mask = full;
  let cur = bestLast;
  while (cur !== -1) {
    reversed.push(cur + 1);
    const prev = parent[mask][cur];
    mask &= ~(1 << cur);
    cur = prev;
  }
  return [0, ...reversed.reverse()];
}

function heuristic(matrix: number[][]): number[] {
  const n = matrix.length;
  const visited = new Array(n).fill(false);
  visited[0] = true;
  let order = [0];
  for (let step = 1; step < n; step++) {
    const from = order[order.length - 1];
    let best = -1;
    for (let j = 1; j < n; j++) {
      if (!visited[j] && (best === -1 || matrix[from][j] < matrix[from][best])) best = j;
    }
    visited[best] = true;
    order.push(best);
  }

  // 2-opt on the open path (position 0 stays put).
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let k = i + 1; k < n; k++) {
        const candidate = [...order.slice(0, i), ...order.slice(i, k + 1).reverse(), ...order.slice(k + 1)];
        if (pathCost(matrix, candidate) < pathCost(matrix, order) - 1e-9) {
          order = candidate;
          improved = true;
        }
      }
    }
  }
  return order;
}

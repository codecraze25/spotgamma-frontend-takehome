import type { CellId } from '../types/spreadsheet';

/**
 * Detect whether adding edges `from -> each dep` would create a cycle.
 * `dependsOn` maps each cell to the set of cells it currently depends on.
 *
 * Returns true if a cycle would be introduced.
 */
export function wouldCreateCycle(
  from: CellId,
  newDeps: CellId[],
  dependsOn: Map<CellId, Set<CellId>>,
): boolean {
  // DFS: starting from each new dep, can we reach `from`?
  const visited = new Set<CellId>();

  function dfs(id: CellId): boolean {
    if (id === from) return true;
    if (visited.has(id)) return false;
    visited.add(id);
    const deps = dependsOn.get(id);
    if (!deps) return false;
    for (const dep of deps) {
      if (dfs(dep)) return true;
    }
    return false;
  }

  for (const dep of newDeps) {
    visited.clear();
    if (dfs(dep)) return true;
  }
  return false;
}

/**
 * Return cells that transitively depend on `changedId` (i.e. are downstream of it),
 * in topological order (dependencies before dependents).
 *
 * `dependents` maps each cell to the set of cells that depend on it.
 * `dependsOn`  maps each cell to the set of cells it depends on.
 */
export function getAffectedInOrder(
  changedId: CellId,
  dependents: Map<CellId, Set<CellId>>,
  dependsOn: Map<CellId, Set<CellId>>,
): CellId[] {
  // Collect all affected cells via BFS
  const affected = new Set<CellId>();
  const queue: CellId[] = [changedId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const deps = dependents.get(id);
    if (!deps) continue;
    for (const d of deps) {
      if (!affected.has(d)) {
        affected.add(d);
        queue.push(d);
      }
    }
  }

  // Topological sort of affected cells only
  const sorted: CellId[] = [];
  const seen = new Set<CellId>();

  function visit(id: CellId) {
    if (seen.has(id)) return;
    seen.add(id);
    const deps = dependsOn.get(id);
    if (deps) {
      for (const dep of deps) {
        if (affected.has(dep)) visit(dep);
      }
    }
    sorted.push(id);
  }

  for (const id of affected) visit(id);
  return sorted;
}

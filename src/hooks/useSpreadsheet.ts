import { useReducer, useCallback } from 'react';
import type { CellId, CellState, GridState } from '../types/spreadsheet';
import { COLUMNS, ROW_NUMBERS } from '../engine/cellId';
import { parseFormula, extractDeps } from '../engine/parseFormula';
import { evaluateAST } from '../engine/evaluate';
import { wouldCreateCycle, getAffectedInOrder } from '../engine/graph';

// ---- initial state ----
function makeInitialState(): GridState {
  const state: GridState = new Map();
  for (const col of COLUMNS) {
    for (const row of ROW_NUMBERS) {
      const id: CellId = `${col}${row}`;
      state.set(id, { raw: '', value: '', error: null, deps: [] });
    }
  }
  return state;
}

// ---- helpers ----
function evaluate(
  raw: string,
  getCell: (id: CellId) => CellState | undefined,
): Pick<CellState, 'value' | 'error'> {
  if (!raw.startsWith('=')) {
    const n = parseFloat(raw);
    return { value: isNaN(n) ? raw : n, error: null };
  }
  try {
    const ast = parseFormula(raw);
    const value = evaluateAST(ast, getCell);
    return { value, error: null };
  } catch {
    return { value: '#ERROR', error: 'ERROR' };
  }
}

// ---- reducer ----
function reducer(state: GridState, action: { type: 'SET_RAW'; id: CellId; raw: string }): GridState {
  const { id, raw } = action;

  // Build dependency index for cycle detection
  const dependsOn = new Map<CellId, Set<CellId>>();
  for (const [cellId, cell] of state) {
    dependsOn.set(cellId, new Set(cell.deps));
  }

  // Parse new deps
  let newDeps: CellId[] = [];
  if (raw.startsWith('=')) {
    try {
      const ast = parseFormula(raw);
      newDeps = extractDeps(ast);
    } catch {
      // Invalid formula — will show #ERROR; no deps
    }
  }

  // Cycle check
  if (newDeps.length > 0 && wouldCreateCycle(id, newDeps, dependsOn)) {
    const next = new Map(state);
    next.set(id, {
      ...state.get(id)!,
      raw,
      value: '#CYCLE!',
      error: 'CYCLE',
      deps: [],
    });
    return next;
  }

  // Build dependents index (reverse of dependsOn)
  const dependents = new Map<CellId, Set<CellId>>();
  for (const [cellId, cell] of state) {
    for (const dep of cell.deps) {
      if (!dependents.has(dep)) dependents.set(dep, new Set());
      dependents.get(dep)!.add(cellId);
    }
  }

  // Commit new raw + deps
  const next = new Map(state);
  const getCell = (cid: CellId) => next.get(cid);

  // Remove old deps for `id` from dependents
  for (const oldDep of (state.get(id)?.deps ?? [])) {
    dependents.get(oldDep)?.delete(id);
  }

  // Update the edited cell first
  const evaled = evaluate(raw, getCell);
  next.set(id, { raw, deps: newDeps, ...evaled });

  // Add new deps to dependents
  for (const dep of newDeps) {
    if (!dependents.has(dep)) dependents.set(dep, new Set());
    dependents.get(dep)!.add(id);
  }

  // Update dependsOn for the edited cell
  dependsOn.set(id, new Set(newDeps));

  // Recalculate all affected downstream cells in topological order
  const affected = getAffectedInOrder(id, dependents, dependsOn);
  for (const affId of affected) {
    const cell = next.get(affId);
    if (!cell) continue;
    const result = evaluate(cell.raw, getCell);
    next.set(affId, { ...cell, ...result });
  }

  return next;
}

// ---- public hook ----
export function useSpreadsheet() {
  const [state, dispatch] = useReducer(reducer, undefined, makeInitialState);

  const setRaw = useCallback((id: CellId, raw: string) => {
    dispatch({ type: 'SET_RAW', id, raw });
  }, []);

  return { state, setRaw };
}

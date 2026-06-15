import type { ASTNode } from './parseFormula';
import type { CellId, CellState } from '../types/spreadsheet';

const SUPPORTED_FNS: Record<string, (vals: number[]) => number> = {
  SUM: (vals) => vals.reduce((a, b) => a + b, 0),
  AVG: (vals) => vals.length === 0 ? 0 : vals.reduce((a, b) => a + b, 0) / vals.length,
  MIN: (vals) => vals.length === 0 ? 0 : Math.min(...vals),
  MAX: (vals) => vals.length === 0 ? 0 : Math.max(...vals),
};

/**
 * Evaluates an AST against the current cell states.
 * Returns a number on success.
 * Throws a string describing the error on failure.
 */
export function evaluateAST(
  node: ASTNode,
  getCell: (id: CellId) => CellState | undefined,
): number {
  switch (node.kind) {
    case 'number':
      return node.value;

    case 'cellRef': {
      const cell = getCell(node.id);
      if (!cell) return 0;
      if (cell.error) throw `#REF ${node.id} has error ${cell.error}`;
      if (typeof cell.value === 'number') return cell.value;
      const n = parseFloat(cell.value);
      return isNaN(n) ? 0 : n;
    }

    case 'range': {
      // Ranges are only valid inside function arguments; if evaluated directly treat as SUM
      const vals = node.ids.map(id => {
        const cell = getCell(id);
        if (!cell) return 0;
        if (cell.error) throw `#REF ${id} has error ${cell.error}`;
        if (typeof cell.value === 'number') return cell.value;
        const n = parseFloat(cell.value);
        return isNaN(n) ? 0 : n;
      });
      return vals.reduce((a, b) => a + b, 0);
    }

    case 'binop': {
      const l = evaluateAST(node.left, getCell);
      const r = evaluateAST(node.right, getCell);
      if (node.op === '+') return l + r;
      if (node.op === '-') return l - r;
      if (node.op === '*') return l * r;
      if (node.op === '/') {
        if (r === 0) throw '#DIV/0!';
        return l / r;
      }
      throw `Unknown op ${node.op}`;
    }

    case 'unary':
      return -evaluateAST(node.operand, getCell);

    case 'fn': {
      const fn = SUPPORTED_FNS[node.name];
      if (!fn) throw `Unknown function ${node.name}`;
      const vals = node.args.map(arg => {
        if (arg.kind === 'range') {
          return arg.ids.map(id => {
            const cell = getCell(id);
            if (!cell) return 0;
            if (cell.error) throw `#REF ${id} has error ${cell.error}`;
            if (typeof cell.value === 'number') return cell.value;
            const n = parseFloat(cell.value);
            return isNaN(n) ? 0 : n;
          });
        }
        return [evaluateAST(arg, getCell)];
      }).flat();
      return fn(vals);
    }
  }
}

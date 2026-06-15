import type { CellId } from '../types/spreadsheet';

const COLS = 'ABCDEFGHIJ';
const ROWS = 10;

export const COLUMNS = COLS.split('');
export const ROW_NUMBERS: number[] = Array.from({ length: ROWS }, (_, i) => i + 1);

export function toCellId(col: number, row: number): CellId {
  return `${COLUMNS[col]}${row + 1}`;
}

export function parseCellId(id: string): { col: number; row: number } | null {
  const upper = id.trim().toUpperCase();
  const match = upper.match(/^([A-J])(\d+)$/);
  if (!match) return null;
  const col = COLS.indexOf(match[1]);
  const row = parseInt(match[2], 10) - 1;
  if (row < 0 || row >= ROWS) return null;
  return { col, row };
}

export function isValidCellId(id: string): boolean {
  return parseCellId(id) !== null;
}

/** Expand a range like "A1:A5" into individual cell IDs */
export function expandRange(from: string, to: string): CellId[] {
  const a = parseCellId(from);
  const b = parseCellId(to);
  if (!a || !b) return [];
  const colMin = Math.min(a.col, b.col);
  const colMax = Math.max(a.col, b.col);
  const rowMin = Math.min(a.row, b.row);
  const rowMax = Math.max(a.row, b.row);
  const ids: CellId[] = [];
  for (let c = colMin; c <= colMax; c++) {
    for (let r = rowMin; r <= rowMax; r++) {
      ids.push(toCellId(c, r));
    }
  }
  return ids;
}

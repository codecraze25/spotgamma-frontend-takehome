export type CellId = string; // e.g. "A1", "J10"

export type CellError = 'CYCLE' | 'ERROR';

export interface CellState {
  raw: string;
  value: number | string;
  error: CellError | null;
  deps: CellId[];
}

export type GridState = Map<CellId, CellState>;

export type SpreadsheetAction =
  | { type: 'SET_RAW'; id: CellId; raw: string }
  | { type: 'SET_CYCLE_ERROR'; id: CellId };

import { Fragment, useCallback } from 'react';
import type { CellId } from '../types/spreadsheet';
import { useSpreadsheet } from '../hooks/useSpreadsheet';
import { COLUMNS, ROW_NUMBERS } from '../engine/cellId';
import Cell from './Cell';

export default function Grid() {
  const { state, setRaw } = useSpreadsheet();

  const handleCommit = useCallback((id: CellId, raw: string) => {
    setRaw(id, raw);
  }, [setRaw]);

  return (
    <div className="grid-wrapper">
      {/* corner cell */}
      <div className="grid-corner" />

      {/* column headers A–J */}
      {COLUMNS.map(col => (
        <div key={col} className="grid-header grid-header--col">{col}</div>
      ))}

      {ROW_NUMBERS.map(row => (
        <Fragment key={row}>
          {/* row header */}
          <div className="grid-header grid-header--row">{row}</div>

          {/* cells in this row */}
          {COLUMNS.map(col => {
            const id: CellId = `${col}${row}`;
            const cell = state.get(id)!;
            return (
              <Cell
                key={id}
                id={id}
                cell={cell}
                onCommit={handleCommit}
              />
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}

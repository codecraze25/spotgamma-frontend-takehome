import React, { useState, useRef, useCallback, memo } from 'react';
import type { CellState, CellId } from '../types/spreadsheet';

interface CellProps {
  id: CellId;
  cell: CellState;
  onCommit: (id: CellId, raw: string) => void;
}

function Cell({ id, cell, onCommit }: CellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const displayValue = (() => {
    if (cell.error === 'CYCLE') return '#CYCLE!';
    if (cell.error === 'ERROR') return '#ERROR';
    if (cell.value === '' || cell.value === null) return '';
    return String(cell.value);
  })();

  const startEdit = useCallback(() => {
    setDraft(cell.raw);
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }, [cell.raw]);

  const commitEdit = useCallback(() => {
    setEditing(false);
    onCommit(id, draft);
  }, [id, draft, onCommit]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      commitEdit();
    }
    if (e.key === 'Escape') {
      setEditing(false);
      setDraft(cell.raw);
    }
  }, [commitEdit, cell.raw]);

  const cellClass = [
    'cell',
    cell.error === 'CYCLE' ? 'cell--cycle' : '',
    cell.error === 'ERROR' ? 'cell--error' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={cellClass} onDoubleClick={startEdit} onClick={editing ? undefined : startEdit}>
      {editing ? (
        <input
          ref={inputRef}
          className="cell__input"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={handleKeyDown}
          autoFocus
        />
      ) : (
        <span className="cell__display">{displayValue}</span>
      )}
    </div>
  );
}

export default memo(Cell);

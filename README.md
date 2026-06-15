# SpotGamma Frontend Take-Home

A live-calculating 10×10 spreadsheet grid built with React 18 + TypeScript + Vite.

## Features

- **10×10 CSS Grid** with column headers A–J and row headers 1–10
- **Formula evaluation** — any cell starting with `=` is evaluated as a formula
  - Arithmetic: `=A1 + B2 * 3`, `=(A1 + B1) / 2`
  - Cell references: `=A1`, `=J10`
  - Range functions: `=SUM(A1:A5)`, `=AVG(B1:B10)`, `=MIN(C1:C5)`, `=MAX(D1:D4)`
  - Unary minus: `=-A1`
- **Circular dependency detection** — typing `=B1` in A1 and `=A1` in B1 safely shows `#CYCLE!` without crashing
- **Instant recalculation** — changing a cell propagates updates to all dependent cells via topological sort
- **Error states** — `#ERROR` for invalid formulas / division by zero, `#CYCLE!` for circular refs

## Usage

Click any cell to start editing. Press **Enter** or **Tab** to commit, **Escape** to cancel.

Empty cells are treated as `0` in numeric formulas.

## Development

```bash
npm install
npm run dev        # http://localhost:5173/spotgamma-frontend-takehome/
npm run build      # production build → dist/
npm run deploy     # build + push to gh-pages
```

## Deploy

The app is deployed via `gh-pages` to:

```
https://<your-github-username>.github.io/spotgamma-frontend-takehome/
```

## Architecture

```
src/
  components/
    Grid.tsx           # 10x10 CSS Grid layout with headers
    Cell.tsx           # Individual editable cell (memo'd)
  engine/
    cellId.ts          # A1 ↔ {col, row} helpers, range expansion
    parseFormula.ts    # Recursive-descent parser → AST
    evaluate.ts        # AST evaluator
    graph.ts           # Cycle detection (DFS) + topological sort
  hooks/
    useSpreadsheet.ts  # useReducer state — commit, recalc, cycle guard
  types/
    spreadsheet.ts     # CellState, GridState, CellId types
```

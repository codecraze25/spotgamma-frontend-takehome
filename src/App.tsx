import Grid from './components/Grid';

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">SpotGamma Sheet</h1>
        <p className="app-subtitle">
          Click a cell to edit &middot; Use <code>=A1+B2</code> for formulas &middot;{' '}
          <code>=SUM(A1:A5)</code> for ranges
        </p>
      </header>
      <main className="app-main">
        <Grid />
      </main>
      <footer className="app-footer">
        <span className="legend legend--cycle">#CYCLE!</span> circular reference &nbsp;&nbsp;
        <span className="legend legend--error">#ERROR</span> invalid formula
      </footer>
    </div>
  );
}

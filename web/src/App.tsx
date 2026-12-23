import { ConfigPanel } from './components/ConfigPanel';
import { FlightCharts } from './components/FlightCharts';
import { LaunchList } from './components/LaunchList';
import { LaunchPanel } from './components/LaunchPanel';
import { StatusBar } from './components/StatusBar';
import { useLive } from './useLive';

// Largeur de la fenêtre glissante des graphiques en direct
const LIVE_WINDOW_S = 30;

export function App() {
  const live = useLive();

  return (
    <div className="page">
      <header className="header">
        <h1>
          ZAGA <span className="subtitle">fusée à eau</span>
        </h1>
        <StatusBar live={live} />
      </header>

      <div className="controls">
        <LaunchPanel launch={live.launch} />
        <ConfigPanel config={live.config} />
      </div>

      <section className="card">
        <h2>En direct {live.launch && <span className="muted">— {live.launch.name}</span>}</h2>
        <FlightCharts samples={live.samples} windowS={LIVE_WINDOW_S} />
      </section>

      <LaunchList currentId={live.launch?.id ?? null} />
    </div>
  );
}

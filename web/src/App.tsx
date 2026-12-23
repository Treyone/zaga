import { ConfigPanel } from './components/ConfigPanel';
import { FlightCharts } from './components/FlightCharts';
import { LaunchList } from './components/LaunchList';
import { LaunchPanel } from './components/LaunchPanel';
import { StatusBar } from './components/StatusBar';
import { ThemeSwitch } from './components/ThemeSwitch';
import { LangSwitch } from './components/LangSwitch';
import { useT } from './i18n';
import { useLive } from './useLive';

// Largeur de la fenêtre glissante des graphiques en direct
const LIVE_WINDOW_S = 30;

export function App() {
  const live = useLive();
  const t = useT();

  return (
    <div className="page">
      <header className="header">
        <div className="brand">
          <img className="logo" src="/logo.png" alt="" />
          <h1>
            ZAGA <span className="subtitle">{t.subtitle}</span>
          </h1>
        </div>
        <div className="status">
          <StatusBar live={live} />
          <LangSwitch />
          <ThemeSwitch />
        </div>
      </header>

      <div className="controls">
        <LaunchPanel launch={live.launch} />
        <ConfigPanel config={live.config} />
      </div>

      <section className="card">
        <h2>{t.live} {live.launch && <span className="muted">— {live.launch.name}</span>}</h2>
        <FlightCharts samples={live.samples} windowS={LIVE_WINDOW_S} />
      </section>

      <LaunchList currentId={live.launch?.id ?? null} />
    </div>
  );
}

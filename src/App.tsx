import { useState } from 'react';
import { Radar } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SeismicDetectorPanel } from './components/SeismicDetectorPanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary
      moduleName="Seismic Extraction Detector"
      onReset={() => setResetCounter((c) => c + 1)}
    >
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <Radar size={21} />
              </div>
              <div>
                <h1 className="brand-title">Seismic Network Illegal Extraction Detector</h1>
                <p className="brand-subtitle">
                  Repurposing seismic background noise via STFT spectral harmonics &amp; TDOA triangulation for mining and logging
                </p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="Seismic Extraction Detector"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <SeismicDetectorPanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          Seismic Network Illegal Extraction Detector · Deployed on GitHub Pages · 100% Client-Side Scientific Simulator
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;

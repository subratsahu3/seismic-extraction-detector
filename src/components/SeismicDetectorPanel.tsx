import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Download, Radar, RotateCcw } from 'lucide-react';
import {
  createDefaultSeismicParams,
  seismicToCsv,
  simulateSeismicDetection,
  type SeismicParams,
  type SeismicSourceType,
} from '../models/seismicDetector';
import { ScientificPlot } from './ScientificPlot';
import { downloadTextFile, setupHiDpiCanvas, useElementWidth } from '../utils/ioUtils';

export function SeismicDetectorPanel() {
  const [params, setParams] = useState<SeismicParams>(() => createDefaultSeismicParams());
  const result = useMemo(() => simulateSeismicDetection(params), [params]);

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = useElementWidth(boxRef, 680);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = 260;
    const ctx = setupHiDpiCanvas(canvas, width, h);
    if (!ctx) return;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, width, h);

    // 20km x 20km reserve grid
    ctx.strokeStyle = '#111c30';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const gx = (i / 10) * width;
      const gy = (i / 10) * h;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }

    const toPxX = (km: number) => (km / 20) * width;
    const toPxY = (km: number) => (km / 20) * h;

    // TDOA wavefront rings from true source
    const sx = toPxX(params.sourceXKm);
    const sy = toPxY(params.sourceYKm);
    for (const r of [24, 52, 84]) {
      ctx.strokeStyle =
        result.classification.alertLevel === 'ILLEGAL_EXTRACTION_ALERT'
          ? 'rgba(251, 113, 133, 0.3)'
          : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ray paths to existing seismic stations
    for (const st of result.stations) {
      const stx = toPxX(st.xKm);
      const sty = toPxY(st.yKm);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(stx, sty);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(stx, sty - 7);
      ctx.lineTo(stx + 7, sty + 6);
      ctx.lineTo(stx - 7, sty + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(st.id, stx + 10, sty + 3);
    }

    // True source & TDOA estimated location
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fecdd3';
    ctx.fillText('SOURCE', sx + 9, sy - 4);

    const ex = toPxX(result.estimatedXKm);
    const ey = toPxY(result.estimatedYKm);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, 9, 0, Math.PI * 2);
    ctx.stroke();
  }, [width, params, result]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xKm = Math.min(19, Math.max(1, ((e.clientX - rect.left) / rect.width) * 20));
    const yKm = Math.min(19, Math.max(1, ((e.clientY - rect.top) / rect.height) * 20));
    setParams((p) => ({ ...p, sourceXKm: xKm, sourceYKm: yKm }));
  };

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Radar size={17} />
              Seismic Array &amp; Source Controls
            </h2>
            <p className="panel-subtitle">Repurposed &ldquo;noise&rdquo; classifier layer</p>
          </div>
        </div>

        <div className="control-group">
          <label className="control-label">Acoustic/Seismic Source</label>
          <select
            value={params.sourceType}
            onChange={(e) => setParams((p) => ({ ...p, sourceType: e.target.value as SeismicSourceType }))}
          >
            <option value="heavy_excavator">Illegal Mining Excavator (16–32 Hz)</option>
            <option value="illegal_mining_blast">Illegal Quarry Blasting Impulse</option>
            <option value="logging_convoy">Illegal Logging Truck Convoy</option>
            <option value="tectonic_microquake">Natural Tectonic Micro-Earthquake</option>
            <option value="ambient_wind">Ambient Forest Wind Baseline</option>
          </select>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Background Microseism Noise</span>
            <span className="control-value">{params.backgroundNoiseStd.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.6}
            step={0.02}
            value={params.backgroundNoiseStd}
            onChange={(e) => setParams((p) => ({ ...p, backgroundNoiseStd: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Crustal Attenuation Quality (Q)</span>
            <span className="control-value">Q = {params.attenuationQ}</span>
          </div>
          <input
            type="range"
            min={30}
            max={200}
            step={5}
            value={params.attenuationQ}
            onChange={(e) => setParams((p) => ({ ...p, attenuationQ: Number(e.target.value) }))}
          />
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadTextFile('seismic_repurposed_trace.csv', seismicToCsv(result))}
          >
            <Download size={14} />
            Export Waveform CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setParams(createDefaultSeismicParams())}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </aside>

      <section className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Classifier Verdict</div>
            <div className="kpi-value" style={{ fontSize: '0.88rem' }}>
              {result.classification.predictedClass.replaceAll('_', ' ').toUpperCase()}
            </div>
            <div className="kpi-sub">{result.classification.alertLevel}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Spectral Centroid</div>
            <div className="kpi-value">{result.spectralCentroidHz.toFixed(1)} Hz</div>
            <div className="kpi-sub">Harmonic Index {result.harmonicIndex.toFixed(2)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">STA / LTA Trigger</div>
            <div className="kpi-value">{result.staLtaPeak.toFixed(2)}×</div>
            <div className="kpi-sub">Impulsiveness ratio</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">TDOA Localization Error</div>
            <div className="kpi-value">{result.localizationErrorKm.toFixed(2)} km</div>
            <div className="kpi-sub">4-station array</div>
          </div>
        </div>

        <div className="canvas-box">
          <div className="panel-header" style={{ marginBottom: '0.55rem' }}>
            <div>
              <h3 className="panel-title">
                <Activity size={16} />
                20×20 km Protected Forest / Seismic Array TDOA Map (Click to Move Source)
              </h3>
              <p className="panel-subtitle">
                Cyan triangles = existing earthquake seismometers; green ring = TDOA triangulated estimate
              </p>
            </div>
            <span
              className={`badge ${
                result.classification.alertLevel === 'ILLEGAL_EXTRACTION_ALERT'
                  ? 'badge-err'
                  : 'badge-ok'
              }`}
            >
              {result.classification.alertLevel}
            </span>
          </div>
          <div className="canvas-wrapper" ref={boxRef}>
            <canvas
              ref={canvasRef}
              style={{ height: '260px', cursor: 'crosshair' }}
              onClick={handleMapClick}
            />
          </div>
        </div>

        <div className="two-col">
          <ScientificPlot
            title="Raw Repurposed Channel vs. Filtered Quake Band"
            subtitle="Traditional earthquake filters discard 10–45 Hz extraction machinery signals"
            xLabel="Time (s)"
            yLabel="Velocity (mm/s)"
            height={265}
            exportFilename="seismic_waveform.png"
            series={[
              { label: 'Repurposed Broadband', x: result.timeSec, y: result.waveformStation1, color: '#38bdf8' },
              { label: 'Quake Band (1–5 Hz)', x: result.timeSec, y: result.filteredQuakeBand, color: '#fb7185' },
            ]}
          />

          <ScientificPlot
            title="Power Spectral Density (1–45 Hz)"
            subtitle="Harmonic combs identify excavators & logging trucks vs. low-f tectonic waves"
            xLabel="Frequency (Hz)"
            yLabel="PSD (dB)"
            height={265}
            exportFilename="seismic_psd.png"
            series={[
              { label: 'PSD (dB)', x: result.freqHz, y: result.psdDb, color: '#34d399', mode: 'area' },
            ]}
          />
        </div>
      </section>
    </div>
  );
}

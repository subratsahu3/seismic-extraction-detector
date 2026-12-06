import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { exportCanvasPng, setupHiDpiCanvas, useElementWidth } from '../utils/ioUtils';

export interface PlotSeries {
  label: string;
  x: readonly number[];
  y: readonly number[];
  color: string;
  lineWidth?: number;
  dashed?: boolean;
  mode?: 'line' | 'scatter' | 'sticks' | 'area';
  pointRadius?: number;
}

export interface PlotMarker {
  x: number;
  y: number;
  label?: string;
  color?: string;
}

export interface PlotRegion {
  xStart: number;
  xEnd: number;
  color: string;
  label?: string;
}

export interface ScientificPlotProps {
  title: string;
  subtitle?: string;
  xLabel: string;
  yLabel: string;
  series: PlotSeries[];
  markers?: PlotMarker[];
  regions?: PlotRegion[];
  reverseX?: boolean;
  height?: number;
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  exportFilename?: string;
  onPointClick?: (x: number, y: number) => void;
}

export function ScientificPlot({
  title,
  subtitle,
  xLabel,
  yLabel,
  series,
  markers = [],
  regions = [],
  reverseX = false,
  height = 310,
  xMin: fixedXMin,
  xMax: fixedXMax,
  yMin: fixedYMin,
  yMax: fixedYMax,
  exportFilename = 'plot.png',
  onPointClick,
}: ScientificPlotProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = useElementWidth(containerRef, 760);
  const [hoverInfo, setHoverInfo] = useState<{ x: number; y: number } | null>(null);

  // Compute bounds safely
  const bounds = (() => {
    let xLo = Infinity;
    let xHi = -Infinity;
    let yLo = Infinity;
    let yHi = -Infinity;
    for (const s of series) {
      for (let i = 0; i < Math.min(s.x.length, s.y.length); i++) {
        const vx = s.x[i];
        const vy = s.y[i];
        if (Number.isFinite(vx) && Number.isFinite(vy)) {
          if (vx < xLo) xLo = vx;
          if (vx > xHi) xHi = vx;
          if (vy < yLo) yLo = vy;
          if (vy > yHi) yHi = vy;
        }
      }
    }
    if (!Number.isFinite(xLo)) {
      xLo = 0;
      xHi = 10;
      yLo = 0;
      yHi = 1;
    }
    if (xHi === xLo) {
      xLo -= 1;
      xHi += 1;
    }
    if (yHi === yLo) {
      yLo -= 0.5;
      yHi += 0.5;
    }
    const yPad = (yHi - yLo) * 0.08;
    return {
      xMin: fixedXMin ?? xLo,
      xMax: fixedXMax ?? xHi,
      yMin: fixedYMin ?? yLo - yPad * 0.4,
      yMax: fixedYMax ?? yHi + yPad,
    };
  })();

  const pad = { top: 26, right: 20, bottom: 44, left: 60 };
  const plotW = Math.max(80, width - pad.left - pad.right);
  const plotH = Math.max(80, height - pad.top - pad.bottom);

  const mapX = (val: number) => {
    const frac = (val - bounds.xMin) / Math.max(1e-12, bounds.xMax - bounds.xMin);
    return pad.left + (reverseX ? 1 - frac : frac) * plotW;
  };
  const mapY = (val: number) => {
    const frac = (val - bounds.yMin) / Math.max(1e-12, bounds.yMax - bounds.yMin);
    return pad.top + (1 - frac) * plotH;
  };
  const unmapX = (px: number) => {
    const frac = (px - pad.left) / plotW;
    const norm = reverseX ? 1 - frac : frac;
    return bounds.xMin + norm * (bounds.xMax - bounds.xMin);
  };
  const unmapY = (py: number) => {
    const frac = 1 - (py - pad.top) / plotH;
    return bounds.yMin + frac * (bounds.yMax - bounds.yMin);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, width, height);
    if (!ctx) return;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, width, height);

    // Regions
    for (const reg of regions) {
      const x1 = mapX(reg.xStart);
      const x2 = mapX(reg.xEnd);
      const rx = Math.min(x1, x2);
      const rw = Math.abs(x2 - x1);
      ctx.fillStyle = reg.color;
      ctx.fillRect(rx, pad.top, rw, plotH);
      if (reg.label) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(reg.label, rx + rw / 2, pad.top + 12);
      }
    }

    // Gridlines
    ctx.strokeStyle = '#172236';
    ctx.lineWidth = 1;
    const xTicks = 6;
    const yTicks = 5;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94a3b8';

    for (let i = 0; i <= xTicks; i++) {
      const v = bounds.xMin + (i / xTicks) * (bounds.xMax - bounds.xMin);
      const px = mapX(v);
      ctx.beginPath();
      ctx.moveTo(px, pad.top);
      ctx.lineTo(px, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = 'center';
      const formatted = Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3);
      ctx.fillText(formatted, px, pad.top + plotH + 16);
    }

    for (let i = 0; i <= yTicks; i++) {
      const v = bounds.yMin + (i / yTicks) * (bounds.yMax - bounds.yMin);
      const py = mapY(v);
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();
      ctx.textAlign = 'right';
      const formatted = Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3);
      ctx.fillText(formatted, pad.left - 8, py + 4);
    }

    // Plot border
    ctx.strokeStyle = '#27354f';
    ctx.strokeRect(pad.left, pad.top, plotW, plotH);

    // Clip to plot box
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.left, pad.top, plotW, plotH);
    ctx.clip();

    for (const s of series) {
      const n = Math.min(s.x.length, s.y.length);
      if (n === 0) continue;
      const mode = s.mode ?? 'line';

      if (mode === 'sticks') {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.lineWidth ?? 2;
        const baseY = mapY(Math.max(bounds.yMin, 0));
        for (let i = 0; i < n; i++) {
          if (!Number.isFinite(s.x[i]) || !Number.isFinite(s.y[i])) continue;
          const px = mapX(s.x[i]);
          const py = mapY(s.y[i]);
          ctx.beginPath();
          ctx.moveTo(px, baseY);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'scatter') {
        ctx.fillStyle = s.color;
        const r = s.pointRadius ?? 4;
        for (let i = 0; i < n; i++) {
          if (!Number.isFinite(s.x[i]) || !Number.isFinite(s.y[i])) continue;
          ctx.beginPath();
          ctx.arc(mapX(s.x[i]), mapY(s.y[i]), r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        if (mode === 'area') {
          ctx.fillStyle = s.color + '26';
          ctx.beginPath();
          const baseY = mapY(bounds.yMin);
          let started = false;
          let lastX = pad.left;
          for (let i = 0; i < n; i++) {
            if (!Number.isFinite(s.x[i]) || !Number.isFinite(s.y[i])) continue;
            const px = mapX(s.x[i]);
            const py = mapY(s.y[i]);
            if (!started) {
              ctx.moveTo(px, baseY);
              ctx.lineTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
            lastX = px;
          }
          if (started) {
            ctx.lineTo(lastX, baseY);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.lineWidth ?? 1.8;
        ctx.setLineDash(s.dashed ? [6, 4] : []);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < n; i++) {
          if (!Number.isFinite(s.x[i]) || !Number.isFinite(s.y[i])) {
            started = false;
            continue;
          }
          const px = mapX(s.x[i]);
          const py = mapY(s.y[i]);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Markers
    for (const m of markers) {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
      const px = mapX(m.x);
      const py = mapY(m.y);
      ctx.fillStyle = m.color ?? '#fbbf24';
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
      if (m.label) {
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(m.label, px, Math.max(pad.top + 12, py - 8));
      }
    }

    // Hover crosshair
    if (hoverInfo) {
      const hx = mapX(hoverInfo.x);
      const hy = mapY(hoverInfo.y);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + plotH);
      ctx.moveTo(pad.left, hy);
      ctx.lineTo(pad.left + plotW, hy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    // Axis labels
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(xLabel, pad.left + plotW / 2, height - 8);

    ctx.save();
    ctx.translate(15, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();

    // Legend top-right
    let lx = pad.left + 10;
    const ly = pad.top + 14;
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'left';
    for (const s of series) {
      if (!s.label) continue;
      ctx.fillStyle = s.color;
      ctx.fillRect(lx, ly - 7, 12, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(s.label, lx + 16, ly - 2);
      lx += ctx.measureText(s.label).width + 32;
      if (lx > width - 80) break;
    }
  }, [width, height, series, markers, regions, reverseX, bounds.xMin, bounds.xMax, bounds.yMin, bounds.yMax, xLabel, yLabel, hoverInfo]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (px >= pad.left && px <= pad.left + plotW && py >= pad.top && py <= pad.top + plotH) {
      setHoverInfo({ x: unmapX(px), y: unmapY(py) });
    } else {
      setHoverInfo(null);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onPointClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (px >= pad.left && px <= pad.left + plotW && py >= pad.top && py <= pad.top + plotH) {
      onPointClick(unmapX(px), unmapY(py));
    }
  };

  return (
    <div className="canvas-box">
      <div className="panel-header" style={{ marginBottom: '0.55rem' }}>
        <div>
          <h3 className="panel-title">{title}</h3>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
        <div className="btn-row" style={{ alignItems: 'center' }}>
          {hoverInfo && (
            <span className="badge badge-info">
              x: {hoverInfo.x.toFixed(2)} | y: {hoverInfo.y.toFixed(3)}
            </span>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => exportCanvasPng(canvasRef.current, exportFilename)}
          >
            <Download size={13} />
            PNG
          </button>
        </div>
      </div>
      <div className="canvas-wrapper" ref={containerRef}>
        <canvas
          ref={canvasRef}
          style={{ height: `${height}px`, cursor: onPointClick ? 'crosshair' : 'default' }}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverInfo(null)}
          onClick={handleClick}
        />
      </div>
    </div>
  );
}

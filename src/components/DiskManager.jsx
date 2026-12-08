import { useState, useMemo } from 'react';
import { HardDrive, Shuffle } from 'lucide-react';
import { DISK_ALGORITHMS, runDiskSchedule } from '../utils/diskAlgorithms';

export default function DiskManager() {
  const [reqInput, setReqInput] = useState('82, 170, 43, 140, 24, 16, 190');
  const [head, setHead] = useState(50);
  const [diskSize, setDiskSize] = useState(200);
  const [algorithm, setAlgorithm] = useState('SCAN');
  const [direction, setDirection] = useState('up');

  const requests = useMemo(
    () =>
      reqInput
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((n) => Number(n))
        .filter((n) => !Number.isNaN(n)),
    [reqInput]
  );

  const result = useMemo(
    () => runDiskSchedule(requests, head, diskSize, algorithm, direction),
    [requests, head, diskSize, algorithm, direction]
  );

  const comparison = useMemo(
    () =>
      DISK_ALGORITHMS.map((a) => ({
        ...a,
        ...runDiskSchedule(requests, head, diskSize, a.id, direction),
      })),
    [requests, head, diskSize, direction]
  );

  const randomizeRequests = () => {
    const max = Math.max(20, diskSize) - 1;
    const arr = Array.from({ length: 8 }, () => Math.floor(Math.random() * max));
    setReqInput(arr.join(', '));
  };

  // SVG dimensions
  const svgW = 760;
  const svgH = Math.max(220, result.order.length * 28 + 44);
  const padX = 36;
  const padY = 30;
  const maxTrack = Math.max(10, diskSize - 1);
  const xForTrack = (t) => padX + (t / maxTrack) * (svgW - padX * 2);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <HardDrive size={24} color="#f59e0b" />
            Disk Management &amp; Scheduling
          </h1>
          <p className="page-desc">
            Visualize disk arm seek trajectories and compare total head movement across 6 scheduling algorithms.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={randomizeRequests}>
          <Shuffle size={15} /> Random Queue
        </button>
      </div>

      <div className="card">
        <div className="controls-row">
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label>Cylinder Request Queue</label>
            <input value={reqInput} onChange={(e) => setReqInput(e.target.value)} />
          </div>
          <div className="field" style={{ width: 95 }}>
            <label>Initial Head</label>
            <input
              type="number"
              min={0}
              max={maxTrack}
              value={head}
              onChange={(e) => setHead(Number(e.target.value))}
            />
          </div>
          <div className="field" style={{ width: 95 }}>
            <label>Disk Cylinders</label>
            <input
              type="number"
              min={20}
              max={1000}
              value={diskSize}
              onChange={(e) => setDiskSize(Math.max(20, Number(e.target.value) || 200))}
            />
          </div>
          <div className="field">
            <label>Algorithm</label>
            <select value={algorithm} onChange={(e) => setAlgorithm(e.target.value)}>
              {DISK_ALGORITHMS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Direction</label>
            <select value={direction} onChange={(e) => setDirection(e.target.value)}>
              <option value="up">High (→ {maxTrack})</option>
              <option value="down">Low (→ 0)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <div className="stat-label">Total Seek Distance</div>
          <div className="stat-value" style={{ color: '#f59e0b' }}>
            {result.totalSeek} <span style={{ fontSize: '0.8rem' }}>cylinders</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Average Seek Length</div>
          <div className="stat-value" style={{ color: '#22d3ee' }}>
            {result.avgSeek} <span style={{ fontSize: '0.8rem' }}>cyl/req</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Serviced Requests</div>
          <div className="stat-value" style={{ color: '#10b981' }}>
            {requests.length}
          </div>
        </div>
      </div>

      {/* SVG Head Trajectory */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Head Movement Trajectory ({algorithm})</div>
          <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {result.order.join(' → ')}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            style={{
              width: '100%',
              minWidth: 540,
              background: 'var(--bg-base)',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
            }}
          >
            {/* Track axis ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const t = Math.round(frac * maxTrack);
              const x = xForTrack(t);
              return (
                <g key={t}>
                  <line x1={x} y1={padY} x2={x} y2={svgH - 16} stroke="rgba(148,163,184,0.12)" />
                  <text x={x} y={18} textAnchor="middle" fill="#94a3b8" fontSize="11">
                    {t}
                  </text>
                </g>
              );
            })}

            {/* Polyline path */}
            {result.order.length > 1 && (
              <polyline
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                points={result.order
                  .map((t, idx) => `${xForTrack(t)},${padY + 14 + idx * 26}`)
                  .join(' ')}
              />
            )}

            {/* Points */}
            {result.order.map((t, idx) => {
              const cx = xForTrack(t);
              const cy = padY + 14 + idx * 26;
              return (
                <g key={idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={idx === 0 ? '#22d3ee' : '#f59e0b'}
                    stroke="#0a0e17"
                    strokeWidth="1.5"
                  />
                  <text x={cx + 9} y={cy + 4} fill="#e2e8f0" fontSize="11">
                    {t}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Algorithm Seek Comparison</div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Algorithm</th>
                <th>Total Seek</th>
                <th>Avg Seek</th>
                <th>Head Sequence</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr
                  key={row.id}
                  style={{
                    background: row.id === algorithm ? 'rgba(245, 158, 11, 0.08)' : undefined,
                  }}
                >
                  <td style={{ fontWeight: row.id === algorithm ? 600 : 400 }}>{row.name}</td>
                  <td className="mono">{row.totalSeek}</td>
                  <td className="mono">{row.avgSeek}</td>
                  <td className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    {row.order.join(' → ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

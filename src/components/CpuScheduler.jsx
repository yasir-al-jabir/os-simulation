import { useState, useEffect, useMemo } from 'react';
import { Cpu, Plus, Trash2, Play, Pause, RotateCcw, Shuffle, BarChart3 } from 'lucide-react';
import {
  CPU_ALGORITHMS,
  PROCESS_COLORS,
  runCpuSchedule,
  compareAllCpuAlgorithms,
} from '../utils/cpuAlgorithms';

const INITIAL_PROCESSES = [
  { pid: 'P1', arrival: 0, burst: 6, priority: 2 },
  { pid: 'P2', arrival: 1, burst: 4, priority: 1 },
  { pid: 'P3', arrival: 2, burst: 8, priority: 4 },
  { pid: 'P4', arrival: 4, burst: 3, priority: 3 },
];

export default function CpuScheduler() {
  const [processes, setProcesses] = useState(INITIAL_PROCESSES);
  const [algorithm, setAlgorithm] = useState('RR');
  const [quantum, setQuantum] = useState(2);
  const [showCompare, setShowCompare] = useState(false);

  // Playback animation state
  const [playing, setPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(null);

  const [newProc, setNewProc] = useState({ arrival: 0, burst: 5, priority: 2 });

  const schedule = useMemo(
    () => runCpuSchedule(processes, algorithm, quantum),
    [processes, algorithm, quantum]
  );

  const comparison = useMemo(
    () => (showCompare ? compareAllCpuAlgorithms(processes, quantum) : []),
    [showCompare, processes, quantum]
  );

  const totalTime = schedule.metrics.totalTime;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setPlayTime((prev) => {
        const next = (prev === null ? 0 : prev) + 1;
        if (next >= totalTime) {
          setPlaying(false);
          return totalTime;
        }
        return next;
      });
    }, 350);
    return () => clearInterval(timer);
  }, [playing, totalTime]);

  const handleAddProcess = () => {
    const nextNum = processes.length + 1;
    let pid = `P${nextNum}`;
    const existing = new Set(processes.map((p) => p.pid));
    let k = nextNum;
    while (existing.has(pid)) pid = `P${++k}`;

    setProcesses([
      ...processes,
      {
        pid,
        arrival: Math.max(0, Number(newProc.arrival) || 0),
        burst: Math.max(1, Number(newProc.burst) || 1),
        priority: Math.max(1, Number(newProc.priority) || 1),
      },
    ]);
    setPlayTime(null);
    setPlaying(false);
  };

  const handleRandomize = () => {
    const count = 5;
    const list = Array.from({ length: count }, (_, i) => ({
      pid: `P${i + 1}`,
      arrival: i === 0 ? 0 : Math.floor(Math.random() * 6),
      burst: 2 + Math.floor(Math.random() * 8),
      priority: 1 + Math.floor(Math.random() * 5),
    }));
    setProcesses(list);
    setPlayTime(null);
    setPlaying(false);
  };

  const updateField = (idx, field, value) => {
    const copy = [...processes];
    copy[idx] = { ...copy[idx], [field]: Math.max(field === 'arrival' ? 0 : 1, Number(value) || 0) };
    setProcesses(copy);
    setPlayTime(null);
    setPlaying(false);
  };

  const removeProcess = (idx) => {
    setProcesses(processes.filter((_, i) => i !== idx));
    setPlayTime(null);
    setPlaying(false);
  };

  const visibleTime = playTime === null ? totalTime : playTime;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Cpu size={24} color="#22d3ee" />
            CPU Scheduling Simulator
          </h1>
          <p className="page-desc">
            Simulate non-preemptive &amp; preemptive scheduling with live Gantt playback and metric comparison.
          </p>
        </div>
        <div className="controls-row">
          <button
            className={`btn ${showCompare ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowCompare((s) => !s)}
          >
            <BarChart3 size={16} />
            {showCompare ? 'Hide Comparison' : 'Compare All Algorithms'}
          </button>
        </div>
      </div>

      {/* Algorithm & Playback Controls */}
      <div className="card">
        <div className="controls-row" style={{ justifyContent: 'space-between' }}>
          <div className="controls-row">
            <div className="field">
              <label>Scheduling Algorithm</label>
              <select
                value={algorithm}
                onChange={(e) => {
                  setAlgorithm(e.target.value);
                  setPlayTime(null);
                  setPlaying(false);
                }}
              >
                {CPU_ALGORITHMS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {algorithm === 'RR' && (
              <div className="field" style={{ width: 110 }}>
                <label>Time Quantum</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={quantum}
                  onChange={(e) => setQuantum(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            )}
          </div>

          <div className="controls-row">
            <button
              className="btn btn-primary"
              disabled={totalTime === 0}
              onClick={() => {
                if (playing) {
                  setPlaying(false);
                } else {
                  if (playTime === null || playTime >= totalTime) setPlayTime(0);
                  setPlaying(true);
                }
              }}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? 'Pause' : 'Animate Gantt'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => {
                setPlaying(false);
                setPlayTime(null);
              }}
            >
              <RotateCcw size={15} />
              Show Full
            </button>
            <button className="btn btn-secondary" onClick={handleRandomize}>
              <Shuffle size={15} />
              Randomize
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Summary */}
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Avg Waiting Time</div>
          <div className="stat-value" style={{ color: '#22d3ee' }}>
            {schedule.metrics.avgWaiting} <span style={{ fontSize: '0.8rem' }}>ms</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Turnaround Time</div>
          <div className="stat-value" style={{ color: '#a78bfa' }}>
            {schedule.metrics.avgTurnaround} <span style={{ fontSize: '0.8rem' }}>ms</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">CPU Utilization</div>
          <div className="stat-value" style={{ color: '#10b981' }}>
            {schedule.metrics.cpuUtilization}%
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Throughput</div>
          <div className="stat-value" style={{ color: '#fbbf24' }}>
            {schedule.metrics.throughput} <span style={{ fontSize: '0.75rem' }}>proc/ms</span>
          </div>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            Gantt Chart Timeline
            <span className="badge badge-cyan mono">
              t = {visibleTime} / {totalTime}
            </span>
          </div>
        </div>

        {schedule.timeline.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', padding: '16px 0' }}>
            Add at least one process to generate the Gantt chart.
          </div>
        ) : (
          <div className="gantt-container">
            <div className="gantt-track">
              {schedule.timeline.map((seg, i) => {
                const dur = seg.end - seg.start;
                const widthPct = totalTime > 0 ? (dur / totalTime) * 100 : 0;
                const isVisible = seg.start < visibleTime;
                const clippedEnd = Math.min(seg.end, visibleTime);
                const opacity = isVisible ? (clippedEnd < seg.end ? 0.75 : 1) : 0.15;

                return (
                  <div
                    key={`${seg.pid}-${i}`}
                    className={`gantt-block ${seg.idle ? 'idle' : ''}`}
                    style={{
                      width: `${widthPct}%`,
                      background: seg.idle ? undefined : seg.color,
                      opacity,
                    }}
                    title={`${seg.pid}: ${seg.start} → ${seg.end} (Duration ${dur})`}
                  >
                    <span>{seg.pid}</span>
                    <span style={{ fontSize: '0.66rem', opacity: 0.85 }}>
                      {seg.start}–{seg.end}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="gantt-timeline">
              {schedule.timeline.map((seg, i) => {
                const widthPct = totalTime > 0 ? ((seg.end - seg.start) / totalTime) * 100 : 0;
                return (
                  <div
                    key={i}
                    style={{
                      width: `${widthPct}%`,
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>{seg.start}</span>
                    {i === schedule.timeline.length - 1 && <span>{seg.end}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Process Table + Add Form */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Process Queue ({processes.length})</div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PID</th>
                  <th>Arrival</th>
                  <th>Burst</th>
                  <th>Priority</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {processes.map((p, i) => (
                  <tr key={p.pid}>
                    <td>
                      <span
                        className="badge"
                        style={{
                          background: `${PROCESS_COLORS[i % PROCESS_COLORS.length]}25`,
                          color: PROCESS_COLORS[i % PROCESS_COLORS.length],
                        }}
                      >
                        {p.pid}
                      </span>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        style={{ width: 66 }}
                        value={p.arrival}
                        onChange={(e) => updateField(i, 'arrival', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        style={{ width: 66 }}
                        value={p.burst}
                        onChange={(e) => updateField(i, 'burst', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        style={{ width: 66 }}
                        value={p.priority}
                        onChange={(e) => updateField(i, 'priority', e.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => removeProcess(i)}
                        title="Remove process"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="controls-row" style={{ marginTop: 14 }}>
            <div className="field" style={{ width: 80 }}>
              <label>Arrival</label>
              <input
                type="number"
                min={0}
                value={newProc.arrival}
                onChange={(e) => setNewProc({ ...newProc, arrival: e.target.value })}
              />
            </div>
            <div className="field" style={{ width: 80 }}>
              <label>Burst</label>
              <input
                type="number"
                min={1}
                value={newProc.burst}
                onChange={(e) => setNewProc({ ...newProc, burst: e.target.value })}
              />
            </div>
            <div className="field" style={{ width: 80 }}>
              <label>Priority</label>
              <input
                type="number"
                min={1}
                value={newProc.priority}
                onChange={(e) => setNewProc({ ...newProc, priority: e.target.value })}
              />
            </div>
            <button
              className="btn btn-primary"
              style={{ marginTop: 18 }}
              onClick={handleAddProcess}
            >
              <Plus size={15} /> Add Process
            </button>
          </div>
        </div>

        {/* Per-Process Results */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Execution Metrics</div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PID</th>
                  <th>CT</th>
                  <th>TAT</th>
                  <th>WT</th>
                  <th>RT</th>
                </tr>
              </thead>
              <tbody>
                {schedule.results.map((r) => (
                  <tr key={r.pid}>
                    <td className="mono" style={{ color: r.color, fontWeight: 600 }}>
                      {r.pid}
                    </td>
                    <td className="mono">{r.completion}</td>
                    <td className="mono">{r.turnaround}</td>
                    <td className="mono">{r.waiting}</td>
                    <td className="mono">{r.response}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 10 }}>
            CT = Completion Time, TAT = Turnaround (CT - AT), WT = Waiting (TAT - BT), RT = Response Time.
          </p>
        </div>
      </div>

      {/* Comparison Table */}
      {showCompare && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">All Algorithms Comparison (Quantum = {quantum})</div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Algorithm</th>
                  <th>Avg Waiting</th>
                  <th>Avg Turnaround</th>
                  <th>Avg Response</th>
                  <th>CPU Util</th>
                  <th>Total Time</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr
                    key={row.id}
                    style={{
                      background: row.id === algorithm ? 'rgba(6, 182, 212, 0.08)' : undefined,
                    }}
                  >
                    <td style={{ fontWeight: row.id === algorithm ? 600 : 400 }}>{row.name}</td>
                    <td className="mono">{row.avgWaiting}</td>
                    <td className="mono">{row.avgTurnaround}</td>
                    <td className="mono">{row.avgResponse}</td>
                    <td className="mono">{row.cpuUtilization}%</td>
                    <td className="mono">{row.totalTime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

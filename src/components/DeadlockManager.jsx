import { useState, useMemo } from 'react';
import { ShieldAlert, CheckCircle2, AlertTriangle, Play, RotateCcw } from 'lucide-react';
import {
  runBankersSafety,
  testResourceRequest,
  detectRagCycle,
} from '../utils/deadlockAlgorithms';

const PRESET_SAFE = {
  allocation: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 2],
    [2, 1, 1],
    [0, 0, 2],
  ],
  max: [
    [7, 5, 3],
    [3, 2, 2],
    [9, 0, 2],
    [2, 2, 2],
    [4, 3, 3],
  ],
  available: [3, 3, 2],
};

const PRESET_UNSAFE = {
  allocation: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 3],
    [2, 1, 1],
    [0, 0, 2],
  ],
  max: [
    [7, 5, 3],
    [3, 2, 2],
    [9, 0, 3],
    [4, 2, 2],
    [4, 3, 3],
  ],
  available: [1, 0, 0],
};

export default function DeadlockManager() {
  const [subTab, setSubTab] = useState('banker');
  const [allocation, setAllocation] = useState(PRESET_SAFE.allocation);
  const [max, setMax] = useState(PRESET_SAFE.max);
  const [available, setAvailable] = useState(PRESET_SAFE.available);

  const [reqProc, setReqProc] = useState(1);
  const [reqVec, setReqVec] = useState([1, 0, 2]);
  const [reqResult, setReqResult] = useState(null);

  // RAG state (4 processes, 3 single-instance resources)
  const [ragAlloc, setRagAlloc] = useState([
    [0, 0], // R0 -> P0
    [1, 1], // R1 -> P1
    [2, 2], // R2 -> P2
  ]);
  const [ragReq, setRagReq] = useState([
    [0, 1], // P0 -> R1
    [1, 2], // P1 -> R2
    [2, 0], // P2 -> R0 (creates cycle P0->P1->P2->P0)
  ]);

  const safety = useMemo(
    () => runBankersSafety(allocation, max, available),
    [allocation, max, available]
  );

  const ragAnalysis = useMemo(
    () => detectRagCycle(4, 3, ragAlloc, ragReq),
    [ragAlloc, ragReq]
  );

  const updateMatrix = (setter, matrix, r, c, val) => {
    const copy = matrix.map((row) => [...row]);
    copy[r][c] = Math.max(0, Number(val) || 0);
    setter(copy);
    setReqResult(null);
  };

  const loadPreset = (preset) => {
    setAllocation(preset.allocation.map((r) => [...r]));
    setMax(preset.max.map((r) => [...r]));
    setAvailable([...preset.available]);
    setReqResult(null);
  };

  const handleRequestSubmit = () => {
    const res = testResourceRequest(allocation, max, available, reqProc, reqVec);
    setReqResult(res);
  };

  const applyGrantedRequest = () => {
    if (reqResult?.granted) {
      setAllocation(reqResult.nextAlloc);
      setAvailable(reqResult.nextAvail);
      setReqResult(null);
    }
  };

  const toggleRagEdge = (type, a, b) => {
    if (type === 'alloc') {
      const exists = ragAlloc.some(([r, p]) => r === a && p === b);
      if (exists) {
        setRagAlloc(ragAlloc.filter(([r, p]) => !(r === a && p === b)));
      } else {
        // Single instance resource: replace previous holder
        setRagAlloc([...ragAlloc.filter(([r]) => r !== a), [a, b]]);
      }
    } else {
      const exists = ragReq.some(([p, r]) => p === a && r === b);
      if (exists) {
        setRagReq(ragReq.filter(([p, r]) => !(p === a && r === b)));
      } else {
        setRagReq([...ragReq, [a, b]]);
      }
    }
  };

  const numRes = available.length;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <ShieldAlert size={24} color="#f43f5e" />
            Deadlock &amp; Banker’s Simulator
          </h1>
          <p className="page-desc">
            Analyze safe states with Banker’s Algorithm, test resource requests, and detect cycles in a Resource Allocation Graph.
          </p>
        </div>
        <div className="tabs">
          <button
            className={`tab-btn ${subTab === 'banker' ? 'active' : ''}`}
            onClick={() => setSubTab('banker')}
          >
            Banker’s Algorithm
          </button>
          <button
            className={`tab-btn ${subTab === 'rag' ? 'active' : ''}`}
            onClick={() => setSubTab('rag')}
          >
            Resource Allocation Graph
          </button>
        </div>
      </div>

      {subTab === 'banker' && (
        <>
          <div className="card">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <div className="controls-row">
                <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Available Resources:
                </span>
                {available.map((val, j) => (
                  <div key={j} className="field" style={{ width: 72 }}>
                    <label>R{j}</label>
                    <input
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) => {
                        const copy = [...available];
                        copy[j] = Math.max(0, Number(e.target.value) || 0);
                        setAvailable(copy);
                        setReqResult(null);
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="controls-row">
                <button className="btn btn-secondary btn-sm" onClick={() => loadPreset(PRESET_SAFE)}>
                  <RotateCcw size={14} /> Safe Preset
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => loadPreset(PRESET_UNSAFE)}>
                  Unsafe Preset
                </button>
              </div>
            </div>
          </div>

          {/* Safety Banner */}
          <div className={`alert ${safety.safe ? 'alert-success' : 'alert-danger'}`}>
            {safety.safe ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <div>
              {safety.safe ? (
                <span>
                  <strong>System is in a SAFE State.</strong> Safe Sequence:{' '}
                  <code className="mono">{safety.safeSequence.join(' → ')}</code>
                </span>
              ) : (
                <span>
                  <strong>UNSAFE / Deadlock Risk!</strong> Processes unable to finish:{' '}
                  <code className="mono">{safety.deadlocked.join(', ')}</code>
                </span>
              )}
            </div>
          </div>

          {/* Matrices */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">Allocation, Max &amp; Computed Need Matrices</div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Process</th>
                    <th>Allocation (R0..R{numRes - 1})</th>
                    <th>Max (R0..R{numRes - 1})</th>
                    <th>Need (Max - Alloc)</th>
                  </tr>
                </thead>
                <tbody>
                  {allocation.map((row, i) => (
                    <tr key={i}>
                      <td className="mono" style={{ fontWeight: 600 }}>P{i}</td>
                      <td>
                        <div className="controls-row" style={{ gap: 6 }}>
                          {row.map((val, j) => (
                            <input
                              key={j}
                              type="number"
                              min={0}
                              style={{ width: 54 }}
                              value={val}
                              onChange={(e) => updateMatrix(setAllocation, allocation, i, j, e.target.value)}
                            />
                          ))}
                        </div>
                      </td>
                      <td>
                        <div className="controls-row" style={{ gap: 6 }}>
                          {max[i].map((val, j) => (
                            <input
                              key={j}
                              type="number"
                              min={0}
                              style={{ width: 54 }}
                              value={val}
                              onChange={(e) => updateMatrix(setMax, max, i, j, e.target.value)}
                            />
                          ))}
                        </div>
                      </td>
                      <td className="mono" style={{ color: '#22d3ee' }}>
                        [{safety.need[i].join(', ')}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Resource Request + Step Trace */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">Resource Request Validator</div>
              </div>
              <div className="controls-row">
                <div className="field">
                  <label>Process</label>
                  <select
                    value={reqProc}
                    onChange={(e) => {
                      setReqProc(Number(e.target.value));
                      setReqResult(null);
                    }}
                  >
                    {allocation.map((_, i) => (
                      <option key={i} value={i}>
                        P{i}
                      </option>
                    ))}
                  </select>
                </div>
                {reqVec.map((val, j) => (
                  <div key={j} className="field" style={{ width: 70 }}>
                    <label>Req R{j}</label>
                    <input
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) => {
                        const copy = [...reqVec];
                        copy[j] = Math.max(0, Number(e.target.value) || 0);
                        setReqVec(copy);
                        setReqResult(null);
                      }}
                    />
                  </div>
                ))}
                <button
                  className="btn btn-primary"
                  style={{ marginTop: 18 }}
                  onClick={handleRequestSubmit}
                >
                  <Play size={14} /> Check Request
                </button>
              </div>

              {reqResult && (
                <div
                  className={`alert ${reqResult.granted ? 'alert-success' : 'alert-danger'}`}
                  style={{ marginTop: 14, justifyContent: 'space-between' }}
                >
                  <span>{reqResult.reason}</span>
                  {reqResult.granted && (
                    <button className="btn btn-primary btn-sm" onClick={applyGrantedRequest}>
                      Apply Allocation
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">Safety Algorithm Trace</div>
              </div>
              {safety.steps.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  No process could satisfy its Need with current Available resources.
                </p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Step</th>
                        <th>Process</th>
                        <th>Need</th>
                        <th>Work Before</th>
                        <th>Work After</th>
                      </tr>
                    </thead>
                    <tbody>
                      {safety.steps.map((s, idx) => (
                        <tr key={idx}>
                          <td className="mono">{idx + 1}</td>
                          <td className="mono" style={{ color: '#34d399', fontWeight: 600 }}>
                            {s.process}
                          </td>
                          <td className="mono">[{s.need.join(', ')}]</td>
                          <td className="mono">[{s.workBefore.join(', ')}]</td>
                          <td className="mono">[{s.workAfter.join(', ')}]</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {subTab === 'rag' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Resource Allocation Graph (Single-Instance)</div>
            </div>
            <svg
              viewBox="0 0 420 280"
              style={{
                width: '100%',
                background: 'var(--bg-base)',
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
              }}
            >
              <defs>
                <marker id="arrow-alloc" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#10b981" />
                </marker>
                <marker id="arrow-req" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#f59e0b" />
                </marker>
              </defs>

              {/* Edges: Allocation (R -> P) */}
              {ragAlloc.map(([r, p], idx) => {
                const rx = 310;
                const ry = 55 + r * 85;
                const px = 110;
                const py = 42 + p * 64;
                return (
                  <line
                    key={`a-${idx}`}
                    x1={rx - 22}
                    y1={ry}
                    x2={px + 24}
                    y2={py}
                    stroke="#10b981"
                    strokeWidth="2"
                    markerEnd="url(#arrow-alloc)"
                  />
                );
              })}

              {/* Edges: Request (P -> R) */}
              {ragReq.map(([p, r], idx) => {
                const px = 110;
                const py = 42 + p * 64;
                const rx = 310;
                const ry = 55 + r * 85;
                return (
                  <line
                    key={`r-${idx}`}
                    x1={px + 22}
                    y1={py + 4}
                    x2={rx - 24}
                    y2={ry + 4}
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray="5,4"
                    markerEnd="url(#arrow-req)"
                  />
                );
              })}

              {/* Processes (Circles) */}
              {[0, 1, 2, 3].map((p) => {
                const y = 42 + p * 64;
                const inCycle = ragAnalysis.cycle?.includes(`P${p}`);
                return (
                  <g key={`p-${p}`}>
                    <circle
                      cx={110}
                      cy={y}
                      r={20}
                      fill={inCycle ? 'rgba(244,63,94,0.25)' : '#1a2333'}
                      stroke={inCycle ? '#f43f5e' : '#22d3ee'}
                      strokeWidth="2"
                    />
                    <text x={110} y={y + 4} textAnchor="middle" fill="#f1f5f9" fontSize="13" fontWeight="600">
                      P{p}
                    </text>
                  </g>
                );
              })}

              {/* Resources (Rectangles) */}
              {[0, 1, 2].map((r) => {
                const y = 55 + r * 85;
                return (
                  <g key={`r-${r}`}>
                    <rect
                      x={290}
                      y={y - 18}
                      width={40}
                      height={36}
                      rx={6}
                      fill="#1a2333"
                      stroke="#a78bfa"
                      strokeWidth="2"
                    />
                    <text x={310} y={y + 4} textAnchor="middle" fill="#f1f5f9" fontSize="13" fontWeight="600">
                      R{r}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="controls-row" style={{ marginTop: 10, fontSize: '0.78rem' }}>
              <span className="badge badge-emerald">Solid Green: Assigned (R → P)</span>
              <span className="badge badge-amber">Dashed Amber: Requested (P → R)</span>
            </div>
          </div>

          <div className="card stack-md">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div className="card-title">RAG Edge Editor &amp; Cycle Detector</div>
            </div>

            <div className={`alert ${ragAnalysis.hasCycle ? 'alert-danger' : 'alert-success'}`}>
              {ragAnalysis.hasCycle ? (
                <span>
                  <strong>Deadlock Detected!</strong> Wait-For Cycle:{' '}
                  <code className="mono">{ragAnalysis.cycle.join(' → ')}</code>
                </span>
              ) : (
                <span>
                  <strong>No Cycle Detected.</strong> Graph is deadlock-free.
                </span>
              )}
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
                Resource Assignments (R → P)
              </div>
              <div className="controls-row">
                {[0, 1, 2].map((r) =>
                  [0, 1, 2, 3].map((p) => {
                    const active = ragAlloc.some(([ra, pa]) => ra === r && pa === p);
                    return (
                      <button
                        key={`al-${r}-${p}`}
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => toggleRagEdge('alloc', r, p)}
                      >
                        R{r}→P{p}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
                Process Requests (P → R)
              </div>
              <div className="controls-row">
                {[0, 1, 2, 3].map((p) =>
                  [0, 1, 2].map((r) => {
                    const active = ragReq.some(([pa, ra]) => pa === p && ra === r);
                    return (
                      <button
                        key={`rq-${p}-${r}`}
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => toggleRagEdge('req', p, r)}
                      >
                        P{p}→R{r}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

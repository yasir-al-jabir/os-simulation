import { useState, useMemo } from 'react';
import { MemoryStick, Plus, Trash2, Minimize2, RotateCcw } from 'lucide-react';
import {
  allocateMemory,
  deallocateMemory,
  compactMemory,
  PAGE_ALGORITHMS,
  runPageReplacement,
} from '../utils/memoryAlgorithms';

const TOTAL_RAM = 1024;
const INITIAL_SEGMENTS = [
  { id: 'os', name: 'OS Kernel', start: 0, size: 128, free: false, color: '#64748b' },
  { id: 'p1', name: 'P1', start: 128, size: 192, free: false, color: '#22d3ee' },
  { id: 'f1', name: 'Free', start: 320, size: 128, free: true },
  { id: 'p2', name: 'P2', start: 448, size: 160, free: false, color: '#a78bfa' },
  { id: 'f2', name: 'Free', start: 608, size: 416, free: true },
];

export default function MemoryManager() {
  const [subTab, setSubTab] = useState('contiguous');

  // Contiguous state
  const [segments, setSegments] = useState(INITIAL_SEGMENTS);
  const [fitStrategy, setFitStrategy] = useState('FIRST_FIT');
  const [nextIdx, setNextIdx] = useState(0);
  const [procName, setProcName] = useState('P3');
  const [procSize, setProcSize] = useState(128);
  const [allocError, setAllocError] = useState('');

  // Paging state
  const [refString, setRefString] = useState('7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1');
  const [frameCount, setFrameCount] = useState(3);
  const [pageAlgo, setPageAlgo] = useState('LRU');

  const parsedPages = useMemo(
    () =>
      refString
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((x) => Number(x))
        .filter((n) => !Number.isNaN(n)),
    [refString]
  );

  const pagingResult = useMemo(
    () => runPageReplacement(parsedPages, frameCount, pageAlgo),
    [parsedPages, frameCount, pageAlgo]
  );

  const pagingComparison = useMemo(
    () =>
      PAGE_ALGORITHMS.map((a) => ({
        ...a,
        ...runPageReplacement(parsedPages, frameCount, a.id),
      })),
    [parsedPages, frameCount]
  );

  const usedMem = segments.filter((s) => !s.free).reduce((acc, s) => acc + s.size, 0);
  const freeMem = TOTAL_RAM - usedMem;
  const freeBlocks = segments.filter((s) => s.free);
  const largestFree = freeBlocks.length ? Math.max(...freeBlocks.map((b) => b.size)) : 0;
  const extFrag = freeBlocks.length > 1 ? freeMem - largestFree : 0;

  const handleAllocate = () => {
    const cleanName = procName.trim() || `P${segments.length}`;
    const res = allocateMemory(segments, cleanName, procSize, fitStrategy, nextIdx);
    if (!res.success) {
      setAllocError(
        `Cannot allocate ${procSize} KB for ${cleanName}: no contiguous free block large enough (Largest free = ${largestFree} KB). Try Compact Memory!`
      );
      return;
    }
    setAllocError('');
    setSegments(res.segments);
    setNextIdx(res.nextIdx);
    setProcName(`P${segments.filter((s) => !s.free).length + 1}`);
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <MemoryStick size={24} color="#a78bfa" />
            Memory Management Simulator
          </h1>
          <p className="page-desc">
            Explore contiguous allocation strategies with compaction, plus virtual memory page replacement algorithms.
          </p>
        </div>
        <div className="tabs">
          <button
            className={`tab-btn ${subTab === 'contiguous' ? 'active' : ''}`}
            onClick={() => setSubTab('contiguous')}
          >
            Contiguous Allocation
          </button>
          <button
            className={`tab-btn ${subTab === 'paging' ? 'active' : ''}`}
            onClick={() => setSubTab('paging')}
          >
            Page Replacement
          </button>
        </div>
      </div>

      {subTab === 'contiguous' && (
        <>
          <div className="grid-4">
            <div className="stat-card">
              <div className="stat-label">Total RAM</div>
              <div className="stat-value">{TOTAL_RAM} KB</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Allocated</div>
              <div className="stat-value" style={{ color: '#22d3ee' }}>
                {usedMem} KB
              </div>
              <div className="stat-sub">{Math.round((usedMem / TOTAL_RAM) * 100)}% used</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Free Memory</div>
              <div className="stat-value" style={{ color: '#10b981' }}>
                {freeMem} KB
              </div>
              <div className="stat-sub">{freeBlocks.length} free hole(s)</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">External Fragmentation</div>
              <div className="stat-value" style={{ color: extFrag > 0 ? '#f59e0b' : '#10b981' }}>
                {extFrag} KB
              </div>
              <div className="stat-sub">Largest hole: {largestFree} KB</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Physical Memory Map (0 KB → {TOTAL_RAM} KB)</div>
              <div className="controls-row">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSegments(compactMemory(segments, TOTAL_RAM));
                    setAllocError('');
                  }}
                >
                  <Minimize2 size={14} /> Compact Memory
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSegments(INITIAL_SEGMENTS);
                    setAllocError('');
                  }}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </div>

            <div className="memory-bar">
              {segments.map((seg) => (
                <div
                  key={seg.id}
                  className={`mem-segment ${seg.free ? 'free' : ''}`}
                  style={{
                    width: `${(seg.size / TOTAL_RAM) * 100}%`,
                    background: seg.free ? undefined : seg.color,
                    color: seg.free ? 'var(--text-muted)' : '#090d16',
                    fontWeight: 600,
                  }}
                  title={`${seg.name}: ${seg.size} KB (${seg.start}–${seg.start + seg.size})`}
                >
                  <span>{seg.name}</span>
                  <span style={{ fontSize: '0.66rem', opacity: 0.85 }}>{seg.size} KB</span>
                </div>
              ))}
            </div>
          </div>

          {allocError && <div className="alert alert-warning">{allocError}</div>}

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">Allocate Process</div>
              </div>
              <div className="controls-row">
                <div className="field">
                  <label>Strategy</label>
                  <select value={fitStrategy} onChange={(e) => setFitStrategy(e.target.value)}>
                    <option value="FIRST_FIT">First Fit</option>
                    <option value="BEST_FIT">Best Fit</option>
                    <option value="WORST_FIT">Worst Fit</option>
                    <option value="NEXT_FIT">Next Fit</option>
                  </select>
                </div>
                <div className="field" style={{ width: 100 }}>
                  <label>Process Name</label>
                  <input value={procName} onChange={(e) => setProcName(e.target.value)} />
                </div>
                <div className="field" style={{ width: 100 }}>
                  <label>Size (KB)</label>
                  <input
                    type="number"
                    min={16}
                    max={TOTAL_RAM}
                    step={16}
                    value={procSize}
                    onChange={(e) => setProcSize(Number(e.target.value))}
                  />
                </div>
                <button className="btn btn-primary" style={{ marginTop: 18 }} onClick={handleAllocate}>
                  <Plus size={15} /> Allocate
                </button>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">Memory Segments Table</div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Segment</th>
                      <th>Range (KB)</th>
                      <th>Size</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {segments.map((s) => (
                      <tr key={s.id}>
                        <td style={{ fontWeight: 600 }}>{s.name}</td>
                        <td className="mono">
                          {s.start} – {s.start + s.size}
                        </td>
                        <td className="mono">{s.size} KB</td>
                        <td>
                          <span className={`badge ${s.free ? 'badge-slate' : 'badge-cyan'}`}>
                            {s.free ? 'Free' : 'Allocated'}
                          </span>
                        </td>
                        <td>
                          {!s.free && s.id !== 'os' && (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => {
                                setSegments(deallocateMemory(segments, s.id));
                                setAllocError('');
                              }}
                            >
                              <Trash2 size={13} /> Free
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {subTab === 'paging' && (
        <>
          <div className="card">
            <div className="controls-row">
              <div className="field" style={{ flex: 1, minWidth: 260 }}>
                <label>Page Reference String (space or comma separated)</label>
                <input value={refString} onChange={(e) => setRefString(e.target.value)} />
              </div>
              <div className="field" style={{ width: 100 }}>
                <label>Frames</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={frameCount}
                  onChange={(e) => setFrameCount(Math.max(1, Math.min(8, Number(e.target.value) || 3)))}
                />
              </div>
              <div className="field">
                <label>Algorithm</label>
                <select value={pageAlgo} onChange={(e) => setPageAlgo(e.target.value)}>
                  {PAGE_ALGORITHMS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid-4">
            <div className="stat-card">
              <div className="stat-label">Total References</div>
              <div className="stat-value">{parsedPages.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Page Faults</div>
              <div className="stat-value" style={{ color: '#f43f5e' }}>
                {pagingResult.faults}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Page Hits</div>
              <div className="stat-value" style={{ color: '#10b981' }}>
                {pagingResult.hits}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Hit Ratio</div>
              <div className="stat-value" style={{ color: '#22d3ee' }}>
                {pagingResult.hitRatio}%
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Frame Trace ({pageAlgo})</div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ref</th>
                    {pagingResult.steps.map((s, idx) => (
                      <th key={idx} className="mono" style={{ textAlign: 'center' }}>
                        {s.page}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: frameCount }).map((_, fIdx) => (
                    <tr key={fIdx}>
                      <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                        F{fIdx}
                      </td>
                      {pagingResult.steps.map((s, sIdx) => (
                        <td key={sIdx} className="mono" style={{ textAlign: 'center' }}>
                          {s.frames[fIdx] !== null ? s.frames[fIdx] : '–'}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td style={{ fontWeight: 600 }}>Status</td>
                    {pagingResult.steps.map((s, sIdx) => (
                      <td key={sIdx} style={{ textAlign: 'center' }}>
                        <span className={`badge ${s.hit ? 'badge-emerald' : 'badge-rose'}`}>
                          {s.hit ? 'HIT' : 'FLT'}
                        </span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Algorithm Comparison ({frameCount} Frames)</div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Algorithm</th>
                    <th>Page Faults</th>
                    <th>Page Hits</th>
                    <th>Hit Ratio</th>
                    <th>Fault Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {pagingComparison.map((c) => (
                    <tr
                      key={c.id}
                      style={{
                        background: c.id === pageAlgo ? 'rgba(6, 182, 212, 0.08)' : undefined,
                      }}
                    >
                      <td style={{ fontWeight: c.id === pageAlgo ? 600 : 400 }}>{c.name}</td>
                      <td className="mono">{c.faults}</td>
                      <td className="mono">{c.hits}</td>
                      <td className="mono">{c.hitRatio}%</td>
                      <td className="mono">{c.faultRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

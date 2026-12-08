import {
  Cpu,
  ShieldAlert,
  MemoryStick,
  HardDrive,
  FolderTree,
  Activity,
  ArrowRight,
  Layers,
} from 'lucide-react';

const MODULES = [
  {
    id: 'cpu',
    title: 'CPU Scheduling',
    icon: Cpu,
    color: '#22d3ee',
    desc: 'FCFS, SJF, SRTF, Priority & Round Robin with animated Gantt charts and algorithm comparison.',
    tags: ['Gantt Chart', 'Preemptive', 'Metrics'],
  },
  {
    id: 'deadlock',
    title: 'Deadlock & Banker’s',
    icon: ShieldAlert,
    color: '#f43f5e',
    desc: 'Banker’s safety sequence solver, resource request validator, and interactive Resource Allocation Graph.',
    tags: ['Safety Check', 'RAG', 'Cycle Detection'],
  },
  {
    id: 'memory',
    title: 'Memory Management',
    icon: MemoryStick,
    color: '#a78bfa',
    desc: 'Contiguous allocation (First/Best/Worst/Next Fit + Compaction) and Page Replacement (FIFO, LRU, OPT, Clock).',
    tags: ['Fragmentation', 'Page Faults', 'Frames'],
  },
  {
    id: 'disk',
    title: 'Disk Management',
    icon: HardDrive,
    color: '#f59e0b',
    desc: 'FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK head movement visualizer with seek time analytics.',
    tags: ['Seek Trajectory', 'Elevator', 'SVG Plot'],
  },
  {
    id: 'filesystem',
    title: 'File System Simulator',
    icon: FolderTree,
    color: '#10b981',
    desc: 'Hierarchical directory explorer, Contiguous / Linked / Indexed block allocation, and interactive shell.',
    tags: ['i-node / FAT', 'Block Map', 'Terminal'],
  },
  {
    id: 'taskmanager',
    title: 'PC Task Manager',
    icon: Activity,
    color: '#3b82f6',
    desc: 'Monitor your real PC processes, CPU & RAM usage via the local Node agent (with simulated fallback).',
    tags: ['Live Telemetry', 'Process Table', 'Charts'],
  },
];

export default function Dashboard({ onSelectTab, agentConnected, sysInfo }) {
  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Layers size={24} color="#22d3ee" />
            KernelOS Studio
          </h1>
          <p className="page-desc">
            Interactive Operating System algorithms workbench &amp; live host system monitor.
          </p>
        </div>
        <span className={`badge ${agentConnected ? 'badge-emerald' : 'badge-amber'}`}>
          {agentConnected ? 'Live PC Telemetry Active' : 'Standalone Simulation Mode'}
        </span>
      </div>

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">OS Modules</div>
          <div className="stat-value" style={{ color: '#22d3ee' }}>6</div>
          <div className="stat-sub">CPU, Deadlock, Mem, Disk, FS, Task</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Algorithms</div>
          <div className="stat-value" style={{ color: '#a78bfa' }}>20+</div>
          <div className="stat-sub">Step-by-step &amp; visual traces</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Host CPU</div>
          <div className="stat-value" style={{ color: '#10b981' }}>
            {sysInfo ? `${sysInfo.cpuUsage}%` : `${navigator.hardwareConcurrency || 4} Cores`}
          </div>
          <div className="stat-sub">
            {sysInfo ? sysInfo.hostname : 'Browser hardware report'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Host Memory</div>
          <div className="stat-value" style={{ color: '#f59e0b' }}>
            {sysInfo
              ? `${Math.round((sysInfo.usedMem / sysInfo.totalMem) * 100)}%`
              : navigator.deviceMemory
              ? `${navigator.deviceMemory} GB`
              : 'Sim'}
          </div>
          <div className="stat-sub">
            {sysInfo
              ? `${(sysInfo.usedMem / 1024 ** 3).toFixed(1)} / ${(sysInfo.totalMem / 1024 ** 3).toFixed(1)} GB`
              : 'Start agent for live RAM'}
          </div>
        </div>
      </div>

      <div className="grid-3">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.id}
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                cursor: 'pointer',
                transition: 'border-color 0.16s ease, transform 0.16s ease',
              }}
              onClick={() => onSelectTab(m.id)}
            >
              <div>
                <div className="card-header" style={{ marginBottom: 10 }}>
                  <div className="card-title">
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        background: `${m.color}20`,
                        color: m.color,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={18} />
                    </span>
                    {m.title}
                  </div>
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {m.desc}
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {m.tags.map((t) => (
                    <span key={t} className="badge badge-slate" style={{ fontSize: '0.68rem' }}>
                      {t}
                    </span>
                  ))}
                </div>
                <ArrowRight size={16} color="var(--text-muted)" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

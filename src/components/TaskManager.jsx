import { useState, useEffect, useMemo } from 'react';
import { Activity, Search, RefreshCw, XCircle, Server, Cpu } from 'lucide-react';

const SIM_PROCESSES = [
  { pid: 1024, name: 'System Idle / Kernel', cpu: 2.1, memMb: 142.5, threads: 18, status: 'Running' },
  { pid: 2480, name: 'chrome.exe', cpu: 14.6, memMb: 1240.2, threads: 34, status: 'Running' },
  { pid: 3112, name: 'Code.exe', cpu: 8.4, memMb: 785.0, threads: 22, status: 'Running' },
  { pid: 4096, name: 'node.exe (Vite)', cpu: 3.8, memMb: 215.4, threads: 11, status: 'Running' },
  { pid: 5120, name: 'explorer.exe', cpu: 1.5, memMb: 184.0, threads: 16, status: 'Running' },
  { pid: 6428, name: 'Terminal.exe', cpu: 0.9, memMb: 96.8, threads: 7, status: 'Running' },
  { pid: 7890, name: 'Memory Compression', cpu: 0.4, memMb: 312.0, threads: 4, status: 'Running' },
];

function Sparkline({ data, color, max = 100 }) {
  const w = 280;
  const h = 64;
  if (data.length < 2) return null;
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - Math.min(1, Math.max(0, v / max)) * (h - 8) - 4;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 64 }}>
      <polyline fill="none" stroke={color} strokeWidth="2.2" points={points} />
    </svg>
  );
}

function formatUptime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

export default function TaskManager({ agentConnected, sysInfo, onRefreshSystem }) {
  const [processes, setProcesses] = useState([]);
  const [simProcs, setSimProcs] = useState(SIM_PROCESSES);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('memMb');
  const [cpuHistory, setCpuHistory] = useState([22, 26, 24, 29, 25]);
  const [memHistory, setMemHistory] = useState([54, 55, 55, 56, 55]);
  const [statusMsg, setStatusMsg] = useState('');

  const fetchProcesses = async () => {
    if (!agentConnected) return;
    try {
      const res = await fetch('/api/processes');
      if (res.ok) {
        const data = await res.json();
        setProcesses(data.processes || []);
      }
    } catch {
      // Fallback handled by agentConnected flag
    }
  };

  useEffect(() => {
    fetchProcesses();
    const id = setInterval(() => {
      if (agentConnected) {
        fetchProcesses();
      } else {
        setSimProcs((prev) =>
          prev.map((p) => ({
            ...p,
            cpu: Math.max(0.1, +(p.cpu + (Math.random() - 0.5) * 2).toFixed(1)),
          }))
        );
      }
    }, 2000);
    return () => clearInterval(id);
  }, [agentConnected]);

  useEffect(() => {
    if (sysInfo) {
      setCpuHistory((prev) => [...prev.slice(-24), sysInfo.cpuUsage]);
      const memPct = Math.round((sysInfo.usedMem / sysInfo.totalMem) * 100);
      setMemHistory((prev) => [...prev.slice(-24), memPct]);
    } else {
      setCpuHistory((prev) => [...prev.slice(-24), Math.round(18 + Math.random() * 18)]);
      setMemHistory((prev) => [...prev.slice(-24), 52 + Math.round(Math.random() * 6)]);
    }
  }, [sysInfo, simProcs]);

  const activeList = agentConnected ? processes : simProcs;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...activeList]
      .filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.pid).includes(q))
      .sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0));
  }, [activeList, search, sortBy]);

  const handleKill = async (pid, name) => {
    if (!agentConnected) {
      setSimProcs((prev) => prev.filter((p) => p.pid !== pid));
      setStatusMsg(`Terminated simulated process ${name} (PID ${pid}).`);
      return;
    }
    if (!window.confirm(`End host PC process "${name}" (PID ${pid})?`)) return;
    try {
      const res = await fetch('/api/processes/kill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pid }),
      });
      const data = await res.json();
      if (data.ok) {
        setStatusMsg(`Terminated process ${name} (PID ${pid}).`);
        fetchProcesses();
      } else {
        setStatusMsg(`Failed to end process: ${data.error}`);
      }
    } catch (e) {
      setStatusMsg(`Error: ${e.message}`);
    }
  };

  const memPct = sysInfo
    ? Math.round((sysInfo.usedMem / sysInfo.totalMem) * 100)
    : memHistory[memHistory.length - 1];
  const cpuPct = sysInfo ? sysInfo.cpuUsage : cpuHistory[cpuHistory.length - 1];

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Activity size={24} color="#3b82f6" />
            PC Task Manager
          </h1>
          <p className="page-desc">
            Real-time host PC process monitor, CPU/Memory telemetry, and process control.
          </p>
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => {
            onRefreshSystem();
            fetchProcesses();
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {!agentConnected && (
        <div className="alert alert-info">
          <Server size={18} />
          <div>
            <strong>Simulated Mode:</strong> Browser security blocks direct OS process access. To stream your{' '}
            <strong>real PC processes, CPU &amp; RAM</strong>, run{' '}
            <code className="mono">npm run server</code> in <code className="mono">os-simulator</code>.
          </div>
        </div>
      )}

      {statusMsg && <div className="alert alert-warning">{statusMsg}</div>}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Cpu size={16} color="#22d3ee" /> CPU Utilization
            </div>
            <span className="mono" style={{ fontSize: '1.2rem', fontWeight: 700, color: '#22d3ee' }}>
              {cpuPct}%
            </span>
          </div>
          <Sparkline data={cpuHistory} color="#22d3ee" />
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 8 }}>
            {sysInfo
              ? `${sysInfo.cpuModel} • ${sysInfo.cores} Logical Cores`
              : `Browser reported: ${navigator.hardwareConcurrency || 4} Logical Cores`}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Memory Usage</div>
            <span className="mono" style={{ fontSize: '1.2rem', fontWeight: 700, color: '#a78bfa' }}>
              {memPct}%
            </span>
          </div>
          <Sparkline data={memHistory} color="#a78bfa" />
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 8 }}>
            {sysInfo
              ? `${(sysInfo.usedMem / 1024 ** 3).toFixed(2)} GB / ${(sysInfo.totalMem / 1024 ** 3).toFixed(2)} GB • Uptime: ${formatUptime(sysInfo.uptime)}`
              : `Device Memory: ~${navigator.deviceMemory || 8} GB (Simulated telemetry)`}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            Active Processes ({filtered.length})
            <span className={`badge ${agentConnected ? 'badge-emerald' : 'badge-amber'}`}>
              {agentConnected ? 'Live PC' : 'Simulated'}
            </span>
          </div>
          <div className="controls-row">
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }}
              />
              <input
                placeholder="Filter by name or PID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingLeft: 30, width: 210 }}
              />
            </div>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="memMb">Sort by Memory</option>
              <option value="cpu">Sort by CPU</option>
              <option value="pid">Sort by PID</option>
            </select>
          </div>
        </div>

        <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>PID</th>
                <th>Process Name</th>
                <th>CPU</th>
                <th>Memory (MB)</th>
                <th>Threads</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.pid}>
                  <td className="mono">{p.pid}</td>
                  <td style={{ fontWeight: 500 }}>{p.name}</td>
                  <td className="mono">{p.cpu}</td>
                  <td className="mono">{p.memMb} MB</td>
                  <td className="mono">{p.threads}</td>
                  <td>
                    <span className="badge badge-emerald">{p.status}</span>
                  </td>
                  <td>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleKill(p.pid, p.name)}
                    >
                      <XCircle size={13} /> End Task
                    </button>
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

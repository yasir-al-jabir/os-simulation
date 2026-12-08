import {
  Cpu,
  ShieldAlert,
  MemoryStick,
  HardDrive,
  FolderTree,
  Activity,
  LayoutDashboard,
  Terminal,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, badge: null },
  { id: 'cpu', label: 'CPU Scheduling', icon: Cpu, badge: '5 Algos' },
  { id: 'deadlock', label: 'Deadlock & Banker', icon: ShieldAlert, badge: 'RAG' },
  { id: 'memory', label: 'Memory Manager', icon: MemoryStick, badge: 'Paging' },
  { id: 'disk', label: 'Disk Scheduling', icon: HardDrive, badge: '6 Algos' },
  { id: 'filesystem', label: 'File System', icon: FolderTree, badge: 'Shell' },
  { id: 'taskmanager', label: 'PC Task Manager', icon: Activity, badge: 'Live' },
];

export default function Sidebar({ activeTab, onSelectTab, agentConnected }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Terminal size={20} />
        </div>
        <div>
          <div className="brand-title">KernelOS Studio</div>
          <div className="brand-sub">OS Algorithm Simulator</div>
        </div>
      </div>

      <div className="nav-section-label">Kernel Modules</div>
      <nav className="nav-list">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={18} />
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge && (
                <span
                  className={`badge ${
                    item.id === 'taskmanager'
                      ? agentConnected
                        ? 'badge-emerald'
                        : 'badge-amber'
                      : 'badge-slate'
                  }`}
                  style={{ fontSize: '0.66rem', padding: '2px 7px' }}
                >
                  {item.id === 'taskmanager'
                    ? agentConnected
                      ? 'PC Live'
                      : 'Sim'
                    : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: agentConnected ? '#10b981' : '#f59e0b',
              display: 'inline-block',
            }}
          />
          <span>
            {agentConnected ? 'Host PC Agent Online' : 'Host Agent Offline (Sim)'}
          </span>
        </div>
        <div style={{ fontSize: '0.7rem' }}>
          Run <code style={{ color: '#22d3ee' }}>npm run server</code> for live PC telemetry
        </div>
      </div>
    </aside>
  );
}

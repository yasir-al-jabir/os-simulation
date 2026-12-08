import { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import CpuScheduler from './components/CpuScheduler';
import DeadlockManager from './components/DeadlockManager';
import MemoryManager from './components/MemoryManager';
import DiskManager from './components/DiskManager';
import FileSystemSim from './components/FileSystemSim';
import TaskManager from './components/TaskManager';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [agentConnected, setAgentConnected] = useState(false);
  const [sysInfo, setSysInfo] = useState(null);

  const pollSystem = useCallback(async () => {
    try {
      const res = await fetch('/api/system');
      if (res.ok) {
        const data = await res.json();
        setSysInfo(data);
        setAgentConnected(true);
        return;
      }
    } catch {
      // Agent offline
    }
    setAgentConnected(false);
    setSysInfo(null);
  }, []);

  useEffect(() => {
    pollSystem();
    const id = setInterval(pollSystem, 2500);
    return () => clearInterval(id);
  }, [pollSystem]);

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        agentConnected={agentConnected}
      />
      <main className="main-content">
        {activeTab === 'dashboard' && (
          <Dashboard
            onSelectTab={setActiveTab}
            agentConnected={agentConnected}
            sysInfo={sysInfo}
          />
        )}
        {activeTab === 'cpu' && <CpuScheduler />}
        {activeTab === 'deadlock' && <DeadlockManager />}
        {activeTab === 'memory' && <MemoryManager />}
        {activeTab === 'disk' && <DiskManager />}
        {activeTab === 'filesystem' && <FileSystemSim />}
        {activeTab === 'taskmanager' && (
          <TaskManager
            agentConnected={agentConnected}
            sysInfo={sysInfo}
            onRefreshSystem={pollSystem}
          />
        )}
      </main>
    </div>
  );
}

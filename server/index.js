import http from 'node:http';
import os from 'node:os';
import { execFile } from 'node:child_process';

const PORT = 3001;

// Track CPU usage delta across 1-second samples
let prevCpuInfo = os.cpus();
let latestCpuUsage = 0;

function sampleCpu() {
  const current = os.cpus();
  let idleDiff = 0;
  let totalDiff = 0;

  for (let i = 0; i < current.length; i++) {
    const prevTimes = prevCpuInfo[i]?.times || current[i].times;
    const currTimes = current[i].times;

    const prevTotal = Object.values(prevTimes).reduce((a, b) => a + b, 0);
    const currTotal = Object.values(currTimes).reduce((a, b) => a + b, 0);

    idleDiff += currTimes.idle - prevTimes.idle;
    totalDiff += currTotal - prevTotal;
  }

  prevCpuInfo = current;
  if (totalDiff > 0) {
    latestCpuUsage = Math.max(0, Math.min(100, Math.round(((totalDiff - idleDiff) / totalDiff) * 100)));
  }
}

setInterval(sampleCpu, 1000);

function getProcesses() {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      const psCmd =
        'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 60 Id,ProcessName,CPU,WorkingSet64,@{Name="ThreadsCount";Expression={$_.Threads.Count}} | ConvertTo-Json -Compress';
      execFile(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd],
        { timeout: 4000, maxBuffer: 1024 * 1024 },
        (err, stdout) => {
          if (err || !stdout) return resolve([]);
          try {
            const parsed = JSON.parse(stdout);
            const list = Array.isArray(parsed) ? parsed : [parsed];
            resolve(
              list.map((p) => ({
                pid: p.Id,
                name: p.ProcessName,
                cpu: p.CPU ? +Number(p.CPU).toFixed(1) : 0,
                memMb: p.WorkingSet64 ? +(p.WorkingSet64 / (1024 * 1024)).toFixed(1) : 0,
                threads: p.ThreadsCount || 1,
                status: 'Running',
              }))
            );
          } catch {
            resolve([]);
          }
        }
      );
    } else {
      execFile('ps', ['-eo', 'pid,comm,%cpu,rss', '--sort=-rss'], { timeout: 3000 }, (err, stdout) => {
        if (err || !stdout) return resolve([]);
        const lines = stdout.trim().split('\n').slice(1, 61);
        resolve(
          lines.map((line) => {
            const parts = line.trim().split(/\s+/);
            return {
              pid: Number(parts[0]),
              name: parts[1],
              cpu: Number(parts[2]) || 0,
              memMb: +((Number(parts[3]) || 0) / 1024).toFixed(1),
              threads: 1,
              status: 'Running',
            };
          })
        );
      });
    }
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (req.url === '/api/system' && req.method === 'GET') {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const cpus = os.cpus();
    return sendJson(res, 200, {
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()} (${os.arch()})`,
      cpuModel: cpus[0]?.model || 'Unknown CPU',
      cores: cpus.length,
      cpuUsage: latestCpuUsage,
      totalMem,
      freeMem,
      usedMem: totalMem - freeMem,
      uptime: os.uptime(),
    });
  }

  if (req.url === '/api/processes' && req.method === 'GET') {
    const processes = await getProcesses();
    return sendJson(res, 200, { processes });
  }

  if (req.url === '/api/processes/kill' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        const { pid } = JSON.parse(body || '{}');
        const numPid = Number(pid);
        if (!numPid || numPid <= 4 || numPid === process.pid) {
          return sendJson(res, 400, { ok: false, error: 'Protected or invalid PID' });
        }
        process.kill(numPid);
        return sendJson(res, 200, { ok: true });
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: e.message });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`KernelOS PC Telemetry Agent listening on http://localhost:${PORT}`);
});

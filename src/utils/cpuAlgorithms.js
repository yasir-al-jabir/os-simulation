export const PROCESS_COLORS = [
  '#22d3ee',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#60a5fa',
  '#f472b6',
  '#4ade80',
];

export const CPU_ALGORITHMS = [
  { id: 'FCFS', name: 'FCFS (First-Come, First-Served)', preemptive: false },
  { id: 'SJF', name: 'SJF (Shortest Job First)', preemptive: false },
  { id: 'SRTF', name: 'SRTF (Shortest Remaining Time First)', preemptive: true },
  { id: 'PRIORITY_NP', name: 'Priority (Non-Preemptive)', preemptive: false },
  { id: 'PRIORITY_P', name: 'Priority (Preemptive)', preemptive: true },
  { id: 'RR', name: 'Round Robin (RR)', preemptive: true },
];

function mergeTimeline(raw) {
  if (!raw.length) return [];
  const merged = [{ ...raw[0] }];
  for (let i = 1; i < raw.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = raw[i];
    if (prev.pid === curr.pid && prev.idle === curr.idle && prev.end === curr.start) {
      prev.end = curr.end;
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function finalizeStats(procs, timeline) {
  const totalTime = timeline.length ? timeline[timeline.length - 1].end : 0;
  const busyTime = timeline
    .filter((b) => !b.idle)
    .reduce((acc, b) => acc + (b.end - b.start), 0);

  const results = procs.map((p) => {
    const tat = p.completion - p.arrival;
    const wt = tat - p.burst;
    const rt = p.firstStart - p.arrival;
    return {
      pid: p.pid,
      arrival: p.arrival,
      burst: p.burst,
      priority: p.priority,
      completion: p.completion,
      turnaround: tat,
      waiting: wt,
      response: rt,
      color: p.color,
    };
  });

  const n = results.length || 1;
  return {
    timeline: mergeTimeline(timeline),
    results,
    metrics: {
      avgWaiting: +(results.reduce((s, r) => s + r.waiting, 0) / n).toFixed(2),
      avgTurnaround: +(results.reduce((s, r) => s + r.turnaround, 0) / n).toFixed(2),
      avgResponse: +(results.reduce((s, r) => s + r.response, 0) / n).toFixed(2),
      cpuUtilization: totalTime > 0 ? +((busyTime / totalTime) * 100).toFixed(1) : 0,
      throughput: totalTime > 0 ? +(results.length / totalTime).toFixed(3) : 0,
      totalTime,
    },
  };
}

export function runCpuSchedule(processes, algorithm, quantum = 2) {
  if (!processes.length) {
    return {
      timeline: [],
      results: [],
      metrics: {
        avgWaiting: 0,
        avgTurnaround: 0,
        avgResponse: 0,
        cpuUtilization: 0,
        throughput: 0,
        totalTime: 0,
      },
    };
  }

  const procs = processes.map((p, idx) => ({
    pid: p.pid,
    arrival: Math.max(0, Number(p.arrival) || 0),
    burst: Math.max(1, Number(p.burst) || 1),
    priority: Number(p.priority) || 1,
    remaining: Math.max(1, Number(p.burst) || 1),
    firstStart: null,
    completion: 0,
    color: p.color || PROCESS_COLORS[idx % PROCESS_COLORS.length],
  }));

  const timeline = [];
  let time = 0;

  if (algorithm === 'FCFS') {
    const sorted = [...procs].sort((a, b) => a.arrival - b.arrival);
    for (const p of sorted) {
      if (time < p.arrival) {
        timeline.push({ pid: 'IDLE', start: time, end: p.arrival, idle: true });
        time = p.arrival;
      }
      p.firstStart = time;
      timeline.push({ pid: p.pid, start: time, end: time + p.burst, color: p.color, idle: false });
      time += p.burst;
      p.completion = time;
    }
    return finalizeStats(procs, timeline);
  }

  if (algorithm === 'SJF' || algorithm === 'PRIORITY_NP') {
    const done = new Set();
    while (done.size < procs.length) {
      const ready = procs.filter((p) => !done.has(p.pid) && p.arrival <= time);
      if (!ready.length) {
        const nextArrival = Math.min(...procs.filter((p) => !done.has(p.pid)).map((p) => p.arrival));
        timeline.push({ pid: 'IDLE', start: time, end: nextArrival, idle: true });
        time = nextArrival;
        continue;
      }
      ready.sort((a, b) =>
        algorithm === 'SJF'
          ? a.burst - b.burst || a.arrival - b.arrival
          : a.priority - b.priority || a.arrival - b.arrival
      );
      const p = ready[0];
      p.firstStart = time;
      timeline.push({ pid: p.pid, start: time, end: time + p.burst, color: p.color, idle: false });
      time += p.burst;
      p.completion = time;
      done.add(p.pid);
    }
    return finalizeStats(procs, timeline);
  }

  if (algorithm === 'SRTF' || algorithm === 'PRIORITY_P') {
    let completed = 0;
    while (completed < procs.length) {
      const ready = procs.filter((p) => p.remaining > 0 && p.arrival <= time);
      if (!ready.length) {
        const nextArrival = Math.min(...procs.filter((p) => p.remaining > 0).map((p) => p.arrival));
        timeline.push({ pid: 'IDLE', start: time, end: nextArrival, idle: true });
        time = nextArrival;
        continue;
      }
      ready.sort((a, b) =>
        algorithm === 'SRTF'
          ? a.remaining - b.remaining || a.arrival - b.arrival
          : a.priority - b.priority || a.arrival - b.arrival
      );
      const p = ready[0];
      if (p.firstStart === null) p.firstStart = time;
      timeline.push({ pid: p.pid, start: time, end: time + 1, color: p.color, idle: false });
      p.remaining -= 1;
      time += 1;
      if (p.remaining === 0) {
        p.completion = time;
        completed += 1;
      }
    }
    return finalizeStats(procs, timeline);
  }

  if (algorithm === 'RR') {
    const q = Math.max(1, Number(quantum) || 2);
    const sorted = [...procs].sort((a, b) => a.arrival - b.arrival);
    const queue = [];
    let idx = 0;

    while (idx < sorted.length || queue.length > 0) {
      if (!queue.length) {
        const nextArrival = sorted[idx].arrival;
        if (time < nextArrival) {
          timeline.push({ pid: 'IDLE', start: time, end: nextArrival, idle: true });
          time = nextArrival;
        }
        while (idx < sorted.length && sorted[idx].arrival <= time) {
          queue.push(sorted[idx++]);
        }
      }

      const p = queue.shift();
      if (p.firstStart === null) p.firstStart = time;
      const slice = Math.min(q, p.remaining);
      timeline.push({ pid: p.pid, start: time, end: time + slice, color: p.color, idle: false });
      time += slice;
      p.remaining -= slice;

      while (idx < sorted.length && sorted[idx].arrival <= time) {
        queue.push(sorted[idx++]);
      }

      if (p.remaining > 0) {
        queue.push(p);
      } else {
        p.completion = time;
      }
    }
    return finalizeStats(procs, timeline);
  }

  return finalizeStats(procs, timeline);
}

export function compareAllCpuAlgorithms(processes, quantum = 2) {
  return CPU_ALGORITHMS.map((algo) => {
    const out = runCpuSchedule(processes, algo.id, quantum);
    return {
      id: algo.id,
      name: algo.name,
      ...out.metrics,
    };
  });
}

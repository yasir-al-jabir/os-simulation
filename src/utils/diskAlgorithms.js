export const DISK_ALGORITHMS = [
  { id: 'FCFS', name: 'FCFS (First-Come, First-Served)' },
  { id: 'SSTF', name: 'SSTF (Shortest Seek Time First)' },
  { id: 'SCAN', name: 'SCAN (Elevator)' },
  { id: 'CSCAN', name: 'C-SCAN (Circular SCAN)' },
  { id: 'LOOK', name: 'LOOK' },
  { id: 'CLOOK', name: 'C-LOOK' },
];

export function runDiskSchedule(requests, head, diskSize, algorithm, direction = 'up') {
  const maxTrack = Math.max(10, Number(diskSize) || 200) - 1;
  const startHead = Math.min(maxTrack, Math.max(0, Number(head) || 0));
  const cleanReqs = requests
    .map((r) => Math.min(maxTrack, Math.max(0, Number(r))))
    .filter((n) => !Number.isNaN(n));

  let order = [startHead];

  if (algorithm === 'FCFS') {
    order = [startHead, ...cleanReqs];
  } else if (algorithm === 'SSTF') {
    const remaining = [...cleanReqs];
    let cur = startHead;
    while (remaining.length) {
      let bestIdx = 0;
      let bestDist = Infinity;
      remaining.forEach((r, idx) => {
        const d = Math.abs(r - cur);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      cur = remaining.splice(bestIdx, 1)[0];
      order.push(cur);
    }
  } else {
    const left = cleanReqs.filter((r) => r < startHead).sort((a, b) => a - b);
    const right = cleanReqs.filter((r) => r >= startHead).sort((a, b) => a - b);

    if (algorithm === 'SCAN') {
      if (direction === 'up') {
        order = [startHead, ...right];
        if (left.length) {
          if (order[order.length - 1] !== maxTrack) order.push(maxTrack);
          order.push(...left.reverse());
        }
      } else {
        order = [startHead, ...left.reverse()];
        if (right.length) {
          if (order[order.length - 1] !== 0) order.push(0);
          order.push(...right);
        }
      }
    } else if (algorithm === 'CSCAN') {
      if (direction === 'up') {
        order = [startHead, ...right];
        if (left.length) {
          if (order[order.length - 1] !== maxTrack) order.push(maxTrack);
          order.push(0, ...left);
        }
      } else {
        order = [startHead, ...left.reverse()];
        if (right.length) {
          if (order[order.length - 1] !== 0) order.push(0);
          order.push(maxTrack, ...right.reverse());
        }
      }
    } else if (algorithm === 'LOOK') {
      if (direction === 'up') {
        order = [startHead, ...right, ...left.reverse()];
      } else {
        order = [startHead, ...left.reverse(), ...right];
      }
    } else if (algorithm === 'CLOOK') {
      if (direction === 'up') {
        order = [startHead, ...right, ...left];
      } else {
        order = [startHead, ...left.reverse(), ...right.reverse()];
      }
    }
  }

  const steps = [];
  let totalSeek = 0;
  for (let i = 1; i < order.length; i++) {
    const dist = Math.abs(order[i] - order[i - 1]);
    totalSeek += dist;
    steps.push({ from: order[i - 1], to: order[i], dist });
  }

  return {
    order,
    steps,
    totalSeek,
    avgSeek: cleanReqs.length ? +(totalSeek / cleanReqs.length).toFixed(2) : 0,
  };
}

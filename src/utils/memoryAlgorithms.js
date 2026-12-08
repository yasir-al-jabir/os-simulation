const SEG_COLORS = ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#f472b6'];

export function coalesceSegments(segments) {
  const result = [];
  for (const seg of segments) {
    const prev = result[result.length - 1];
    if (prev && prev.free && seg.free) {
      prev.size += seg.size;
    } else {
      result.push({ ...seg });
    }
  }
  return result;
}

export function allocateMemory(segments, name, size, strategy, lastIdx = 0) {
  const reqSize = Math.max(1, Number(size) || 1);
  let targetIdx = -1;

  if (strategy === 'FIRST_FIT') {
    targetIdx = segments.findIndex((s) => s.free && s.size >= reqSize);
  } else if (strategy === 'BEST_FIT') {
    let bestSize = Infinity;
    segments.forEach((s, idx) => {
      if (s.free && s.size >= reqSize && s.size < bestSize) {
        bestSize = s.size;
        targetIdx = idx;
      }
    });
  } else if (strategy === 'WORST_FIT') {
    let worstSize = -1;
    segments.forEach((s, idx) => {
      if (s.free && s.size >= reqSize && s.size > worstSize) {
        worstSize = s.size;
        targetIdx = idx;
      }
    });
  } else if (strategy === 'NEXT_FIT') {
    const n = segments.length;
    for (let offset = 0; offset < n; offset++) {
      const idx = (lastIdx + offset) % n;
      if (segments[idx].free && segments[idx].size >= reqSize) {
        targetIdx = idx;
        break;
      }
    }
  }

  if (targetIdx === -1) {
    return { success: false, segments, nextIdx: lastIdx };
  }

  const target = segments[targetIdx];
  const colorIdx = segments.filter((s) => !s.free).length % SEG_COLORS.length;
  const allocated = {
    id: `${name}-${Date.now()}`,
    name,
    start: target.start,
    size: reqSize,
    free: false,
    color: SEG_COLORS[colorIdx],
  };

  const nextSegments = [...segments];
  if (target.size > reqSize) {
    nextSegments.splice(targetIdx, 1, allocated, {
      id: `free-${Date.now()}`,
      name: 'Free',
      start: target.start + reqSize,
      size: target.size - reqSize,
      free: true,
    });
  } else {
    nextSegments.splice(targetIdx, 1, allocated);
  }

  return { success: true, segments: nextSegments, nextIdx: targetIdx };
}

export function deallocateMemory(segments, id) {
  const updated = segments.map((s) =>
    s.id === id ? { ...s, name: 'Free', free: true, color: undefined } : s
  );
  return coalesceSegments(updated);
}

export function compactMemory(segments, totalSize) {
  const used = segments.filter((s) => !s.free);
  let cursor = 0;
  const compacted = used.map((s) => {
    const next = { ...s, start: cursor };
    cursor += s.size;
    return next;
  });
  if (cursor < totalSize) {
    compacted.push({
      id: `free-compact-${Date.now()}`,
      name: 'Free',
      start: cursor,
      size: totalSize - cursor,
      free: true,
    });
  }
  return compacted;
}

export const PAGE_ALGORITHMS = [
  { id: 'FIFO', name: 'FIFO (First-In, First-Out)' },
  { id: 'LRU', name: 'LRU (Least Recently Used)' },
  { id: 'OPT', name: 'Optimal (Belady’s)' },
  { id: 'CLOCK', name: 'Clock (Second Chance)' },
];

export function runPageReplacement(pages, frameCount, algorithm) {
  const cap = Math.max(1, Number(frameCount) || 3);
  const frames = Array(cap).fill(null);
  const steps = [];
  let faults = 0;
  let hits = 0;

  // Auxiliary structures
  let fifoQueue = [];
  let lastUsed = new Map();
  let refBits = Array(cap).fill(0);
  let clockPtr = 0;

  pages.forEach((page, stepIdx) => {
    const existingIdx = frames.indexOf(page);
    if (existingIdx !== -1) {
      hits += 1;
      lastUsed.set(page, stepIdx);
      refBits[existingIdx] = 1;
      steps.push({
        page,
        frames: [...frames],
        hit: true,
        replaced: null,
      });
      return;
    }

    faults += 1;
    let replaceIdx = frames.indexOf(null);
    let replacedPage = null;

    if (replaceIdx === -1) {
      if (algorithm === 'FIFO') {
        const victim = fifoQueue.shift();
        replaceIdx = frames.indexOf(victim);
        replacedPage = victim;
      } else if (algorithm === 'LRU') {
        let oldestStep = Infinity;
        frames.forEach((p, idx) => {
          const usedAt = lastUsed.get(p) ?? -1;
          if (usedAt < oldestStep) {
            oldestStep = usedAt;
            replaceIdx = idx;
          }
        });
        replacedPage = frames[replaceIdx];
      } else if (algorithm === 'OPT') {
        let farthest = -1;
        frames.forEach((p, idx) => {
          const nextUse = pages.indexOf(p, stepIdx + 1);
          if (nextUse === -1) {
            farthest = Infinity;
            replaceIdx = idx;
          } else if (nextUse > farthest) {
            farthest = nextUse;
            replaceIdx = idx;
          }
        });
        replacedPage = frames[replaceIdx];
      } else if (algorithm === 'CLOCK') {
        while (refBits[clockPtr] === 1) {
          refBits[clockPtr] = 0;
          clockPtr = (clockPtr + 1) % cap;
        }
        replaceIdx = clockPtr;
        replacedPage = frames[replaceIdx];
        clockPtr = (clockPtr + 1) % cap;
      }
    }

    frames[replaceIdx] = page;
    fifoQueue.push(page);
    lastUsed.set(page, stepIdx);
    refBits[replaceIdx] = 1;

    steps.push({
      page,
      frames: [...frames],
      hit: false,
      replaced: replacedPage,
    });
  });

  const total = pages.length || 1;
  return {
    steps,
    faults,
    hits,
    hitRatio: +((hits / total) * 100).toFixed(1),
    faultRate: +((faults / total) * 100).toFixed(1),
  };
}

export function computeNeedMatrix(max, allocation) {
  return max.map((row, i) =>
    row.map((val, j) => Math.max(0, (Number(val) || 0) - (Number(allocation[i]?.[j]) || 0)))
  );
}

export function runBankersSafety(allocation, max, available) {
  const n = allocation.length;
  const m = available.length;
  const need = computeNeedMatrix(max, allocation);

  const work = available.map((v) => Number(v) || 0);
  const finish = Array(n).fill(false);
  const safeSequence = [];
  const steps = [];

  let progress = true;
  while (safeSequence.length < n && progress) {
    progress = false;
    for (let i = 0; i < n; i++) {
      if (finish[i]) continue;
      const canRun = need[i].every((val, j) => val <= work[j]);
      if (canRun) {
        const beforeWork = [...work];
        for (let j = 0; j < m; j++) {
          work[j] += Number(allocation[i][j]) || 0;
        }
        finish[i] = true;
        safeSequence.push(`P${i}`);
        steps.push({
          process: `P${i}`,
          need: [...need[i]],
          workBefore: beforeWork,
          workAfter: [...work],
        });
        progress = true;
      }
    }
  }

  const deadlocked = finish
    .map((done, idx) => (!done ? `P${idx}` : null))
    .filter(Boolean);

  return {
    safe: safeSequence.length === n,
    safeSequence,
    deadlocked,
    need,
    steps,
  };
}

export function testResourceRequest(allocation, max, available, procIndex, request) {
  const need = computeNeedMatrix(max, allocation);
  const req = request.map((v) => Math.max(0, Number(v) || 0));

  for (let j = 0; j < req.length; j++) {
    if (req[j] > need[procIndex][j]) {
      return {
        granted: false,
        reason: `Request exceeds P${procIndex}'s maximum remaining need at R${j} (${req[j]} > ${need[procIndex][j]}).`,
      };
    }
    if (req[j] > available[j]) {
      return {
        granted: false,
        reason: `Insufficient available resources at R${j} (${req[j]} > ${available[j]}). P${procIndex} must wait.`,
      };
    }
  }

  const nextAvail = available.map((v, j) => v - req[j]);
  const nextAlloc = allocation.map((row, i) =>
    i === procIndex ? row.map((v, j) => v + req[j]) : [...row]
  );

  const check = runBankersSafety(nextAlloc, max, nextAvail);
  if (check.safe) {
    return {
      granted: true,
      reason: `Request granted safely! New Safe Sequence: ${check.safeSequence.join(' → ')}`,
      nextAlloc,
      nextAvail,
      check,
    };
  }

  return {
    granted: false,
    reason: `Granting request would lead to an UNSAFE state (blocked: ${check.deadlocked.join(', ')}). Request denied.`,
    check,
  };
}

export function detectRagCycle(numProcs, numRes, allocationEdges, requestEdges) {
  // Build Wait-For Graph: P_i -> P_j if P_i requests R_k and R_k is allocated to P_j
  const adj = Array.from({ length: numProcs }, () => new Set());
  for (const [pReq, r] of requestEdges) {
    for (const [rAlloc, pHold] of allocationEdges) {
      if (r === rAlloc && pReq !== pHold) {
        adj[pReq].add(pHold);
      }
    }
  }

  const state = Array(numProcs).fill(0); // 0=unvisited, 1=visiting, 2=visited
  const parent = Array(numProcs).fill(-1);
  let cycle = null;

  function dfs(u) {
    state[u] = 1;
    for (const v of adj[u]) {
      if (state[v] === 1) {
        const path = [v, u];
        let cur = u;
        while (cur !== v && parent[cur] !== -1) {
          cur = parent[cur];
          path.push(cur);
        }
        cycle = path.reverse().map((p) => `P${p}`);
        return true;
      }
      if (state[v] === 0) {
        parent[v] = u;
        if (dfs(v)) return true;
      }
    }
    state[u] = 2;
    return false;
  }

  for (let i = 0; i < numProcs; i++) {
    if (state[i] === 0 && dfs(i)) break;
  }

  return { hasCycle: Boolean(cycle), cycle };
}

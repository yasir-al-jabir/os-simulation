export const TOTAL_BLOCKS = 64;
const FILE_COLORS = ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#f472b6'];

export function createInitialFs() {
  return {
    '/': {
      type: 'dir',
      name: '/',
      children: ['home', 'etc', 'var'],
      createdAt: '10:00:00',
    },
    '/home': {
      type: 'dir',
      name: 'home',
      children: ['readme.txt', 'notes.md'],
      createdAt: '10:00:00',
    },
    '/home/readme.txt': {
      type: 'file',
      name: 'readme.txt',
      content: 'Welcome to KernelOS Virtual File System!\nTry switching between Contiguous, Linked, and Indexed allocation.',
      blocksNeeded: 4,
      color: FILE_COLORS[0],
      createdAt: '10:01:00',
    },
    '/home/notes.md': {
      type: 'file',
      name: 'notes.md',
      content: '# OS Notes\n- CPU Scheduling\n- Deadlock Avoidance\n- Virtual Memory',
      blocksNeeded: 3,
      color: FILE_COLORS[1],
      createdAt: '10:02:00',
    },
    '/etc': {
      type: 'dir',
      name: 'etc',
      children: ['kernel.conf'],
      createdAt: '10:00:00',
    },
    '/etc/kernel.conf': {
      type: 'file',
      name: 'kernel.conf',
      content: 'max_threads=1024\npage_size=4096\nscheduler=cfs',
      blocksNeeded: 3,
      color: FILE_COLORS[2],
      createdAt: '10:03:00',
    },
    '/var': {
      type: 'dir',
      name: 'var',
      children: ['boot.log'],
      createdAt: '10:00:00',
    },
    '/var/boot.log': {
      type: 'file',
      name: 'boot.log',
      content: '[OK] Mounted rootfs\n[OK] Initialized scheduler\n[OK] Started telemetry daemon',
      blocksNeeded: 5,
      color: FILE_COLORS[3],
      createdAt: '10:04:00',
    },
  };
}

export function resolvePath(cwd, target) {
  if (!target || target === '.') return cwd;
  const base = target.startsWith('/') ? [] : cwd.split('/').filter(Boolean);
  const parts = target.split('/').filter(Boolean);
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      base.pop();
    } else {
      base.push(part);
    }
  }
  return '/' + base.join('/');
}

export function parentPath(fullPath) {
  if (fullPath === '/') return '/';
  const parts = fullPath.split('/').filter(Boolean);
  parts.pop();
  return '/' + parts.join('/');
}

export function allocateDiskBlocks(fs, strategy = 'INDEXED') {
  const blocks = Array.from({ length: TOTAL_BLOCKS }, (_, i) => ({
    index: i,
    owner: null,
    color: null,
    role: 'free', // 'free' | 'data' | 'index'
    next: null,
    dataBlocks: [],
  }));

  const files = Object.entries(fs)
    .filter(([, node]) => node.type === 'file')
    .map(([path, node]) => ({ path, ...node }));

  const allocationTable = [];

  for (const file of files) {
    const needed = Math.max(1, Number(file.blocksNeeded) || 1);

    if (strategy === 'CONTIGUOUS') {
      let start = -1;
      let run = 0;
      for (let i = 0; i < TOTAL_BLOCKS; i++) {
        if (blocks[i].role === 'free') {
          if (run === 0) start = i;
          run++;
          if (run === needed) break;
        } else {
          run = 0;
          start = -1;
        }
      }
      if (run === needed && start !== -1) {
        const list = [];
        for (let k = 0; k < needed; k++) {
          blocks[start + k] = {
            index: start + k,
            owner: file.path,
            color: file.color,
            role: 'data',
            next: null,
          };
          list.push(start + k);
        }
        allocationTable.push({
          path: file.path,
          color: file.color,
          blocks: list,
          summary: `Start: #${start}, Length: ${needed}`,
          ok: true,
        });
      } else {
        allocationTable.push({
          path: file.path,
          color: file.color,
          blocks: [],
          summary: `Allocation failed (need ${needed} contiguous)`,
          ok: false,
        });
      }
    } else if (strategy === 'LINKED') {
      const freeIndices = blocks.filter((b) => b.role === 'free').map((b) => b.index);
      if (freeIndices.length >= needed) {
        // Pick slightly scattered blocks to illustrate linked pointers
        const chosen = [];
        let step = Math.max(1, Math.floor(freeIndices.length / needed));
        for (let i = 0; i < freeIndices.length && chosen.length < needed; i += step) {
          chosen.push(freeIndices[i]);
        }
        for (const idx of freeIndices) {
          if (chosen.length >= needed) break;
          if (!chosen.includes(idx)) chosen.push(idx);
        }

        chosen.forEach((bIdx, pos) => {
          blocks[bIdx] = {
            index: bIdx,
            owner: file.path,
            color: file.color,
            role: 'data',
            next: pos < chosen.length - 1 ? chosen[pos + 1] : 'EOF',
          };
        });
        allocationTable.push({
          path: file.path,
          color: file.color,
          blocks: chosen,
          summary: chosen.map((b) => `#${b}`).join(' → ') + ' → EOF',
          ok: true,
        });
      } else {
        allocationTable.push({
          path: file.path,
          color: file.color,
          blocks: [],
          summary: 'Insufficient free blocks',
          ok: false,
        });
      }
    } else {
      // INDEXED (i-node)
      const freeIndices = blocks.filter((b) => b.role === 'free').map((b) => b.index);
      if (freeIndices.length >= needed + 1) {
        const indexBlock = freeIndices[0];
        const dataBlocks = freeIndices.slice(1, 1 + needed);
        blocks[indexBlock] = {
          index: indexBlock,
          owner: file.path,
          color: file.color,
          role: 'index',
          next: null,
          dataBlocks,
        };
        dataBlocks.forEach((bIdx) => {
          blocks[bIdx] = {
            index: bIdx,
            owner: file.path,
            color: file.color,
            role: 'data',
            next: null,
          };
        });
        allocationTable.push({
          path: file.path,
          color: file.color,
          blocks: [indexBlock, ...dataBlocks],
          summary: `i-node #${indexBlock} → [${dataBlocks.join(', ')}]`,
          ok: true,
        });
      } else {
        allocationTable.push({
          path: file.path,
          color: file.color,
          blocks: [],
          summary: 'Insufficient blocks for i-node + data',
          ok: false,
        });
      }
    }
  }

  const usedBlocks = blocks.filter((b) => b.role !== 'free').length;
  return { blocks, allocationTable, usedBlocks, freeBlocks: TOTAL_BLOCKS - usedBlocks };
}

export function nextFileColor(fs) {
  const count = Object.values(fs).filter((n) => n.type === 'file').length;
  return FILE_COLORS[count % FILE_COLORS.length];
}

import { useState, useMemo } from 'react';
import { FolderTree, Folder, FileText, Plus, Trash2, Terminal as TermIcon } from 'lucide-react';
import {
  TOTAL_BLOCKS,
  createInitialFs,
  resolvePath,
  parentPath,
  allocateDiskBlocks,
  nextFileColor,
} from '../utils/fileSystemEngine';

export default function FileSystemSim() {
  const [fs, setFs] = useState(createInitialFs);
  const [cwd, setCwd] = useState('/home');
  const [selectedFile, setSelectedFile] = useState('/home/readme.txt');
  const [strategy, setStrategy] = useState('INDEXED');

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('file');
  const [newBlocks, setNewBlocks] = useState(3);

  // Terminal state
  const [termInput, setTermInput] = useState('');
  const [termLog, setTermLog] = useState([
    'KernelOS Virtual Shell v1.0 — Type "help" for available commands.',
  ]);

  const diskMap = useMemo(() => allocateDiskBlocks(fs, strategy), [fs, strategy]);
  const currentDir = fs[cwd];
  const selectedNode = selectedFile ? fs[selectedFile] : null;

  const createEntry = (targetPath, type, content = '', blocksNeeded = 2) => {
    if (fs[targetPath]) return { ok: false, msg: `Already exists: ${targetPath}` };
    const pPath = parentPath(targetPath);
    const parent = fs[pPath];
    if (!parent || parent.type !== 'dir') return { ok: false, msg: `Invalid parent: ${pPath}` };

    const name = targetPath.split('/').filter(Boolean).pop();
    const now = new Date().toLocaleTimeString();

    const nextFs = {
      ...fs,
      [pPath]: { ...parent, children: [...parent.children, name] },
      [targetPath]:
        type === 'dir'
          ? { type: 'dir', name, children: [], createdAt: now }
          : {
              type: 'file',
              name,
              content,
              blocksNeeded: Math.max(1, Number(blocksNeeded) || 2),
              color: nextFileColor(fs),
              createdAt: now,
            },
    };
    setFs(nextFs);
    return { ok: true };
  };

  const deleteEntry = (targetPath) => {
    if (targetPath === '/') return { ok: false, msg: 'Cannot remove root /' };
    const node = fs[targetPath];
    if (!node) return { ok: false, msg: `Not found: ${targetPath}` };

    const pPath = parentPath(targetPath);
    const name = targetPath.split('/').filter(Boolean).pop();
    const copy = { ...fs };

    // Remove recursively if directory
    Object.keys(copy).forEach((k) => {
      if (k === targetPath || k.startsWith(targetPath + '/')) {
        delete copy[k];
      }
    });

    if (copy[pPath]) {
      copy[pPath] = {
        ...copy[pPath],
        children: copy[pPath].children.filter((c) => c !== name),
      };
    }
    setFs(copy);
    if (selectedFile && (selectedFile === targetPath || selectedFile.startsWith(targetPath + '/'))) {
      setSelectedFile(null);
    }
    return { ok: true };
  };

  const handleUiCreate = () => {
    const clean = newName.trim().replace(/\//g, '');
    if (!clean) return;
    const full = resolvePath(cwd, clean);
    const res = createEntry(
      full,
      newType,
      newType === 'file' ? `Created ${clean} at ${new Date().toLocaleTimeString()}` : '',
      newBlocks
    );
    if (res.ok) {
      setNewName('');
      if (newType === 'file') setSelectedFile(full);
    }
  };

  const handleTerminalCommand = (e) => {
    e.preventDefault();
    const raw = termInput.trim();
    if (!raw) return;
    setTermInput('');

    const append = (...lines) => setTermLog((prev) => [...prev, `${cwd}$ ${raw}`, ...lines]);

    // Handle echo "text" > file
    const echoMatch = raw.match(/^echo\s+(.+?)\s*>\s*(\S+)$/);
    if (echoMatch) {
      const text = echoMatch[1].replace(/^["']|["']$/g, '');
      const target = resolvePath(cwd, echoMatch[2]);
      if (fs[target]?.type === 'file') {
        setFs({
          ...fs,
          [target]: {
            ...fs[target],
            content: text,
            blocksNeeded: Math.max(1, Math.ceil(text.length / 24)),
          },
        });
        append(`Wrote ${text.length} bytes to ${target}`);
      } else {
        createEntry(target, 'file', text, Math.max(1, Math.ceil(text.length / 24)));
        append(`Created ${target}`);
      }
      return;
    }

    const [cmd, ...args] = raw.split(/\s+/);
    switch (cmd) {
      case 'help':
        append(
          'Commands: ls, cd <dir>, pwd, mkdir <name>, touch <name>, cat <file>, echo <text> > <file>, rm <name>, stat <file>, df, clear'
        );
        break;
      case 'clear':
        setTermLog([]);
        break;
      case 'pwd':
        append(cwd);
        break;
      case 'ls': {
        const target = args[0] ? resolvePath(cwd, args[0]) : cwd;
        const dir = fs[target];
        if (!dir || dir.type !== 'dir') {
          append(`ls: cannot access '${args[0] || target}': Not a directory`);
        } else {
          append(
            dir.children
              .map((c) => {
                const childPath = resolvePath(target, c);
                return fs[childPath]?.type === 'dir' ? `${c}/` : c;
              })
              .join('   ') || '(empty)'
          );
        }
        break;
      }
      case 'cd': {
        const target = resolvePath(cwd, args[0] || '/');
        if (!fs[target] || fs[target].type !== 'dir') {
          append(`cd: ${args[0]}: No such directory`);
        } else {
          setCwd(target);
          append(`Changed directory to ${target}`);
        }
        break;
      }
      case 'mkdir': {
        if (!args[0]) return append('Usage: mkdir <name>');
        const res = createEntry(resolvePath(cwd, args[0]), 'dir');
        append(res.ok ? `Directory created.` : res.msg);
        break;
      }
      case 'touch': {
        if (!args[0]) return append('Usage: touch <name>');
        const res = createEntry(resolvePath(cwd, args[0]), 'file', '', 2);
        append(res.ok ? `File created.` : res.msg);
        break;
      }
      case 'cat': {
        if (!args[0]) return append('Usage: cat <file>');
        const target = resolvePath(cwd, args[0]);
        if (!fs[target] || fs[target].type !== 'file') {
          append(`cat: ${args[0]}: No such file`);
        } else {
          append(fs[target].content || '(empty file)');
        }
        break;
      }
      case 'rm': {
        if (!args[0]) return append('Usage: rm <name>');
        const res = deleteEntry(resolvePath(cwd, args[0]));
        append(res.ok ? `Removed ${args[0]}` : res.msg);
        break;
      }
      case 'stat': {
        if (!args[0]) return append('Usage: stat <file>');
        const target = resolvePath(cwd, args[0]);
        const entry = diskMap.allocationTable.find((a) => a.path === target);
        if (!fs[target]) {
          append(`stat: ${args[0]}: Not found`);
        } else {
          append(
            `Path: ${target} | Type: ${fs[target].type} | Strategy: ${strategy} | ${
              entry ? entry.summary : 'Directory'
            }`
          );
        }
        break;
      }
      case 'df':
        append(
          `Disk Blocks: ${diskMap.usedBlocks}/${TOTAL_BLOCKS} used (${diskMap.freeBlocks} free) — Strategy: ${strategy}`
        );
        break;
      default:
        append(`Unknown command: ${cmd}. Type "help".`);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <FolderTree size={24} color="#10b981" />
            File System &amp; Block Allocation Simulator
          </h1>
          <p className="page-desc">
            Manage a virtual directory tree, compare Contiguous, Linked, and Indexed disk block allocation, and run shell commands.
          </p>
        </div>
        <div className="tabs">
          {['CONTIGUOUS', 'LINKED', 'INDEXED'].map((s) => (
            <button
              key={s}
              className={`tab-btn ${strategy === s ? 'active' : ''}`}
              onClick={() => setStrategy(s)}
            >
              {s === 'INDEXED' ? 'Indexed (i-node)' : s === 'LINKED' ? 'Linked (FAT)' : 'Contiguous'}
            </button>
          ))}
        </div>
      </div>

      {/* Explorer & File Inspector */}
      <div className="grid-2">
        <div className="card stack-md">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div className="card-title">
              Directory Explorer
              <span className="badge badge-emerald mono">{cwd}</span>
            </div>
            {cwd !== '/' && (
              <button className="btn btn-secondary btn-sm" onClick={() => setCwd(parentPath(cwd))}>
                Up (..)
              </button>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Blocks</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(currentDir?.children || []).map((child) => {
                  const full = resolvePath(cwd, child);
                  const node = fs[full];
                  if (!node) return null;
                  return (
                    <tr
                      key={full}
                      style={{
                        cursor: 'pointer',
                        background: selectedFile === full ? 'rgba(16, 185, 129, 0.08)' : undefined,
                      }}
                      onClick={() => {
                        if (node.type === 'dir') {
                          setCwd(full);
                        } else {
                          setSelectedFile(full);
                        }
                      }}
                    >
                      <td style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {node.type === 'dir' ? (
                          <Folder size={15} color="#fbbf24" />
                        ) : (
                          <FileText size={15} color={node.color || '#22d3ee'} />
                        )}
                        <span className="mono">{node.name}</span>
                      </td>
                      <td>{node.type === 'dir' ? 'Directory' : 'File'}</td>
                      <td className="mono">
                        {node.type === 'file' ? `${node.blocksNeeded} blk` : '–'}
                      </td>
                      <td>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteEntry(full);
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="controls-row">
            <select value={newType} onChange={(e) => setNewType(e.target.value)}>
              <option value="file">File</option>
              <option value="dir">Folder</option>
            </select>
            <input
              placeholder={newType === 'file' ? 'data.log' : 'logs'}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{ flex: 1 }}
            />
            {newType === 'file' && (
              <input
                type="number"
                min={1}
                max={16}
                value={newBlocks}
                onChange={(e) => setNewBlocks(Number(e.target.value))}
                style={{ width: 68 }}
                title="Blocks needed"
              />
            )}
            <button className="btn btn-primary btn-sm" onClick={handleUiCreate}>
              <Plus size={14} /> Create
            </button>
          </div>
        </div>

        {/* File Content + Allocation Table */}
        <div className="card stack-md">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div className="card-title">
              {selectedNode ? `Editing: ${selectedFile}` : 'Select a file to inspect'}
            </div>
          </div>
          {selectedNode ? (
            <>
              <textarea
                rows={5}
                value={selectedNode.content}
                onChange={(e) =>
                  setFs({
                    ...fs,
                    [selectedFile]: { ...selectedNode, content: e.target.value },
                  })
                }
                style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', resize: 'vertical' }}
              />
              <div className="controls-row">
                <div className="field" style={{ width: 120 }}>
                  <label>Allocated Blocks</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={selectedNode.blocksNeeded}
                    onChange={(e) =>
                      setFs({
                        ...fs,
                        [selectedFile]: {
                          ...selectedNode,
                          blocksNeeded: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                  />
                </div>
              </div>
            </>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              Click any file in the explorer to view/edit its content or adjust its disk block size.
            </p>
          )}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>Allocation ({strategy})</th>
                </tr>
              </thead>
              <tbody>
                {diskMap.allocationTable.map((row) => (
                  <tr key={row.path}>
                    <td className="mono" style={{ color: row.color, fontWeight: 600 }}>
                      {row.path}
                    </td>
                    <td className="mono" style={{ fontSize: '0.78rem', color: row.ok ? 'var(--text-primary)' : '#fb7185' }}>
                      {row.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Physical Disk Block Grid */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            Disk Block Map ({diskMap.usedBlocks}/{TOTAL_BLOCKS} Blocks Used)
          </div>
          <span className="badge badge-slate">
            {strategy === 'INDEXED'
              ? 'IDX = i-node index block'
              : strategy === 'LINKED'
              ? '→ N = pointer to next block'
              : 'Contiguous run'}
          </span>
        </div>
        <div className="disk-grid">
          {diskMap.blocks.map((b) => (
            <div
              key={b.index}
              className="disk-block"
              style={{
                background: b.role === 'free' ? 'var(--bg-elevated)' : `${b.color}28`,
                borderColor: b.role === 'free' ? 'var(--border-subtle)' : b.color,
                color: b.role === 'free' ? 'var(--text-muted)' : 'var(--text-primary)',
              }}
              title={
                b.role === 'free'
                  ? `Block #${b.index}: Free`
                  : `Block #${b.index}: ${b.owner} (${b.role})`
              }
            >
              <span style={{ fontWeight: 700 }}>{b.index}</span>
              <span style={{ fontSize: '0.58rem' }}>
                {b.role === 'index'
                  ? 'IDX'
                  : b.role === 'data' && b.next !== null
                  ? b.next === 'EOF'
                    ? 'EOF'
                    : `→${b.next}`
                  : b.role === 'data'
                  ? 'DATA'
                  : 'free'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Shell */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <TermIcon size={17} color="#10b981" />
            OS File System Terminal
          </div>
        </div>
        <div className="terminal">
          <div className="terminal-output">
            {termLog.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
          <form className="terminal-input-row" onSubmit={handleTerminalCommand}>
            <span style={{ color: '#10b981' }}>{cwd}$</span>
            <input
              value={termInput}
              onChange={(e) => setTermInput(e.target.value)}
              placeholder="Try: ls, mkdir test, touch app.js, echo hello > app.js, stat app.js, df"
            />
          </form>
        </div>
      </div>
    </div>
  );
}

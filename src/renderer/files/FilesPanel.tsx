import { useState } from 'react';
import { useStore } from '../../store/appStore';
import type { ActiveFile, FileNode } from '../../types';

function fileIcon(name: string) {
  const ext = name.split('.').pop()?.toLowerCase();
  const map: Record<string, string> = {
    ts: 'TS', tsx: 'TX', js: 'JS', jsx: 'JX', json: '{}', md: 'MD', css: 'CSS',
  };
  return map[ext ?? ''] ?? '📄';
}

function TreeNode({
  node,
  depth,
  activeFiles,
  onSelect,
}: {
  node: FileNode;
  depth: number;
  activeFiles: ActiveFile[];
  onSelect: (path: string) => void;
}) {
  const [open, setOpen] = useState(depth < 2);
  const dots = activeFiles.filter((f) => f.path === node.path);

  if (node.type === 'directory') {
    return (
      <div>
        <button
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-1 py-1 text-left text-sm text-primary hover:bg-background"
          style={{ paddingLeft: depth * 12 + 4 }}
        >
          <span className="text-xs text-muted">{open ? '▼' : '▶'}</span>
          <span>{node.name}</span>
        </button>
        {open &&
          node.children?.map((c) => (
            <TreeNode key={c.path} node={c} depth={depth + 1} activeFiles={activeFiles} onSelect={onSelect} />
          ))}
      </div>
    );
  }

  return (
    <button
      onClick={() => onSelect(node.path)}
      className="flex w-full items-center gap-2 py-1 text-left text-sm text-primary hover:bg-background"
      style={{ paddingLeft: depth * 12 + 20 }}
    >
      <span className="w-6 text-center text-xs text-muted">{fileIcon(node.name)}</span>
      <span className="truncate">{node.name}</span>
      {dots.map((d) => (
        <span
          key={d.agentId}
          className="ml-auto flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[8px] font-bold text-white"
        >
          {d.agentMonogram}
        </span>
      ))}
    </button>
  );
}

export default function FilesPanel() {
  const fileTree = useStore((s) => s.fileTree);
  const activeFiles = useStore((s) => s.activeFiles);
  const selectFile = useStore((s) => s.selectFile);

  const handleSelect = async (path: string) => {
    try {
      const content = await window.electronAPI.readFile(path);
      selectFile(path, content);
    } catch {
      selectFile(path, 'Unable to read file.');
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-border px-4 py-3">
        <h2 className="font-semibold text-primary">Project Files</h2>
      </header>
      <div className="flex-1 overflow-y-auto p-2">
        {fileTree.length === 0 ? (
          <p className="p-2 text-sm text-muted">No files</p>
        ) : (
          fileTree.map((n) => (
            <TreeNode key={n.path} node={n} depth={0} activeFiles={activeFiles} onSelect={handleSelect} />
          ))
        )}
      </div>
    </div>
  );
}

import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import type { FileNode } from '../types';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'release',
  'dist-electron',
]);

const MAX_DEPTH = 8;

export async function readFileTree(rootPath: string): Promise<FileNode[]> {
  return buildTree(rootPath, rootPath, 0);
}

async function buildTree(
  rootPath: string,
  currentPath: string,
  depth: number
): Promise<FileNode[]> {
  if (depth > MAX_DEPTH) return [];

  let entries: fsSync.Dirent[];
  try {
    entries = await fs.readdir(currentPath, { withFileTypes: true });
  } catch {
    return [];
  }

  const nodes: FileNode[] = [];
  const sorted = entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const entry of sorted) {
    if (entry.name.startsWith('.') && entry.name !== '.env.example') continue;
    if (SKIP_DIRS.has(entry.name)) continue;

    const fullPath = path.join(currentPath, entry.name);
    const relativePath = path.relative(rootPath, fullPath);

    if (entry.isDirectory()) {
      nodes.push({
        name: entry.name,
        path: relativePath,
        type: 'directory',
        children: await buildTree(rootPath, fullPath, depth + 1),
      });
    } else {
      nodes.push({ name: entry.name, path: relativePath, type: 'file' });
    }
  }

  return nodes;
}

export async function readProjectFile(filePath: string): Promise<string> {
  return fs.readFile(filePath, 'utf-8');
}

export async function writeProjectFile(
  filePath: string,
  content: string
): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf-8');
}

export function watchProject(
  rootPath: string,
  onChange: () => void
): fsSync.FSWatcher {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const watcher = fsSync.watch(rootPath, { recursive: true }, () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onChange, 400);
  });
  return watcher;
}

export function fileTreeToText(nodes: FileNode[], indent = 0): string {
  const lines: string[] = [];
  const prefix = '  '.repeat(indent);
  for (const node of nodes) {
    if (node.type === 'directory') {
      lines.push(`${prefix}${node.name}/`);
      if (node.children?.length) lines.push(fileTreeToText(node.children, indent + 1));
    } else {
      lines.push(`${prefix}${node.name}`);
    }
  }
  return lines.join('\n');
}

export function resolveProjectPath(root: string, rel: string): string {
  return path.isAbsolute(rel) ? rel : path.join(root, rel);
}

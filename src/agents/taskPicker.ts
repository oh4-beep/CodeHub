import type { FileNode } from '../types';

const ROLE_PATTERNS: Record<string, RegExp[]> = {
  frontend: [/\.tsx?$/, /\.jsx?$/, /components?\//i, /pages?\//i],
  backend: [/\.py$/, /api\//i, /server\//i, /routes?\//i],
  design: [/\.css$/, /tailwind/i, /styles?\//i, /\.tsx?$/],
  devops: [/docker/i, /\.ya?ml$/, /\.github\//i, /Makefile/i],
  qa: [/test/i, /\.spec\./i, /cypress/i, /playwright/i],
};

function inferPatterns(role: string): RegExp[] {
  const lower = role.toLowerCase();
  const patterns: RegExp[] = [/\.tsx?$/, /\.jsx?$/, /\.json$/, /README/i];
  for (const [key, pats] of Object.entries(ROLE_PATTERNS)) {
    if (lower.includes(key)) patterns.push(...pats);
  }
  if (lower.includes('full')) patterns.push(...ROLE_PATTERNS.frontend, ...ROLE_PATTERNS.backend);
  if (lower.includes('design') || lower.includes('ui')) patterns.push(...ROLE_PATTERNS.design);
  if (lower.includes('devops') || lower.includes('infra')) patterns.push(...ROLE_PATTERNS.devops);
  return patterns;
}

export function flattenFiles(nodes: FileNode[]): { path: string; name: string }[] {
  const out: { path: string; name: string }[] = [];
  for (const n of nodes) {
    if (n.type === 'file') out.push({ path: n.path, name: n.name });
    else if (n.children) out.push(...flattenFiles(n.children));
  }
  return out;
}

export function getRelevantFiles(
  fileTree: FileNode[],
  role: string,
  max = 8
): string[] {
  const patterns = inferPatterns(role);
  const files = flattenFiles(fileTree);
  const scored = files
    .map((f) => {
      let score = 0;
      for (const p of patterns) {
        if (p.test(f.path) || p.test(f.name)) score++;
      }
      if (f.name === 'package.json') score += 2;
      return { ...f, score };
    })
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return files.slice(0, max).map((f) => f.path);
  return scored.slice(0, max).map((f) => f.path);
}

export interface PickedTask {
  title: string;
  description: string;
  targetFiles: string[];
  announce: string;
  userDirected?: boolean;
}

export function pickTask(
  agentName: string,
  role: string,
  fileTree: FileNode[]
): PickedTask {
  const files = getRelevantFiles(fileTree, role);
  // Deprioritize README for autonomous work — docs aren't coding tasks
  const coding = files.filter((f) => !f.endsWith('README.md') && f !== 'README.md');
  const pool = coding.length ? coding : files;
  const target = pool[0] ?? 'src/index.ts';
  const fileName = target.split('/').pop() ?? target;

  return {
    title: `Improve ${fileName}`,
    description: `As ${agentName} (${role}), review and improve ${target}. Output complete working code matching the project's existing stack. Read package.json and neighboring files for conventions.`,
    targetFiles: [target],
    announce: `Started working on \`${fileName}\``,
  };
}

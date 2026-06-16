import type { FileNode } from '../types';
import { flattenFiles } from './taskPicker';

export interface ProjectStack {
  summary: string;
  languages: string[];
  frameworks: string[];
  isElectron: boolean;
  isReact: boolean;
  isPython: boolean;
  packageJson?: Record<string, unknown>;
}

export function detectProjectStack(
  fileTree: FileNode[],
  packageJsonContent?: string
): ProjectStack {
  const files = flattenFiles(fileTree).map((f) => f.path);
  let pkg: Record<string, unknown> = {};

  if (packageJsonContent) {
    try {
      pkg = JSON.parse(packageJsonContent) as Record<string, unknown>;
    } catch {
      /* ignore */
    }
  } else {
    const hasPkg = files.find((f) => f === 'package.json' || f.endsWith('/package.json'));
    if (!hasPkg) {
      /* will infer from extensions */
    }
  }

  const deps = {
    ...(pkg.dependencies as Record<string, string> | undefined),
    ...(pkg.devDependencies as Record<string, string> | undefined),
  };

  const isElectron = Boolean(deps.electron) || files.some((f) => f.includes('dist-electron'));
  const isReact = Boolean(deps.react);
  const isPython =
    files.some((f) => f.endsWith('.py')) ||
    files.includes('requirements.txt') ||
    files.includes('pyproject.toml');

  const frameworks: string[] = [];
  if (isElectron) frameworks.push('Electron');
  if (isReact) frameworks.push('React');
  if (deps.vite) frameworks.push('Vite');
  if (deps.tailwindcss) frameworks.push('Tailwind CSS');
  if (deps.typescript || files.some((f) => f.endsWith('.ts') || f.endsWith('.tsx'))) {
    frameworks.push('TypeScript');
  }

  const languages: string[] = [];
  if (files.some((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) languages.push('TypeScript');
  if (files.some((f) => f.endsWith('.jsx') || f.endsWith('.js'))) languages.push('JavaScript');
  if (isPython) languages.push('Python');

  let summary = 'Unknown stack — infer from file tree only.';
  if (isElectron && isReact) {
    summary =
      'Electron + React + TypeScript desktop app. Frontend lives in src/renderer/. Use .tsx components, Zustand/state as in project. Do NOT use Python, customtkinter, or unrelated stacks.';
  } else if (isReact) {
    summary = 'React web app. Use .tsx/.jsx components matching existing project structure.';
  } else if (isPython) {
    summary = 'Python project. Use .py files matching existing structure.';
  }

  return {
    summary,
    languages,
    frameworks,
    isElectron,
    isReact,
    isPython,
    packageJson: Object.keys(pkg).length ? pkg : undefined,
  };
}

export function isActionableUserMessage(text: string): boolean {
  const lower = text.toLowerCase();
  const verbs =
    /(start|begin|work on|build|create|implement|develop|fix|update|write|make|get started|please|go ahead|leave|scaffold)/;
  const topics =
    /(frontend|backend|ui|component|api|readme|file|feature|page|screen|layout|nav|form)/;
  return verbs.test(lower) || (topics.test(lower) && lower.length > 8);
}

export function inferTaskFromUserMessage(
  message: string,
  role: string,
  fileTree: FileNode[],
  stack: ProjectStack
): import('./taskPicker').PickedTask {
  const lower = message.toLowerCase();
  const files = flattenFiles(fileTree);

  if (lower.includes('frontend') || lower.includes('ui') || lower.includes('component')) {
    const rendererDir = files.find((f) => f.path.startsWith('src/renderer/') && f.path.endsWith('.tsx'));
    const target =
      rendererDir?.path ??
      (stack.isReact ? 'src/renderer/components/AppContent.tsx' : files.find((f) => f.path.endsWith('.tsx'))?.path ?? 'src/App.tsx');

    return {
      title: 'Build frontend with API placeholders',
      description: `User request: "${message}"

Build real frontend code in this project's stack: ${stack.summary}

Requirements:
- Create or update ${target} with a working UI scaffold
- Add clearly named placeholder constants/variables for API data the user will wire up later, e.g.:
  const API_BASE_URL = process.env.API_BASE_URL ?? ''; // user fills in
  const PLACEHOLDER_ITEMS: Item[] = []; // replace when API ready
- Use TypeScript + React if this is an Electron/React project
- Do NOT use Python, customtkinter, Flask, or any stack not in this repo
- Output COMPLETE file contents that compile`,
      targetFiles: [target],
      announce: `Started frontend work on \`${target.split('/').pop()}\``,
      userDirected: true,
    };
  }

  if (lower.includes('readme')) {
    return {
      title: 'Update README',
      description: `User request: "${message}". Update README.md with accurate project docs. Markdown only.`,
      targetFiles: ['README.md'],
      announce: 'Started working on `README.md`',
      userDirected: true,
    };
  }

  const relevant = files
    .filter((f) => {
      const r = role.toLowerCase();
      if (r.includes('front')) return f.path.match(/\.(tsx|jsx|css)$/);
      if (r.includes('back')) return f.path.match(/\.(ts|py|go)$/);
      return true;
    })
    .map((f) => f.path);

  const target = relevant[0] ?? files[0]?.path ?? 'README.md';
  return {
    title: `Work on ${target.split('/').pop()}`,
    description: `User request: "${message}". Implement in ${target}. Stack: ${stack.summary}. Real code only.`,
    targetFiles: [target],
    announce: `Started working on \`${target.split('/').pop()}\``,
    userDirected: true,
  };
}

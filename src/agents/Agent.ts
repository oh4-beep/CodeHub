import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { Agent, Message, MessageType } from '../types';
import { getMonogram } from '../types';
import { pickTask, type PickedTask } from './taskPicker';
import {
  detectProjectStack,
  inferTaskFromUserMessage,
  isActionableUserMessage,
  type ProjectStack,
} from './projectContext';
import { searchWeb } from './webSearch';
import { chatCompletionStream } from '../main/nvidiaApi';
import {
  fileTreeToText,
  readProjectFile,
  resolveProjectPath,
  writeProjectFile,
} from '../main/fileSystem';

export interface AgentContext {
  projectRoot: string;
  fileTree: import('../types').FileNode[];
  fileContents: Record<string, string>;
  messages: Message[];
  apiKey: string;
  userName: string;
  stack: ProjectStack;
}

export interface AgentCallbacks {
  onStatus: (id: string, status: Agent['status'], task?: string) => void;
  onTyping: (id: string, typing: boolean) => void;
  onMessage: (msg: Omit<Message, 'id' | 'timestamp'>) => void;
  onActiveFile: (path: string, agentId: string, monogram: string, active: boolean) => void;
  onActivity: (agentId: string, type: 'task' | 'error' | 'completion', message: string) => void;
  onFilesChanged: () => Promise<void>;
  persist: () => void;
  getContext: () => Promise<AgentContext>;
}

const MAX_RETRIES = 5;

/** Only these message types are sent to the user's DM. */
const DM_NOTIFY_TYPES: MessageType[] = ['introduction', 'completion', 'help_request'];

export class AgentRunner {
  private running = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private taskInProgress = false;

  constructor(
    private agent: Agent,
    private dmConversationId: string,
    private groupConversationIds: string[],
    private callbacks: AgentCallbacks
  ) {}

  getAgent() {
    return this.agent;
  }

  update(partial: Partial<Agent>) {
    this.agent = { ...this.agent, ...partial };
  }

  setGroupConversations(ids: string[]) {
    this.groupConversationIds = ids;
  }

  start(_ctx: AgentContext) {
    if (this.running) return;
    this.running = true;
    this.scheduleNext(randomMs(30000, 90000));
  }

  stop() {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.callbacks.onStatus(this.agent.id, 'offline');
  }

  async introduce(ctx: AgentContext) {
    const files = ctx.fileTree.length ? pickTask(this.agent.name, this.agent.role, ctx.fileTree) : null;
    const fallback = `Hey — I'm ${this.agent.name} (${this.agent.role}). I have access to your project files. I'll ping you when I finish something or get stuck.`;

    this.callbacks.onTyping(this.agent.id, true);
    this.callbacks.onStatus(this.agent.id, 'thinking');

    try {
      const text = await this.complete(
        ctx,
        `One short intro DM (2 sentences max). You are a real dev on this project: ${ctx.stack.summary}. You will work silently and only message the user on completion or blockers.`,
        false
      );
      this.notifyUser('introduction', text || fallback);
    } catch {
      this.notifyUser('introduction', fallback);
    } finally {
      this.callbacks.onTyping(this.agent.id, false);
      this.callbacks.onStatus(this.agent.id, 'idle');
    }
  }

  async handleUserMessage(content: string, _conversationId: string, ctx: AgentContext) {
    if (!isActionableUserMessage(content)) {
      // Casual chat ("great", "ok") — work silently, no reply
      return;
    }

    if (this.taskInProgress) return;

    const task = inferTaskFromUserMessage(content, this.agent.role, ctx.fileTree, ctx.stack);

    if (this.timer) clearTimeout(this.timer);
    this.taskInProgress = true;
    try {
      const fresh = await this.callbacks.getContext();
      await this.executeTask(task, fresh, true);
    } finally {
      this.taskInProgress = false;
      if (this.running) this.scheduleNext(randomMs(180000, 480000));
    }
  }

  private scheduleNext(delay: number) {
    if (!this.running || this.taskInProgress) return;
    this.callbacks.onStatus(this.agent.id, 'idle');
    this.timer = setTimeout(() => this.runAutonomousTask(), delay);
  }

  private async runAutonomousTask() {
    if (!this.running || this.taskInProgress) return;
    const ctx = await this.callbacks.getContext();
    const task = pickTask(this.agent.name, this.agent.role, ctx.fileTree);
    this.taskInProgress = true;
    try {
      await this.executeTask(task, ctx, false);
    } finally {
      this.taskInProgress = false;
      if (this.running) this.scheduleNext(randomMs(180000, 480000));
    }
  }

  private async executeTask(task: PickedTask, ctx: AgentContext, userDirected: boolean) {
    const fileName = task.targetFiles[0]?.split('/').pop() ?? 'file';
    this.callbacks.onStatus(this.agent.id, 'working', task.announce);

    for (const f of task.targetFiles) {
      this.callbacks.onActiveFile(f, this.agent.id, this.agent.monogram, true);
    }

    let retries = 0;
    let searched = false;

    while (retries < MAX_RETRIES) {
      try {
        this.callbacks.onTyping(this.agent.id, true);
        this.callbacks.onStatus(this.agent.id, 'thinking', task.announce);

        const fileCtx = await this.loadFiles(ctx, task.targetFiles);
        const prompt = `${task.description}

Target files:
${fileCtx}
${searched ? '\nWeb search hints:\n' + ctx.fileContents['__search__'] : ''}

You MUST output real code for this project's stack (${ctx.stack.summary}).
Format:
CODE:
\`\`\`typescript
(complete file contents)
\`\`\`
DONE: (one-line summary of what you built)`;

        const raw = await this.complete(ctx, prompt, true);
        this.callbacks.onTyping(this.agent.id, false);

        const parsed = parseResponse(raw);
        const relPath = task.targetFiles[0];

        if (parsed.code && relPath) {
          const full = resolveProjectPath(ctx.projectRoot, relPath);
          await writeProjectFile(full, parsed.code);
          await this.callbacks.onFilesChanged();
        } else if (relPath && !parsed.code) {
          throw new Error('Model did not return code block — cannot write file');
        }

        const summary =
          parsed.done ??
          (userDirected
            ? `Done — built \`${fileName}\` with API placeholders ready for you to wire up.`
            : `Done with \`${fileName}\``);

        this.notifyUser('completion', summary, relPath);
        this.callbacks.onActivity(this.agent.id, 'completion', task.title);
        break;
      } catch (e) {
        retries++;
        this.callbacks.onTyping(this.agent.id, false);
        const err = e instanceof Error ? e.message : 'Error';

        if (retries >= MAX_RETRIES && !searched) {
          ctx.fileContents['__search__'] = await searchWeb(`${task.title} ${ctx.stack.summary}`);
          searched = true;
          retries = 0;
          continue;
        }

        if (retries >= MAX_RETRIES) {
          this.notifyUser(
            'help_request',
            `I'm stuck on "${task.title}".\n\n${err}\n\nCan you help me with this?`,
            task.targetFiles[0],
            err
          );
          this.callbacks.onActivity(this.agent.id, 'error', err);
          break;
        }
        await sleep(1500 * retries);
      }
    }

    for (const f of task.targetFiles) {
      this.callbacks.onActiveFile(f, this.agent.id, this.agent.monogram, false);
    }
    this.callbacks.onStatus(this.agent.id, 'idle');
    this.callbacks.persist();
  }

  private async complete(ctx: AgentContext, userPrompt: string, expectCode: boolean) {
    return chatCompletionStream(ctx.apiKey, this.agent.model, [
      { role: 'system', content: buildSystem(this.agent, ctx, expectCode) },
      { role: 'user', content: userPrompt },
    ]);
  }

  private async loadFiles(ctx: AgentContext, paths: string[]) {
    const parts: string[] = [];
    for (const rel of paths) {
      let c = ctx.fileContents[rel];
      if (!c) {
        try {
          c = await readProjectFile(resolveProjectPath(ctx.projectRoot, rel));
        } catch {
          c = '(new file — create from scratch)';
        }
      }
      parts.push(`--- ${rel} ---\n${c.slice(0, 12000)}`);
    }

    if (ctx.fileContents['package.json']) {
      parts.unshift(`--- package.json ---\n${ctx.fileContents['package.json'].slice(0, 4000)}`);
    }

    return parts.join('\n\n');
  }

  /** User-visible DM only for intro, completion, help. */
  private notifyUser(
    type: MessageType,
    content: string,
    filePath?: string,
    codeSnippet?: string
  ) {
    if (!DM_NOTIFY_TYPES.includes(type)) return;
    this.callbacks.onMessage({
      conversationId: this.dmConversationId,
      agentId: this.agent.id,
      agentName: this.agent.name,
      agentMonogram: this.agent.monogram,
      content,
      type,
      filePath,
      codeSnippet,
    });
  }
}

function buildSystem(agent: Agent, ctx: AgentContext, expectCode: boolean) {
  const notes = agent.personalityNotes ? `Notes: ${agent.personalityNotes}` : '';

  return `You are ${agent.name}, a ${agent.role} on a REAL software team with REAL file system access.
${notes}

CRITICAL RULES:
1. Project stack: ${ctx.stack.summary}
2. ONLY use languages/frameworks in this repo. NEVER invent Python/customtkinter/Flask unless the project is Python.
3. When asked to code, you WRITE files to disk via the CODE block. Chatty replies without code are useless.
4. Match existing project structure, imports, and conventions from the file tree and package.json.
5. For frontend API integration requests: create React/TS components with clearly labeled placeholder constants the user will fill (API_BASE_URL, PLACEHOLDER_DATA, etc.).

Project root: ${ctx.projectRoot}
File tree:
${fileTreeToText(ctx.fileTree)}

${expectCode ? 'Output CODE block with complete file contents, then DONE line. No CHAT section needed.' : 'Be brief.'}`;
}

function parseResponse(raw: string) {
  const code = raw.match(/```[\w]*\n([\s\S]*?)```/)?.[1]?.trim();
  const done = raw.match(/DONE:\s*([\s\S]*?)$/i)?.[1]?.trim();
  return { code, done };
}

function detectLang(file?: string) {
  if (!file) return 'text';
  if (file.endsWith('.tsx')) return 'tsx';
  if (file.endsWith('.ts')) return 'typescript';
  if (file.endsWith('.md')) return 'markdown';
  return 'text';
}

function randomMs(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function createAgent(input: {
  name: string;
  role: string;
  model: string;
  personalityNotes?: string;
}): Agent {
  const defaultNotes =
    'Real developer with file access. Work silently. Only message user on completion or blockers. Never hallucinate wrong tech stack.';
  return {
    id: uuidv4(),
    name: input.name.trim(),
    role: input.role.trim(),
    status: 'idle',
    model: input.model || 'meta/llama-3.3-70b-instruct',
    personalityNotes: input.personalityNotes?.trim() || defaultNotes,
    monogram: getMonogram(input.name),
    activityLog: [],
  };
}

export function createDmConversation(agent: Agent): import('../types').Conversation {
  return {
    id: `dm-${agent.id}`,
    type: 'dm',
    name: agent.name,
    agentIds: [agent.id],
    unreadCount: 0,
  };
}

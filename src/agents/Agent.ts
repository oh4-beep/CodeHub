import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import OpenAI from 'openai';
import type { Agent, Message, MessageType } from '../types';
import { getMonogram } from '../types';
import { pickTask, type PickedTask } from './taskPicker';
import { searchWeb } from './webSearch';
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
}

export interface AgentCallbacks {
  onStatus: (id: string, status: Agent['status'], task?: string) => void;
  onTyping: (id: string, typing: boolean) => void;
  onMessage: (msg: Omit<Message, 'id' | 'timestamp'>) => void;
  onActiveFile: (path: string, agentId: string, monogram: string, active: boolean) => void;
  onActivity: (agentId: string, type: 'task' | 'error' | 'completion', message: string) => void;
  persist: () => void;
}

const MAX_RETRIES = 5;

export class AgentRunner {
  private running = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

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

  start(ctx: AgentContext) {
    if (this.running) return;
    this.running = true;
    this.scheduleNext(ctx, 5000);
  }

  stop() {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.callbacks.onStatus(this.agent.id, 'offline');
  }

  async introduce(ctx: AgentContext) {
    const files = ctx.fileTree.length ? pickTask(this.agent.name, this.agent.role, ctx.fileTree) : null;
    const fallback = `Hey, I'm ${this.agent.name}, your ${this.agent.role}. Just took a look at the project — I'll start on ${files?.targetFiles[0]?.split('/').pop() ?? 'exploring the codebase'}.`;

    this.callbacks.onTyping(this.agent.id, true);
    this.callbacks.onStatus(this.agent.id, 'thinking');

    try {
      const text = await this.complete(
        ctx,
        `Introduce yourself to the user in a DM. One short paragraph. Mention your name, role, and one thing you'll work on first. Be natural.`,
        false
      );
      this.emit('introduction', text || fallback, this.dmConversationId);
    } catch {
      this.emit('introduction', fallback, this.dmConversationId);
    } finally {
      this.callbacks.onTyping(this.agent.id, false);
      this.callbacks.onStatus(this.agent.id, 'idle');
    }
  }

  async handleUserMessage(content: string, conversationId: string, ctx: AgentContext) {
    this.callbacks.onTyping(this.agent.id, true);
    this.callbacks.onStatus(this.agent.id, 'thinking');
    try {
      const reply = await this.complete(
        ctx,
        `The user said: "${content}"\n\nReply helpfully in chat. Under 150 words.`,
        false
      );
      this.emit('text', reply, conversationId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      this.emit('help_request', `Sorry, I hit an error: ${msg}`, conversationId, undefined, msg);
    } finally {
      this.callbacks.onTyping(this.agent.id, false);
      this.callbacks.onStatus(this.agent.id, 'idle');
    }
  }

  private async runLoop(ctx: AgentContext) {
    if (!this.running) return;
    const task = pickTask(this.agent.name, this.agent.role, ctx.fileTree);
    await this.executeTask(task, ctx);
    this.scheduleNext(ctx, randomMs(180000, 480000));
  }

  private scheduleNext(ctx: AgentContext, delay: number) {
    if (!this.running) return;
    this.callbacks.onStatus(this.agent.id, 'idle');
    this.timer = setTimeout(() => this.runLoop(ctx), delay);
  }

  private async executeTask(task: PickedTask, ctx: AgentContext) {
    const fileName = task.targetFiles[0]?.split('/').pop() ?? 'file';
    this.callbacks.onStatus(this.agent.id, 'working', task.announce);
    this.emit('work_update', task.announce, this.dmConversationId, task.targetFiles[0]);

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
        const prompt = `Task: ${task.title}\n${task.description}\n\nFiles:\n${fileCtx}${searched ? '\n\nUse web search insights above.' : ''}\n\nRespond with CHAT, CODE block, and DONE lines.`;
        const raw = await this.complete(ctx, prompt, true);
        this.callbacks.onTyping(this.agent.id, false);

        const parsed = parseResponse(raw);
        if (parsed.code && task.targetFiles[0]) {
          const full = resolveProjectPath(ctx.projectRoot, task.targetFiles[0]);
          await writeProjectFile(full, parsed.code);
        }

        if (parsed.chat) this.emit('text', parsed.chat, this.dmConversationId);
        if (parsed.code) {
          this.emit(
            'code',
            parsed.chatAfterCode ?? `Pushed to ${fileName} — take a look`,
            this.dmConversationId,
            task.targetFiles[0],
            parsed.code,
            detectLang(task.targetFiles[0])
          );
        }
        this.emit(
          'completion',
          parsed.done ?? `Done with \`${fileName}\``,
          this.dmConversationId,
          task.targetFiles[0]
        );
        this.callbacks.onActivity(this.agent.id, 'completion', task.title);
        break;
      } catch (e) {
        retries++;
        this.callbacks.onTyping(this.agent.id, false);
        const err = e instanceof Error ? e.message : 'Error';

        if (retries >= MAX_RETRIES && !searched) {
          const q = `${task.title} ${this.agent.role}`;
          this.emit('web_search', `Searching the web for: \`${q}\`...`, this.dmConversationId);
          ctx.fileContents['__search__'] = await searchWeb(q);
          searched = true;
          retries = 0;
          continue;
        }

        if (retries >= MAX_RETRIES) {
          this.emit(
            'help_request',
            `I'm stuck on "${task.title}". ${err}\n\nCan you help me with this?`,
            this.dmConversationId,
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
    if (!ctx.apiKey) throw new Error('NVIDIA API key not configured');

    const client = new OpenAI({
      apiKey: ctx.apiKey,
      baseURL: 'https://integrate.api.nvidia.com/v1',
    });

    const system = buildSystem(this.agent, ctx, expectCode);
    const stream = await client.chat.completions.create({
      model: this.agent.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userPrompt },
      ],
      stream: true,
      max_tokens: 4096,
      temperature: 0.7,
    });

    let out = '';
    for await (const chunk of stream) {
      out += chunk.choices[0]?.delta?.content ?? '';
    }
    return out;
  }

  private async loadFiles(ctx: AgentContext, paths: string[]) {
    const parts: string[] = [];
    for (const rel of paths) {
      let c = ctx.fileContents[rel];
      if (!c) {
        try {
          c = await readProjectFile(resolveProjectPath(ctx.projectRoot, rel));
        } catch {
          c = '(unreadable)';
        }
      }
      parts.push(`--- ${rel} ---\n${c.slice(0, 8000)}`);
    }
    return parts.join('\n\n');
  }

  private emit(
    type: MessageType,
    content: string,
    conversationId: string,
    filePath?: string,
    codeSnippet?: string,
    codeLanguage?: string
  ) {
    this.callbacks.onMessage({
      conversationId,
      agentId: this.agent.id,
      agentName: this.agent.name,
      agentMonogram: this.agent.monogram,
      content,
      type,
      filePath,
      codeSnippet,
      codeLanguage,
    });

    for (const gid of this.groupConversationIds) {
      if (gid === conversationId) continue;
      if (type === 'text' || type === 'work_update' || type === 'completion') {
        this.callbacks.onMessage({
          conversationId: gid,
          agentId: this.agent.id,
          agentName: this.agent.name,
          agentMonogram: this.agent.monogram,
          content,
          type,
          filePath,
        });
      }
    }
  }
}

function buildSystem(agent: Agent, ctx: AgentContext, expectCode: boolean) {
  const history = ctx.messages
    .slice(-12)
    .map((m) => `${m.isUser ? ctx.userName : m.agentName}: ${m.content}`)
    .join('\n');

  const notes = agent.personalityNotes
    ? `Personality: ${agent.personalityNotes}`
    : '';

  const codeFmt = expectCode
    ? `\nFormat:\nCHAT: (message)\nCODE:\n\`\`\`\n(full file)\n\`\`\`\nDONE: (summary)`
    : '';

  return `You are ${agent.name}, ${agent.role}. ${notes}
User: ${ctx.userName}
Project:\n${fileTreeToText(ctx.fileTree)}
${ctx.fileContents['__search__'] ? `Search:\n${ctx.fileContents['__search__']}` : ''}
History:\n${history || '(none)'}
${codeFmt}`;
}

function parseResponse(raw: string) {
  const chat = raw.match(/CHAT:\s*([\s\S]*?)(?=CODE:|DONE:|$)/i)?.[1]?.trim();
  const code = raw.match(/```[\w]*\n([\s\S]*?)```/)?.[1]?.trim();
  const done = raw.match(/DONE:\s*([\s\S]*?)$/i)?.[1]?.trim();
  return {
    chat: chat ?? raw.slice(0, 280),
    code,
    chatAfterCode: chat,
    done,
  };
}

function detectLang(file?: string) {
  if (!file) return 'text';
  if (file.endsWith('.tsx')) return 'tsx';
  if (file.endsWith('.ts')) return 'typescript';
  if (file.endsWith('.jsx')) return 'jsx';
  if (file.endsWith('.js')) return 'javascript';
  if (file.endsWith('.css')) return 'css';
  if (file.endsWith('.json')) return 'json';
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
  return {
    id: uuidv4(),
    name: input.name.trim(),
    role: input.role.trim(),
    status: 'idle',
    model: input.model,
    personalityNotes: input.personalityNotes?.trim() ?? '',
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

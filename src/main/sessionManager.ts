import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import type { BrowserWindow } from 'electron';
import type {
  ActiveFile,
  AddAgentInput,
  Agent,
  AppState,
  Conversation,
  CreateGroupInput,
  Message,
  PersistedSession,
  UserProfile,
} from '../types';
import { NVIDIA_MODELS } from '../types';
import {
  AgentRunner,
  createAgent,
  createDmConversation,
  type AgentContext,
} from '../agents/Agent';
import { getRelevantFiles, flattenFiles } from '../agents/taskPicker';
import { detectProjectStack } from '../agents/projectContext';
import {
  readFileTree,
  readProjectFile,
  watchProject,
  fileTreeToText,
  resolveProjectPath,
} from './fileSystem';
import {
  getApiKey,
  loadSession,
  saveSession,
  setApiKey,
} from './dataStore';
import {
  fetchAccountModels,
  invalidateModelCache,
  pickModel,
} from './nvidiaApi';

export class SessionManager {
  private session: PersistedSession | null = null;
  private fileTree: import('../types').FileNode[] = [];
  private activeFiles: ActiveFile[] = [];
  private typingAgents: Record<string, boolean> = {};
  private runners = new Map<string, AgentRunner>();
  private watcher: ReturnType<typeof watchProject> | null = null;

  constructor(private getWindow: () => BrowserWindow | null) {}

  private persist() {
    if (!this.session) return;
    saveSession(this.session);
  }

  async getState(): Promise<Partial<AppState>> {
    return {
      onboardingComplete: !!this.session,
      session: this.session?.project ?? null,
      agents: this.session?.agents ?? [],
      conversations: this.session?.conversations ?? [],
      messages: this.session?.messages ?? [],
      fileTree: this.fileTree,
      activeFiles: this.activeFiles,
      typingAgents: this.typingAgents,
    };
  }

  async completeOnboarding(data: {
    projectPath: string;
    name: string;
    role: string;
  }): Promise<PersistedSession> {
    await this.closeProject();

    const profile: UserProfile = { name: data.name, role: data.role };
    const existing = loadSession(data.projectPath);

    this.session = existing ?? {
      project: { rootPath: data.projectPath, profile },
      agents: [],
      conversations: [],
      messages: [],
    };

    if (!existing) {
      this.session.project.profile = profile;
    }

    await this.bootProject();
    this.persist();
    this.broadcast(this.stateSlice());
    return this.session;
  }

  async openProject(projectPath: string): Promise<PersistedSession | null> {
    const saved = loadSession(projectPath);
    if (!saved) return null;
    await this.closeProject();
    this.session = saved;
    await this.bootProject();
    this.broadcast(this.stateSlice());
    return this.session;
  }

  private async bootProject() {
    if (!this.session) return;
    this.fileTree = await readFileTree(this.session.project.rootPath);

    const apiKey = getApiKey();
    if (apiKey) {
      const available = await fetchAccountModels(apiKey);
      let changed = false;
      for (const agent of this.session.agents) {
        const resolved = pickModel(agent.model, available);
        if (agent.model !== resolved) {
          agent.model = resolved;
          changed = true;
        }
      }
      if (changed) this.persist();
    }

    this.watcher = watchProject(this.session.project.rootPath, async () => {
      if (!this.session) return;
      this.fileTree = await readFileTree(this.session.project.rootPath);
      this.broadcast({ fileTree: this.fileTree });
    });

    for (const agent of this.session.agents) {
      this.startRunner(agent);
    }
  }

  async addAgent(input: AddAgentInput): Promise<Agent> {
    if (!this.session) throw new Error('No session');
    const agent = createAgent(input);
    const dm = createDmConversation(agent);
    this.session.agents.push(agent);
    this.session.conversations.unshift(dm);
    this.persist();
    this.broadcast({ agents: [...this.session.agents], conversations: [...this.session.conversations] });

    const runner = this.startRunner(agent);
    const ctx = await this.buildContext();
    setTimeout(() => runner.introduce(ctx), 800);
    return agent;
  }

  async removeAgent(agentId: string) {
    if (!this.session) return;
    const runner = this.runners.get(agentId);
    runner?.stop();
    this.runners.delete(agentId);
    this.session.agents = this.session.agents.filter((a) => a.id !== agentId);
    this.session.conversations = this.session.conversations.filter(
      (c) => !c.agentIds.includes(agentId) || c.type === 'group'
    );
    this.persist();
    this.broadcast({
      agents: [...this.session.agents],
      conversations: [...this.session.conversations],
    });
  }

  async updateAgent(
    agentId: string,
    updates: Partial<Pick<Agent, 'model' | 'personalityNotes' | 'name' | 'role'>>
  ) {
    if (!this.session) return;
    const agent = this.session.agents.find((a) => a.id === agentId);
    if (!agent) return;
    Object.assign(agent, updates);
    if (updates.name) agent.monogram = updates.name.slice(0, 2).toUpperCase();
    this.runners.get(agentId)?.update(agent);
    this.persist();
    this.broadcast({ agents: [...this.session.agents] });
  }

  async createGroupChat(input: CreateGroupInput): Promise<Conversation> {
    if (!this.session) throw new Error('No session');
    const conv: Conversation = {
      id: uuidv4(),
      type: 'group',
      name: input.name,
      agentIds: input.agentIds,
      unreadCount: 0,
    };
    this.session.conversations.unshift(conv);
    for (const runner of this.runners.values()) {
      if (input.agentIds.includes(runner.getAgent().id)) {
        const groups = this.session.conversations
          .filter((c) => c.type === 'group' && c.agentIds.includes(runner.getAgent().id))
          .map((c) => c.id);
        runner.setGroupConversations(groups);
      }
    }
    this.persist();
    this.broadcast({ conversations: [...this.session.conversations] });
    return conv;
  }

  async sendMessage(conversationId: string, content: string) {
    if (!this.session) return;
    const conv = this.session.conversations.find((c) => c.id === conversationId);
    if (!conv) return;

    const msg: Message = {
      id: uuidv4(),
      conversationId,
      agentId: 'user',
      agentName: this.session.project.profile.name,
      agentMonogram: this.session.project.profile.name.slice(0, 2).toUpperCase(),
      content,
      type: 'text',
      timestamp: Date.now(),
      isUser: true,
    };

    this.session.messages.push(msg);
    conv.lastMessagePreview = content.slice(0, 60);
    this.pushMessage(msg);
    this.persist();

    const ctx = await this.buildContext();
    for (const agentId of conv.agentIds) {
      const runner = this.runners.get(agentId);
      if (runner) {
        // Run immediately for actionable requests — no random delay
        void runner.handleUserMessage(content, conversationId, ctx);
      }
    }
  }

  async readFile(relPath: string) {
    if (!this.session) throw new Error('No session');
    return readProjectFile(resolveProjectPath(this.session.project.rootPath, relPath));
  }

  async updateProfile(profile: UserProfile) {
    if (!this.session) return;
    this.session.project.profile = profile;
    this.persist();
    this.broadcast({ session: this.session.project });
  }

  async closeProject() {
    for (const r of this.runners.values()) r.stop();
    this.runners.clear();
    this.watcher?.close();
    this.watcher = null;
    this.session = null;
    this.fileTree = [];
    this.activeFiles = [];
    this.typingAgents = {};
    this.broadcast({
      onboardingComplete: false,
      session: null,
      agents: [],
      conversations: [],
      messages: [],
      fileTree: [],
      activeFiles: [],
      typingAgents: {},
    });
  }

  async clearMessages() {
    if (!this.session) return;
    this.session.messages = [];
    for (const c of this.session.conversations) {
      c.lastMessagePreview = undefined;
      c.unreadCount = 0;
    }
    this.persist();
    this.broadcast({ messages: [], conversations: [...this.session.conversations] });
  }

  handleSetApiKey(key: string) {
    setApiKey(key);
    invalidateModelCache();
  }

  handleGetApiKey() {
    return getApiKey();
  }

  async handleGetModels(): Promise<string[]> {
    return fetchAccountModels(getApiKey());
  }

  private startRunner(agent: Agent): AgentRunner {
    const dmId = `dm-${agent.id}`;
    const groupIds =
      this.session?.conversations
        .filter((c) => c.type === 'group' && c.agentIds.includes(agent.id))
        .map((c) => c.id) ?? [];

    const runner = new AgentRunner(agent, dmId, groupIds, {
      onStatus: (id, status, task) => {
        const a = this.session?.agents.find((x) => x.id === id);
        if (a) {
          a.status = status;
          a.currentTask = task;
          this.broadcast({ agents: [...(this.session?.agents ?? [])] });
        }
      },
      onTyping: (id, typing) => {
        this.typingAgents[id] = typing;
        this.getWindow()?.webContents.send('agent:typing', { agentId: id, typing });
        this.broadcast({ typingAgents: { ...this.typingAgents } });
      },
      onMessage: (partial) => {
        const msg: Message = { ...partial, id: uuidv4(), timestamp: Date.now() };
        this.session?.messages.push(msg);
        const conv = this.session?.conversations.find((c) => c.id === partial.conversationId);
        if (conv) conv.lastMessagePreview = partial.content.slice(0, 60);
        this.pushMessage(msg);
        this.persist();
      },
      onActiveFile: (p, agentId, monogram, active) => {
        if (active) {
          if (!this.activeFiles.find((f) => f.path === p)) {
            this.activeFiles.push({ path: p, agentId, agentMonogram: monogram });
          }
        } else {
          this.activeFiles = this.activeFiles.filter((f) => !(f.path === p && f.agentId === agentId));
        }
        this.broadcast({ activeFiles: [...this.activeFiles] });
      },
      onActivity: (agentId, type, message) => {
        const a = this.session?.agents.find((x) => x.id === agentId);
        if (a) {
          a.activityLog.unshift({
            id: uuidv4(),
            timestamp: Date.now(),
            type,
            message,
          });
          a.activityLog = a.activityLog.slice(0, 20);
        }
      },
      onFilesChanged: async () => {
        if (!this.session) return;
        this.fileTree = await readFileTree(this.session.project.rootPath);
        this.broadcast({ fileTree: this.fileTree });
      },
      getContext: () => this.buildContext(),
      persist: () => this.persist(),
    });

    this.runners.set(agent.id, runner);
    const ctxPromise = this.buildContext();
    ctxPromise.then((ctx) => {
      runner.start(ctx);
      if (!this.session?.messages.some((m) => m.conversationId === dmId)) {
        setTimeout(() => runner.introduce(ctx), 1200);
      }
    });
    return runner;
  }

  private async buildContext(): Promise<AgentContext> {
    if (!this.session) throw new Error('No session');
    const apiKey = getApiKey();
    const tree = this.fileTree;
    const contents: Record<string, string> = {};

    try {
      contents['package.json'] = await readProjectFile(
        resolveProjectPath(this.session.project.rootPath, 'package.json')
      );
    } catch {
      contents['package.json'] = '';
    }

    const stack = detectProjectStack(tree, contents['package.json']);

    for (const agent of this.session.agents) {
      for (const rel of getRelevantFiles(tree, agent.role, 6)) {
        if (contents[rel]) continue;
        try {
          contents[rel] = await readProjectFile(
            resolveProjectPath(this.session.project.rootPath, rel)
          );
        } catch {
          contents[rel] = '';
        }
      }
    }

    // Always include a few key paths for context
    for (const rel of ['README.md', 'src/renderer/App.tsx', 'src/renderer/main.tsx']) {
      if (contents[rel]) continue;
      if (!flattenFiles(tree).some((f) => f.path === rel)) continue;
      try {
        contents[rel] = await readProjectFile(
          resolveProjectPath(this.session.project.rootPath, rel)
        );
      } catch {
        /* ignore */
      }
    }

    return {
      projectRoot: this.session.project.rootPath,
      fileTree: tree,
      fileContents: contents,
      messages: this.session.messages,
      apiKey,
      userName: this.session.project.profile.name,
      stack,
    };
  }

  private stateSlice(): Partial<AppState> {
    return {
      onboardingComplete: !!this.session,
      session: this.session?.project ?? null,
      agents: this.session?.agents ?? [],
      conversations: this.session?.conversations ?? [],
      messages: this.session?.messages ?? [],
      fileTree: this.fileTree,
      activeFiles: this.activeFiles,
    };
  }

  private broadcast(state: Partial<AppState>) {
    this.getWindow()?.webContents.send('state:update', state);
  }

  private pushMessage(message: Message) {
    this.getWindow()?.webContents.send('message:new', message);
  }
}

export { NVIDIA_MODELS };

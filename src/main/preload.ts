import { contextBridge, ipcRenderer } from 'electron';
import type {
  AddAgentInput,
  Agent,
  AppState,
  Conversation,
  CreateGroupInput,
  Message,
  PersistedSession,
  UserProfile,
} from '../types';

const electronAPI = {
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('folder:pick'),
  getLastProjectPath: (): Promise<string> => ipcRenderer.invoke('session:get-last-path'),
  completeOnboarding: (data: {
    projectPath: string;
    name: string;
    role: string;
  }): Promise<PersistedSession> => ipcRenderer.invoke('session:complete-onboarding', data),
  openProject: (path: string): Promise<PersistedSession | null> =>
    ipcRenderer.invoke('session:open', path),
  getState: (): Promise<Partial<AppState>> => ipcRenderer.invoke('session:get-state'),
  sendMessage: (conversationId: string, content: string): Promise<void> =>
    ipcRenderer.invoke('message:send', conversationId, content),
  addAgent: (input: AddAgentInput): Promise<Agent> =>
    ipcRenderer.invoke('agents:add', input),
  removeAgent: (agentId: string): Promise<void> =>
    ipcRenderer.invoke('agents:remove', agentId),
  updateAgent: (
    agentId: string,
    updates: Partial<Pick<Agent, 'model' | 'personalityNotes' | 'name' | 'role'>>
  ): Promise<void> => ipcRenderer.invoke('agents:update', agentId, updates),
  createGroupChat: (input: CreateGroupInput): Promise<Conversation> =>
    ipcRenderer.invoke('groups:create', input),
  readFile: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('file:read', filePath),
  openInEditor: (filePath: string): Promise<void> =>
    ipcRenderer.invoke('file:open', filePath),
  getApiKey: (): Promise<string> => ipcRenderer.invoke('settings:get-api-key'),
  getModels: (): Promise<string[]> => ipcRenderer.invoke('settings:get-models'),
  setApiKey: (key: string): Promise<void> =>
    ipcRenderer.invoke('settings:set-api-key', key),
  updateProfile: (profile: UserProfile): Promise<void> =>
    ipcRenderer.invoke('profile:update', profile),
  closeProject: (): Promise<void> => ipcRenderer.invoke('session:close'),
  clearMessages: (): Promise<void> => ipcRenderer.invoke('session:clear-messages'),
  onStateUpdate: (cb: (state: Partial<AppState>) => void) => {
    const h = (_: Electron.IpcRendererEvent, s: Partial<AppState>) => cb(s);
    ipcRenderer.on('state:update', h);
    return () => ipcRenderer.removeListener('state:update', h);
  },
  onMessage: (cb: (m: Message) => void) => {
    const h = (_: Electron.IpcRendererEvent, m: Message) => cb(m);
    ipcRenderer.on('message:new', h);
    return () => ipcRenderer.removeListener('message:new', h);
  },
  onTyping: (cb: (d: { agentId: string; typing: boolean }) => void) => {
    const h = (_: Electron.IpcRendererEvent, d: { agentId: string; typing: boolean }) => cb(d);
    ipcRenderer.on('agent:typing', h);
    return () => ipcRenderer.removeListener('agent:typing', h);
  },
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

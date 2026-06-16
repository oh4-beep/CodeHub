export type AgentStatus = 'idle' | 'thinking' | 'working' | 'offline';

export type MessageType =
  | 'text'
  | 'work_update'
  | 'help_request'
  | 'web_search'
  | 'completion'
  | 'introduction'
  | 'code';

export type SidebarSection =
  | 'messages'
  | 'agents'
  | 'files'
  | 'settings'
  | 'profile';

export type MainView =
  | 'empty'
  | 'chat'
  | 'agent-detail'
  | 'add-agent'
  | 'new-group'
  | 'file-preview'
  | 'settings'
  | 'profile';

export interface Agent {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  model: string;
  personalityNotes: string;
  monogram: string;
  currentTask?: string;
  activityLog: ActivityEntry[];
}

export interface ActivityEntry {
  id: string;
  timestamp: number;
  type: 'task' | 'error' | 'completion';
  message: string;
}

export interface Message {
  id: string;
  conversationId: string;
  agentId: string;
  agentName: string;
  agentMonogram: string;
  content: string;
  type: MessageType;
  timestamp: number;
  codeSnippet?: string;
  codeLanguage?: string;
  filePath?: string;
  isUser?: boolean;
}

export interface Conversation {
  id: string;
  type: 'dm' | 'group';
  name: string;
  agentIds: string[];
  lastMessagePreview?: string;
  unreadCount: number;
}

export interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileNode[];
}

export interface ActiveFile {
  path: string;
  agentId: string;
  agentMonogram: string;
}

export interface UserProfile {
  name: string;
  role: string;
}

export interface ProjectSession {
  rootPath: string;
  profile: UserProfile;
}

export interface PersistedSession {
  project: ProjectSession;
  agents: Agent[];
  conversations: Conversation[];
  messages: Message[];
}

export interface AddAgentInput {
  name: string;
  role: string;
  model: string;
  personalityNotes?: string;
}

export interface CreateGroupInput {
  name: string;
  agentIds: string[];
}

export interface AppState {
  onboardingComplete: boolean;
  session: ProjectSession | null;
  agents: Agent[];
  conversations: Conversation[];
  messages: Message[];
  fileTree: FileNode[];
  activeFiles: ActiveFile[];
  sidebarSection: SidebarSection | null;
  panelExpanded: boolean;
  mainView: MainView;
  selectedConversationId: string | null;
  selectedAgentId: string | null;
  selectedFilePath: string | null;
  filePreview: string | null;
  typingAgents: Record<string, boolean>;
}

export const NVIDIA_MODELS = [
  'meta/llama-3.3-70b-instruct',
  'meta/llama-3.1-70b-instruct',
  'meta/llama-3.1-8b-instruct',
  'nvidia/llama-3.3-nemotron-super-49b-v1',
  'nvidia/nemotron-3-super-120b-a12b',
  'nvidia/nvidia-nemotron-nano-9b-v2',
  'mistralai/mixtral-8x7b-instruct',
  'mistralai/mistral-nemotron',
  'google/gemma-2-2b-it',
  'microsoft/phi-4-mini-instruct',
];

export interface ElectronAPI {
  pickFolder: () => Promise<string | null>;
  getLastProjectPath: () => Promise<string>;
  completeOnboarding: (data: {
    projectPath: string;
    name: string;
    role: string;
  }) => Promise<PersistedSession>;
  openProject: (projectPath: string) => Promise<PersistedSession | null>;
  getState: () => Promise<Partial<AppState>>;
  sendMessage: (conversationId: string, content: string) => Promise<void>;
  addAgent: (input: AddAgentInput) => Promise<Agent>;
  removeAgent: (agentId: string) => Promise<void>;
  updateAgent: (
    agentId: string,
    updates: Partial<Pick<Agent, 'model' | 'personalityNotes' | 'name' | 'role'>>
  ) => Promise<void>;
  createGroupChat: (input: CreateGroupInput) => Promise<Conversation>;
  readFile: (filePath: string) => Promise<string>;
  openInEditor: (filePath: string) => Promise<void>;
  getApiKey: () => Promise<string>;
  getModels: () => Promise<string[]>;
  setApiKey: (key: string) => Promise<void>;
  updateProfile: (profile: UserProfile) => Promise<void>;
  closeProject: () => Promise<void>;
  clearMessages: () => Promise<void>;
  onStateUpdate: (cb: (state: Partial<AppState>) => void) => () => void;
  onMessage: (cb: (message: Message) => void) => () => void;
  onTyping: (cb: (data: { agentId: string; typing: boolean }) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export function getMonogram(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function getLastMessagePreview(
  messages: Message[],
  conversationId: string
): string | undefined {
  const convMessages = messages.filter((m) => m.conversationId === conversationId);
  const last = convMessages[convMessages.length - 1];
  if (!last) return undefined;
  return last.content.slice(0, 60);
}

import { create } from 'zustand';
import type {
  ActiveFile,
  Agent,
  AppState,
  Conversation,
  FileNode,
  MainView,
  Message,
  ProjectSession,
  SidebarSection,
} from '../types';

interface Store extends AppState {
  merge: (partial: Partial<AppState>) => void;
  reset: () => void;
  setSidebar: (section: SidebarSection | null) => void;
  togglePanel: (section: SidebarSection) => void;
  setMainView: (view: MainView) => void;
  selectConversation: (id: string) => void;
  selectAgent: (id: string) => void;
  selectFile: (path: string | null, preview: string | null) => void;
  addMessage: (m: Message) => void;
  setTyping: (agentId: string, typing: boolean) => void;
}

const initial: AppState = {
  onboardingComplete: false,
  session: null,
  agents: [],
  conversations: [],
  messages: [],
  fileTree: [],
  activeFiles: [],
  sidebarSection: null,
  panelExpanded: false,
  mainView: 'empty',
  selectedConversationId: null,
  selectedAgentId: null,
  selectedFilePath: null,
  filePreview: null,
  typingAgents: {},
};

export const useStore = create<Store>((set, get) => ({
  ...initial,

  merge: (partial) => set((s) => ({ ...s, ...partial })),

  reset: () => set(initial),

  setSidebar: (section) =>
    set({ sidebarSection: section, panelExpanded: section !== null }),

  togglePanel: (section) => {
    const { sidebarSection, panelExpanded } = get();
    if (sidebarSection === section && panelExpanded) {
      set({ panelExpanded: false, sidebarSection: null });
      return;
    }
    const fullWidth = section === 'settings' || section === 'profile';
    set({
      sidebarSection: section,
      panelExpanded: !fullWidth,
      mainView: fullWidth ? section : get().mainView,
    });
  },

  setMainView: (view) => set({ mainView: view }),

  selectConversation: (id) =>
    set({
      selectedConversationId: id,
      mainView: 'chat',
      selectedAgentId: null,
      selectedFilePath: null,
    }),

  selectAgent: (id) =>
    set({
      selectedAgentId: id,
      mainView: 'agent-detail',
      selectedConversationId: null,
    }),

  selectFile: (path, preview) =>
    set({
      selectedFilePath: path,
      filePreview: preview,
      mainView: path ? 'file-preview' : 'empty',
    }),

  addMessage: (m) => set((s) => ({ messages: [...s.messages, m] })),

  setTyping: (agentId, typing) =>
    set((s) => ({ typingAgents: { ...s.typingAgents, [agentId]: typing } })),
}));

export function conversationMessages(messages: Message[], conversationId: string) {
  return messages
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function dmConversations(conversations: Conversation[]) {
  return conversations.filter((c) => c.type === 'dm');
}

export function groupConversations(conversations: Conversation[]) {
  return conversations.filter((c) => c.type === 'group');
}

export type { ProjectSession };

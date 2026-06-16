import Store from 'electron-store';
import { safeStorage } from 'electron';
import type { Agent, Conversation, Message, PersistedSession, UserProfile } from '../types';

interface StoreSchema {
  nvidiaApiKeyEncrypted: string;
  sessions: Record<string, PersistedSession>;
  lastProjectPath: string;
}

const store = new Store<StoreSchema>({
  name: 'codehub',
  defaults: {
    nvidiaApiKeyEncrypted: '',
    sessions: {},
    lastProjectPath: '',
  },
});

export function getApiKey(): string {
  const encrypted = store.get('nvidiaApiKeyEncrypted');
  if (!encrypted || !safeStorage.isEncryptionAvailable()) return '';
  try {
    return safeStorage.decryptString(Buffer.from(encrypted, 'base64'));
  } catch {
    return process.env.NVIDIA_API_KEY ?? '';
  }
}

export function setApiKey(key: string): void {
  if (!key) {
    store.set('nvidiaApiKeyEncrypted', '');
    return;
  }
  if (!safeStorage.isEncryptionAvailable()) {
    store.set('nvidiaApiKeyEncrypted', Buffer.from(key).toString('base64'));
    return;
  }
  const encrypted = safeStorage.encryptString(key);
  store.set('nvidiaApiKeyEncrypted', encrypted.toString('base64'));
}

export function saveSession(session: PersistedSession): void {
  const sessions = store.get('sessions');
  sessions[session.project.rootPath] = session;
  store.set('sessions', sessions);
  store.set('lastProjectPath', session.project.rootPath);
}

export function loadSession(projectPath: string): PersistedSession | null {
  const sessions = store.get('sessions');
  return sessions[projectPath] ?? null;
}

export function getLastProjectPath(): string {
  return store.get('lastProjectPath');
}

export function deleteSession(projectPath: string): void {
  const sessions = store.get('sessions');
  delete sessions[projectPath];
  store.set('sessions', sessions);
}

export function updateSessionPartial(
  projectPath: string,
  partial: Partial<Pick<PersistedSession, 'agents' | 'conversations' | 'messages' | 'project'>>
): void {
  const existing = loadSession(projectPath);
  if (!existing) return;
  saveSession({ ...existing, ...partial });
}

export type { Agent, Conversation, Message, PersistedSession, UserProfile };

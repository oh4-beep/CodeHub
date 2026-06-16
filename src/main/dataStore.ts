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
  const stored = store.get('nvidiaApiKeyEncrypted');
  if (!stored) return process.env.NVIDIA_API_KEY ?? '';

  if (safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(stored, 'base64'));
    } catch {
      // Fall through — may have been saved without encryption
    }
  }

  try {
    return Buffer.from(stored, 'base64').toString('utf-8');
  } catch {
    return process.env.NVIDIA_API_KEY ?? '';
  }
}

export function setApiKey(key: string): void {
  if (!key) {
    store.set('nvidiaApiKeyEncrypted', '');
    return;
  }

  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(key);
    store.set('nvidiaApiKeyEncrypted', encrypted.toString('base64'));
    return;
  }

  store.set('nvidiaApiKeyEncrypted', Buffer.from(key, 'utf-8').toString('base64'));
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

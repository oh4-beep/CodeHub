import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import path from 'path';
import { SessionManager } from './sessionManager';
import type { AddAgentInput, CreateGroupInput, UserProfile } from '../types';
import { getLastProjectPath } from './dataStore';

let mainWindow: BrowserWindow | null = null;
let sessionManager: SessionManager;
const isDev = !app.isPackaged;

function appIconPath() {
  if (!isDev) return undefined;
  return path.join(process.cwd(), 'build/icon.png');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: 'CodeHub',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#FFFFFF',
    icon: appIconPath(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc() {
  sessionManager = new SessionManager(() => mainWindow);

  ipcMain.handle('folder:pick', async () => {
    const r = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory'],
      title: 'Select project folder',
    });
    return r.canceled ? null : r.filePaths[0];
  });

  ipcMain.handle('session:get-last-path', () => getLastProjectPath());

  ipcMain.handle(
    'session:complete-onboarding',
    (_e, data: { projectPath: string; name: string; role: string }) =>
      sessionManager.completeOnboarding(data)
  );

  ipcMain.handle('session:open', (_e, projectPath: string) =>
    sessionManager.openProject(projectPath)
  );

  ipcMain.handle('session:get-state', () => sessionManager.getState());
  ipcMain.handle('session:close', () => sessionManager.closeProject());
  ipcMain.handle('session:clear-messages', () => sessionManager.clearMessages());

  ipcMain.handle('message:send', (_e, convId: string, content: string) =>
    sessionManager.sendMessage(convId, content)
  );

  ipcMain.handle('agents:add', (_e, input: AddAgentInput) =>
    sessionManager.addAgent(input)
  );
  ipcMain.handle('agents:remove', (_e, id: string) => sessionManager.removeAgent(id));
  ipcMain.handle('agents:update', (_e, id: string, updates) =>
    sessionManager.updateAgent(id, updates)
  );

  ipcMain.handle('groups:create', (_e, input: CreateGroupInput) =>
    sessionManager.createGroupChat(input)
  );

  ipcMain.handle('file:read', (_e, p: string) => sessionManager.readFile(p));
  ipcMain.handle('file:open', (_e, p: string) => shell.openPath(p));

  ipcMain.handle('settings:get-api-key', () => sessionManager.handleGetApiKey());
  ipcMain.handle('settings:set-api-key', (_e, key: string) => {
    sessionManager.handleSetApiKey(key);
  });
  ipcMain.handle('settings:get-models', () => sessionManager.handleGetModels());
  ipcMain.handle('profile:update', (_e, profile: UserProfile) =>
    sessionManager.updateProfile(profile)
  );
}

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    app.setName('CodeHub');
  }
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

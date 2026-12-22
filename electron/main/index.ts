import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  session,
  shell,
  Tray,
  Menu,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  getAuthState,
  initDiscordAuthFromDisk,
  logoutDiscord,
  startDiscordLogin,
  subscribeAuth,
} from '../auth/discordAuth';
import {
  addBookmark,
  addBrowserHistory,
  addProjectFile,
  addProjectMessage,
  clearBrowserHistory,
  clearTaskRuns,
  createBrowserProfile,
  deleteAgent,
  deleteBookmark,
  deleteBrowserProfile,
  deleteProject,
  deleteProviderAccount,
  deleteSkill,
  deleteTeam,
  deleteVoice,
  exportBackupJson,
  getSettings,
  getTokenTelemetry,
  importBackupJson,
  initUserDatabase,
  listAgents,
  listBookmarks,
  listBrowserHistory,
  listBrowserProfiles,
  listProjectFiles,
  listProjectMessages,
  listProjects,
  listProviderAccounts,
  listProviderLimits,
  listSavedVoices,
  listSkills,
  listTaskRuns,
  listTeams,
  saveAgent,
  saveProject,
  saveProviderAccount,
  saveProviderLimit,
  saveSettings,
  saveSkill,
  saveTeam,
  saveVoice,
} from '../database/db';
import { getSecurityStatus } from '../security/aes256Shield';
import {
  getFishApiKey,
  getFishStatus,
  searchFishVoices,
  setFishApiKey,
  synthesizeFishSpeech,
} from '../voice/fishAudio';
import { testProviderConnection } from '../providers/adapter';
import { cancelTaskRun, executeTaskRun } from '../agents/orchestrator';
import {
  checkForUpdates,
  downloadUpdate,
  getUpdateState,
  initAutoUpdater,
  quitAndInstall,
} from '../updater/autoUpdater';
import { BUILTIN_PROVIDERS } from '../../shared/providers';
import type { TeamStrategy } from '../../shared/types';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let initializedUid: string | null = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getIconPath(): string {
  const prod = path.join(process.resourcesPath || '', 'resources', 'icon.ico');
  if (fs.existsSync(prod)) return prod;
  return path.join(app.getAppPath(), 'resources', 'icon.ico');
}

async function ensureUserDbForSession(): Promise<void> {
  const auth = getAuthState();
  if (auth.status === 'valid' && auth.session && initializedUid !== auth.session.userId) {
    await initUserDatabase(auth.session.userId);
    initializedUid = auth.session.userId;
    const settings = getSettings();
    app.setLoginItemSettings({ openAtLogin: settings.launchOnStartup });
  }
}

function createWindow(): void {
  const iconPath = getIconPath();
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    frame: false,
    show: false,
    backgroundColor: '#090A0D',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      devTools: !app.isPackaged,
    },
  });

  // Strict security for embedded <webview> AI browser tabs
  mainWindow.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.allowRunningInsecureContent = false;

    const src = params.src || '';
    if (src.startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && initializedUid) {
      try {
        const settings = getSettings();
        if (settings.minimizeToTray) {
          e.preventDefault();
          mainWindow?.hide();
        }
      } catch {
        // db not ready
      }
    }
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('win:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('win:maximized', false);
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }

  initAutoUpdater(mainWindow);
}

function setupTray(): void {
  const iconPath = getIconPath();
  if (!fs.existsSync(iconPath)) return;
  tray = new Tray(iconPath);
  tray.setToolTip('PJ AGENTS');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Abrir PJ AGENTS',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        },
      },
      { type: 'separator' },
      {
        label: 'Sair',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ])
  );
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    contents.on('will-navigate', (event, url) => {
      if (url.startsWith('file://') || url.startsWith('javascript:')) {
        event.preventDefault();
      }
    });
    contents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://') || url.startsWith('http://')) {
        mainWindow?.webContents.send('browser:open-tab-request', url);
      }
      return { action: 'deny' };
    });
  }
});

app.whenReady().then(async () => {
  initDiscordAuthFromDisk();
  await ensureUserDbForSession();

  subscribeAuth(async (state) => {
    if (state.status === 'valid' && state.session) {
      await ensureUserDbForSession();
    } else if (state.status === 'idle') {
      initializedUid = null;
    }
    mainWindow?.webContents.send('auth:state', state);
  });

  createWindow();
  setupTray();

  // --- Window IPC ---
  ipcMain.handle('win:minimize', () => mainWindow?.minimize());
  ipcMain.handle('win:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle('win:close', () => {
    isQuitting = true;
    mainWindow?.close();
  });
  ipcMain.handle('win:isMaximized', () => mainWindow?.isMaximized() ?? false);

  // --- Auth IPC ---
  ipcMain.handle('auth:getState', async () => {
    await ensureUserDbForSession();
    return getAuthState();
  });
  ipcMain.handle('auth:login', () => startDiscordLogin());
  ipcMain.handle('auth:logout', () => logoutDiscord());

  // --- Updater IPC ---
  ipcMain.handle('updater:getState', () => getUpdateState());
  ipcMain.handle('updater:check', () => checkForUpdates());
  ipcMain.handle('updater:download', () => downloadUpdate());
  ipcMain.handle('updater:install', () => quitAndInstall());

  // --- Providers & Accounts IPC ---
  ipcMain.handle('providers:listDefinitions', () => BUILTIN_PROVIDERS);
  ipcMain.handle('accounts:list', async () => {
    await ensureUserDbForSession();
    return listProviderAccounts();
  });
  ipcMain.handle('accounts:save', async (_e, input) => {
    await ensureUserDbForSession();
    return saveProviderAccount(input);
  });
  ipcMain.handle('accounts:delete', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteProviderAccount(id);
  });
  ipcMain.handle('accounts:test', async (_e, id: string) => {
    await ensureUserDbForSession();
    const acc = listProviderAccounts().find((a) => a.id === id);
    if (!acc) return { ok: false, message: 'Conta não encontrada.' };
    return testProviderConnection(acc);
  });
  ipcMain.handle('browser:clearPartition', async (_e, partition: string) => {
    const ses = session.fromPartition(partition);
    await ses.clearStorageData();
  });

  // --- Agents & Teams IPC ---
  ipcMain.handle('agents:list', async () => {
    await ensureUserDbForSession();
    return listAgents();
  });
  ipcMain.handle('agents:save', async (_e, agent) => {
    await ensureUserDbForSession();
    return saveAgent(agent);
  });
  ipcMain.handle('agents:delete', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteAgent(id);
  });

  ipcMain.handle('teams:list', async () => {
    await ensureUserDbForSession();
    return listTeams();
  });
  ipcMain.handle('teams:save', async (_e, team) => {
    await ensureUserDbForSession();
    return saveTeam(team);
  });
  ipcMain.handle('teams:delete', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteTeam(id);
  });

  // --- Task Orchestration IPC ---
  ipcMain.handle(
    'tasks:run',
    async (
      _e,
      params: {
        prompt: string;
        agentId?: string;
        teamId?: string;
        projectId?: string;
        skillIds?: string[];
        strategyOverride?: TeamStrategy;
      }
    ) => {
      await ensureUserDbForSession();
      return executeTaskRun(mainWindow, params);
    }
  );
  ipcMain.handle('tasks:cancel', (_e, runId: string) => cancelTaskRun(runId));
  ipcMain.handle('tasks:list', async (_e, limit?: number) => {
    await ensureUserDbForSession();
    return listTaskRuns(limit);
  });
  ipcMain.handle('tasks:clear', async () => {
    await ensureUserDbForSession();
    clearTaskRuns();
  });

  // --- Skills IPC ---
  ipcMain.handle('skills:list', async () => {
    await ensureUserDbForSession();
    return listSkills();
  });
  ipcMain.handle('skills:save', async (_e, skill) => {
    await ensureUserDbForSession();
    return saveSkill(skill);
  });
  ipcMain.handle('skills:delete', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteSkill(id);
  });

  // --- Projects IPC ---
  ipcMain.handle('projects:list', async () => {
    await ensureUserDbForSession();
    return listProjects();
  });
  ipcMain.handle('projects:save', async (_e, proj) => {
    await ensureUserDbForSession();
    return saveProject(proj);
  });
  ipcMain.handle('projects:delete', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteProject(id);
  });
  ipcMain.handle('projects:messages', async (_e, projectId: string) => {
    await ensureUserDbForSession();
    return listProjectMessages(projectId);
  });
  ipcMain.handle('projects:addMessage', async (_e, msg) => {
    await ensureUserDbForSession();
    return addProjectMessage(msg);
  });
  ipcMain.handle('projects:files', async (_e, projectId: string) => {
    await ensureUserDbForSession();
    return listProjectFiles(projectId);
  });
  ipcMain.handle('projects:pickFile', async (_e, projectId: string) => {
    await ensureUserDbForSession();
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const stat = fs.statSync(filePath);
    return addProjectFile({
      projectId,
      name: path.basename(filePath),
      path: filePath,
      size: stat.size,
    });
  });

  // --- Browser Bookmarks, History, Profiles IPC ---
  ipcMain.handle('browser:bookmarks', async () => {
    await ensureUserDbForSession();
    return listBookmarks();
  });
  ipcMain.handle('browser:addBookmark', async (_e, b) => {
    await ensureUserDbForSession();
    return addBookmark(b);
  });
  ipcMain.handle('browser:deleteBookmark', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteBookmark(id);
  });
  ipcMain.handle('browser:history', async () => {
    await ensureUserDbForSession();
    return listBrowserHistory();
  });
  ipcMain.handle('browser:addHistory', async (_e, item) => {
    await ensureUserDbForSession();
    addBrowserHistory(item);
  });
  ipcMain.handle('browser:clearHistory', async () => {
    await ensureUserDbForSession();
    clearBrowserHistory();
  });
  ipcMain.handle('browser:profiles', async () => {
    await ensureUserDbForSession();
    return listBrowserProfiles();
  });
  ipcMain.handle('browser:createProfile', async (_e, name: string, providerId?: string) => {
    await ensureUserDbForSession();
    return createBrowserProfile(name, providerId);
  });
  ipcMain.handle('browser:deleteProfile', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteBrowserProfile(id);
  });

  // --- PJ System Telemetry & Limits IPC ---
  ipcMain.handle('security:status', () => getSecurityStatus());
  ipcMain.handle('system:telemetry', async (_e, baselineDays?: number) => {
    await ensureUserDbForSession();
    return getTokenTelemetry(baselineDays);
  });
  ipcMain.handle('system:limits', async () => {
    await ensureUserDbForSession();
    return listProviderLimits();
  });
  ipcMain.handle('system:saveLimit', async (_e, limit) => {
    await ensureUserDbForSession();
    return saveProviderLimit(limit);
  });

  // --- Fish Audio Voice IPC ---
  ipcMain.handle('voice:status', () => {
    getFishApiKey();
    return getFishStatus();
  });
  ipcMain.handle('voice:setApiKey', (_e, key: string) => {
    setFishApiKey(key);
    return getFishStatus();
  });
  ipcMain.handle(
    'voice:synthesize',
    (_e, params: { text: string; referenceId?: string; model?: string }) =>
      synthesizeFishSpeech(params)
  );
  ipcMain.handle('voice:search', (_e, query?: string) => searchFishVoices(query || ''));
  ipcMain.handle('voice:listSaved', async () => {
    await ensureUserDbForSession();
    return listSavedVoices();
  });
  ipcMain.handle('voice:save', async (_e, v) => {
    await ensureUserDbForSession();
    return saveVoice(v);
  });
  ipcMain.handle('voice:delete', async (_e, id: string) => {
    await ensureUserDbForSession();
    deleteVoice(id);
  });

  // --- Settings & Backup IPC ---
  ipcMain.handle('settings:get', async () => {
    await ensureUserDbForSession();
    return getSettings();
  });
  ipcMain.handle('settings:save', async (_e, partial) => {
    await ensureUserDbForSession();
    const saved = saveSettings(partial);
    app.setLoginItemSettings({ openAtLogin: saved.launchOnStartup });
    return saved;
  });
  ipcMain.handle('backup:export', async () => {
    await ensureUserDbForSession();
    if (!mainWindow) return false;
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: `pj-agents-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return false;
    fs.writeFileSync(res.filePath, exportBackupJson(), 'utf8');
    return true;
  });
  ipcMain.handle('backup:import', async () => {
    await ensureUserDbForSession();
    if (!mainWindow) return { imported: 0 };
    const res = await dialog.showOpenDialog(mainWindow, {
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return { imported: 0 };
    const raw = fs.readFileSync(res.filePaths[0], 'utf8');
    return importBackupJson(raw);
  });
  ipcMain.handle('shell:openExternal', (_e, url: string) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      return shell.openExternal(url);
    }
    return Promise.resolve();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

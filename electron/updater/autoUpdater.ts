import { app, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateState } from '../../shared/types';

let currentState: UpdateState = {
  status: 'idle',
  currentVersion: app.getVersion(),
};

let boundWindow: BrowserWindow | null = null;

function broadcast(): void {
  boundWindow?.webContents.send('updater:state', { ...currentState });
}

export function getUpdateState(): UpdateState {
  return { ...currentState };
}

export function initAutoUpdater(win: BrowserWindow): void {
  boundWindow = win;
  currentState.currentVersion = app.getVersion();

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    currentState = { ...currentState, status: 'checking', error: undefined };
    broadcast();
  });

  autoUpdater.on('update-available', (info) => {
    currentState = {
      ...currentState,
      status: 'available',
      availableVersion: info.version,
      releaseNotes:
        typeof info.releaseNotes === 'string'
          ? info.releaseNotes
          : Array.isArray(info.releaseNotes)
            ? info.releaseNotes.map((n) => n.note).join('\n')
            : undefined,
    };
    broadcast();
  });

  autoUpdater.on('update-not-available', () => {
    currentState = {
      ...currentState,
      status: 'not-available',
      availableVersion: app.getVersion(),
    };
    broadcast();
  });

  autoUpdater.on('download-progress', (p) => {
    currentState = {
      ...currentState,
      status: 'downloading',
      progress: Math.round(p.percent),
    };
    broadcast();
  });

  autoUpdater.on('update-downloaded', (info) => {
    currentState = {
      ...currentState,
      status: 'downloaded',
      availableVersion: info.version,
      progress: 100,
    };
    broadcast();
  });

  autoUpdater.on('error', (err) => {
    const msg = err?.message || String(err);
    const isOffline =
      msg.includes('ERR_NAME_NOT_RESOLVED') ||
      msg.includes('ERR_INTERNET_DISCONNECTED') ||
      msg.includes('ENOTFOUND') ||
      msg.includes('net::');
    currentState = {
      ...currentState,
      status: isOffline ? 'offline' : 'error',
      error: isOffline
        ? 'Sem conexão para verificar atualizações. Iniciando versão local.'
        : msg,
    };
    broadcast();
  });
}

export async function checkForUpdates(): Promise<UpdateState> {
  if (!app.isPackaged) {
    currentState = {
      status: 'not-available',
      currentVersion: app.getVersion(),
      availableVersion: app.getVersion(),
    };
    broadcast();
    return getUpdateState();
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    currentState = { ...currentState, status: 'offline', error: msg };
    broadcast();
  }
  return getUpdateState();
}

export async function downloadUpdate(): Promise<void> {
  if (!app.isPackaged) return;
  await autoUpdater.downloadUpdate();
}

export function quitAndInstall(): void {
  if (!app.isPackaged) return;
  autoUpdater.quitAndInstall(false, true);
}

import { contextBridge, ipcRenderer } from 'electron';
import type {
  AgentDefinition,
  AppSettings,
  AuthState,
  BrowserBookmark,
  ProjectDefinition,
  ProjectMessage,
  ProviderAccount,
  ProviderTokenLimit,
  SavedVoice,
  SecurityStatus,
  SkillDefinition,
  TaskRun,
  TeamDefinition,
  TeamStrategy,
  TokenTelemetrySummary,
  UpdateState,
  FishVoiceSearchResult,
} from '../../shared/types';

const api = {
  win: {
    minimize: () => ipcRenderer.invoke('win:minimize'),
    maximize: () => ipcRenderer.invoke('win:maximize') as Promise<boolean>,
    close: () => ipcRenderer.invoke('win:close'),
    isMaximized: () => ipcRenderer.invoke('win:isMaximized') as Promise<boolean>,
    onMaximized: (cb: (max: boolean) => void) => {
      const listener = (_: unknown, val: boolean) => cb(val);
      ipcRenderer.on('win:maximized', listener);
      return () => {
        ipcRenderer.removeListener('win:maximized', listener);
      };
    },
  },
  auth: {
    getState: () => ipcRenderer.invoke('auth:getState') as Promise<AuthState>,
    login: () => ipcRenderer.invoke('auth:login') as Promise<AuthState>,
    logout: () => ipcRenderer.invoke('auth:logout') as Promise<AuthState>,
    onStateChange: (cb: (state: AuthState) => void) => {
      const listener = (_: unknown, state: AuthState) => cb(state);
      ipcRenderer.on('auth:state', listener);
      return () => ipcRenderer.removeListener('auth:state', listener);
    },
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:getState') as Promise<UpdateState>,
    check: () => ipcRenderer.invoke('updater:check') as Promise<UpdateState>,
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    onStateChange: (cb: (state: UpdateState) => void) => {
      const listener = (_: unknown, state: UpdateState) => cb(state);
      ipcRenderer.on('updater:state', listener);
      return () => ipcRenderer.removeListener('updater:state', listener);
    },
  },
  providers: {
    listDefinitions: () => ipcRenderer.invoke('providers:listDefinitions'),
  },
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list') as Promise<ProviderAccount[]>,
    save: (input: Partial<ProviderAccount> & { providerId: string; apiKey?: string }) =>
      ipcRenderer.invoke('accounts:save', input) as Promise<ProviderAccount>,
    delete: (id: string) => ipcRenderer.invoke('accounts:delete', id),
    test: (id: string) =>
      ipcRenderer.invoke('accounts:test', id) as Promise<{ ok: boolean; message: string }>,
  },
  agents: {
    list: () => ipcRenderer.invoke('agents:list') as Promise<AgentDefinition[]>,
    save: (agent: Omit<AgentDefinition, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
      ipcRenderer.invoke('agents:save', agent) as Promise<AgentDefinition>,
    delete: (id: string) => ipcRenderer.invoke('agents:delete', id),
  },
  teams: {
    list: () => ipcRenderer.invoke('teams:list') as Promise<TeamDefinition[]>,
    save: (team: Omit<TeamDefinition, 'id' | 'createdAt'> & { id?: string }) =>
      ipcRenderer.invoke('teams:save', team) as Promise<TeamDefinition>,
    delete: (id: string) => ipcRenderer.invoke('teams:delete', id),
  },
  tasks: {
    run: (params: {
      prompt: string;
      agentId?: string;
      teamId?: string;
      projectId?: string;
      skillIds?: string[];
      strategyOverride?: TeamStrategy;
    }) => ipcRenderer.invoke('tasks:run', params) as Promise<TaskRun>,
    cancel: (runId: string) => ipcRenderer.invoke('tasks:cancel', runId) as Promise<boolean>,
    list: (limit?: number) => ipcRenderer.invoke('tasks:list', limit) as Promise<TaskRun[]>,
    clear: () => ipcRenderer.invoke('tasks:clear'),
    onProgress: (cb: (run: TaskRun) => void) => {
      const listener = (_: unknown, run: TaskRun) => cb(run);
      ipcRenderer.on('task:progress', listener);
      return () => ipcRenderer.removeListener('task:progress', listener);
    },
  },
  skills: {
    list: () => ipcRenderer.invoke('skills:list') as Promise<SkillDefinition[]>,
    save: (skill: Omit<SkillDefinition, 'id' | 'createdAt'> & { id?: string }) =>
      ipcRenderer.invoke('skills:save', skill) as Promise<SkillDefinition>,
    delete: (id: string) => ipcRenderer.invoke('skills:delete', id),
  },
  projects: {
    list: () => ipcRenderer.invoke('projects:list') as Promise<ProjectDefinition[]>,
    save: (proj: Omit<ProjectDefinition, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
      ipcRenderer.invoke('projects:save', proj) as Promise<ProjectDefinition>,
    delete: (id: string) => ipcRenderer.invoke('projects:delete', id),
    messages: (projectId: string) =>
      ipcRenderer.invoke('projects:messages', projectId) as Promise<ProjectMessage[]>,
    addMessage: (msg: Omit<ProjectMessage, 'id' | 'createdAt'>) =>
      ipcRenderer.invoke('projects:addMessage', msg) as Promise<ProjectMessage>,
    files: (projectId: string) => ipcRenderer.invoke('projects:files', projectId),
    pickFile: (projectId: string) => ipcRenderer.invoke('projects:pickFile', projectId),
  },
  browser: {
    bookmarks: () => ipcRenderer.invoke('browser:bookmarks') as Promise<BrowserBookmark[]>,
    addBookmark: (b: Omit<BrowserBookmark, 'id' | 'createdAt'>) =>
      ipcRenderer.invoke('browser:addBookmark', b) as Promise<BrowserBookmark>,
    deleteBookmark: (id: string) => ipcRenderer.invoke('browser:deleteBookmark', id),
    history: () => ipcRenderer.invoke('browser:history'),
    addHistory: (item: { title: string; url: string; partition: string }) =>
      ipcRenderer.invoke('browser:addHistory', item),
    clearHistory: () => ipcRenderer.invoke('browser:clearHistory'),
    profiles: () => ipcRenderer.invoke('browser:profiles'),
    createProfile: (name: string, providerId?: string) =>
      ipcRenderer.invoke('browser:createProfile', name, providerId),
    deleteProfile: (id: string) => ipcRenderer.invoke('browser:deleteProfile', id),
    clearPartition: (partition: string) => ipcRenderer.invoke('browser:clearPartition', partition),
    onOpenTabRequest: (cb: (url: string) => void) => {
      const listener = (_: unknown, url: string) => cb(url);
      ipcRenderer.on('browser:open-tab-request', listener);
      return () => ipcRenderer.removeListener('browser:open-tab-request', listener);
    },
  },
  security: {
    status: () => ipcRenderer.invoke('security:status') as Promise<SecurityStatus>,
  },
  system: {
    telemetry: (baselineDays?: number) =>
      ipcRenderer.invoke('system:telemetry', baselineDays) as Promise<TokenTelemetrySummary>,
    limits: () => ipcRenderer.invoke('system:limits') as Promise<ProviderTokenLimit[]>,
    saveLimit: (limit: ProviderTokenLimit) =>
      ipcRenderer.invoke('system:saveLimit', limit) as Promise<ProviderTokenLimit>,
  },
  voice: {
    status: () =>
      ipcRenderer.invoke('voice:status') as Promise<{ configured: boolean; maskedKey?: string }>,
    setApiKey: (key: string) =>
      ipcRenderer.invoke('voice:setApiKey', key) as Promise<{
        configured: boolean;
        maskedKey?: string;
      }>,
    synthesize: (params: { text: string; referenceId?: string; model?: string }) =>
      ipcRenderer.invoke('voice:synthesize', params) as Promise<{
        ok: boolean;
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>,
    search: (query?: string) =>
      ipcRenderer.invoke('voice:search', query) as Promise<{
        ok: boolean;
        items: FishVoiceSearchResult[];
        error?: string;
      }>,
    listSaved: () => ipcRenderer.invoke('voice:listSaved') as Promise<SavedVoice[]>,
    save: (v: Omit<SavedVoice, 'id' | 'createdAt'> & { id?: string }) =>
      ipcRenderer.invoke('voice:save', v) as Promise<SavedVoice>,
    delete: (id: string) => ipcRenderer.invoke('voice:delete', id),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get') as Promise<AppSettings>,
    save: (partial: Partial<AppSettings>) =>
      ipcRenderer.invoke('settings:save', partial) as Promise<AppSettings>,
  },
  backup: {
    export: () => ipcRenderer.invoke('backup:export') as Promise<boolean>,
    import: () => ipcRenderer.invoke('backup:import') as Promise<{ imported: number }>,
  },
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  },
};

contextBridge.exposeInMainWorld('pjAgents', api);

export type PJAgentsBridge = typeof api;

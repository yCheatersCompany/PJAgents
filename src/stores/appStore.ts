import { create } from 'zustand';
import type {
  AgentDefinition,
  AppSettings,
  AuthState,
  AIProviderDefinition,
  BrowserBookmark,
  BrowserHistoryItem,
  BrowserProfile,
  BrowserTab,
  NavPage,
  ProjectDefinition,
  ProviderAccount,
  SkillDefinition,
  TaskRun,
  TeamDefinition,
  UpdateState,
} from '../../shared/types';
import { BUILTIN_PROVIDERS } from '../../shared/providers';

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface AppStore {
  page: NavPage;
  setPage: (p: NavPage) => void;

  bootDone: boolean;
  setBootDone: (done: boolean) => void;

  auth: AuthState;
  setAuth: (a: AuthState) => void;

  updater: UpdateState;
  setUpdater: (u: UpdateState) => void;

  providers: AIProviderDefinition[];
  accounts: ProviderAccount[];
  agents: AgentDefinition[];
  teams: TeamDefinition[];
  skills: SkillDefinition[];
  projects: ProjectDefinition[];
  taskRuns: TaskRun[];
  bookmarks: BrowserBookmark[];
  browserHistory: BrowserHistoryItem[];
  browserProfiles: BrowserProfile[];
  settings: AppSettings;

  // Browser tabs state
  tabs: BrowserTab[];
  activeTabId: string | null;
  openBrowserTab: (opts: {
    url: string;
    title?: string;
    providerId?: string;
    accountId?: string;
    partition?: string;
  }) => void;
  closeBrowserTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateBrowserTab: (id: string, patch: Partial<BrowserTab>) => void;

  // Command palette
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, type?: ToastItem['type']) => void;
  removeToast: (id: string) => void;

  // Hydrate all user data after auth
  hydrateAll: () => Promise<void>;
  upsertTaskRun: (run: TaskRun) => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  page: 'home',
  setPage: (page) => set({ page }),

  bootDone: false,
  setBootDone: (bootDone) => set({ bootDone }),

  auth: { status: 'idle', session: null },
  setAuth: (auth) => set({ auth }),

  updater: { status: 'idle', currentVersion: '1.0.0' },
  setUpdater: (updater) => set({ updater }),

  providers: BUILTIN_PROVIDERS,
  accounts: [],
  agents: [],
  teams: [],
  skills: [],
  projects: [],
  taskRuns: [],
  bookmarks: [],
  browserHistory: [],
  browserProfiles: [],
  settings: {
    language: 'pt-BR',
    launchOnStartup: false,
    minimizeToTray: false,
    notifications: true,
    density: 'comfortable',
    scale: 1,
    animations: true,
    defaultModel: 'gpt-4o',
    maxExecutionSeconds: 120,
    updateChannel: 'stable',
  },

  tabs: [],
  activeTabId: null,
  openBrowserTab: ({ url, title, providerId, accountId, partition }) => {
    const id = crypto.randomUUID();
    const tab: BrowserTab = {
      id,
      title: title || url,
      url,
      providerId,
      accountId,
      partition: partition || 'persist:pj_default',
      isLoading: true,
      canGoBack: false,
      canGoForward: false,
    };
    set((s) => ({
      tabs: [...s.tabs, tab],
      activeTabId: id,
      page: 'browser',
    }));
  },
  closeBrowserTab: (id) =>
    set((s) => {
      const remaining = s.tabs.filter((t) => t.id !== id);
      const nextActive =
        s.activeTabId === id
          ? remaining.length > 0
            ? remaining[remaining.length - 1].id
            : null
          : s.activeTabId;
      return { tabs: remaining, activeTabId: nextActive };
    }),
  setActiveTab: (activeTabId) => set({ activeTabId }),
  updateBrowserTab: (id, patch) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),

  commandOpen: false,
  setCommandOpen: (commandOpen) => set({ commandOpen }),

  toasts: [],
  pushToast: (message, type = 'info') => {
    const id = crypto.randomUUID();
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => get().removeToast(id), 3600);
  },
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  hydrateAll: async () => {
    const api = window.pjAgents;
    const [
      accounts,
      agents,
      teams,
      skills,
      projects,
      taskRuns,
      bookmarks,
      browserHistory,
      browserProfiles,
      settings,
    ] = await Promise.all([
      api.accounts.list(),
      api.agents.list(),
      api.teams.list(),
      api.skills.list(),
      api.projects.list(),
      api.tasks.list(50),
      api.browser.bookmarks(),
      api.browser.history(),
      api.browser.profiles(),
      api.settings.get(),
    ]);
    set({
      accounts,
      agents,
      teams,
      skills,
      projects,
      taskRuns,
      bookmarks,
      browserHistory,
      browserProfiles,
      settings,
    });
  },

  upsertTaskRun: (run) =>
    set((s) => {
      const exists = s.taskRuns.some((r) => r.id === run.id);
      return {
        taskRuns: exists
          ? s.taskRuns.map((r) => (r.id === run.id ? run : r))
          : [run, ...s.taskRuns],
      };
    }),
}));

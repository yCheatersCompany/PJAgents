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
  ProviderTokenLimit,
  SavedVoice,
  SecurityStatus,
  SkillDefinition,
  TaskRun,
  TeamDefinition,
  TokenTelemetrySummary,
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

  // PJ System telemetry, limits, voices, security
  telemetry: TokenTelemetrySummary | null;
  limits: ProviderTokenLimit[];
  voices: SavedVoice[];
  voiceStatus: { configured: boolean; maskedKey?: string };
  securityStatus: SecurityStatus | null;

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

  hydrateAll: () => Promise<void>;
  refreshSystem: (baselineDays?: number) => Promise<void>;
  upsertTaskRun: (run: TaskRun) => void;
}

const TABS_STORAGE_KEY = 'pj_agents_browser_tabs_v1';

function loadSavedTabs(): BrowserTab[] {
  try {
    const raw = localStorage.getItem(TABS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((t) => ({ ...t, isLoading: false }))
      : [];
  } catch {
    return [];
  }
}

function persistTabs(tabs: BrowserTab[]): void {
  try {
    localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(tabs));
  } catch {
    // ignore storage quota errors
  }
}

const initialTabs = loadSavedTabs();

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
  telemetry: null,
  limits: [],
  voices: [],
  voiceStatus: { configured: false },
  securityStatus: null,
  settings: {
    language: 'pt-BR',
    launchOnStartup: false,
    minimizeToTray: false,
    notifications: true,
    density: 'comfortable',
    scale: 1,
    animations: true,
    animationSpeed: 'smooth',
    accentColor: '#FFFFFF',
    surfaceColor: '#090A0D',
    fontFamily: 'Inter',
    borderRadius: 'default',
    defaultModel: 'gpt-4o',
    maxExecutionSeconds: 120,
    updateChannel: 'stable',
    chiefAgentId: '',
    voiceEnabled: false,
    selectedVoiceId: '',
    fishAudioModel: 's2.1-pro-free',
    projectionBaselineDays: 7,
    monthlyBudgetUsd: 50,
    autonomy: {
      enabled: true,
      allowShell: true,
      allowFileRead: true,
      allowFileWrite: true,
      allowAppLaunch: true,
      maxToolSteps: 12,
      workspaceDir: '',
    },
  },

  tabs: initialTabs,
  activeTabId: initialTabs.length > 0 ? initialTabs[0].id : null,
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
    set((s) => {
      const next = [...s.tabs, tab];
      persistTabs(next);
      return { tabs: next, activeTabId: id, page: 'browser' };
    });
  },
  closeBrowserTab: (id) =>
    set((s) => {
      const remaining = s.tabs.filter((t) => t.id !== id);
      persistTabs(remaining);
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
    set((s) => {
      const next = s.tabs.map((t) => (t.id === id ? { ...t, ...patch } : t));
      if (patch.url || patch.title) persistTabs(next);
      return { tabs: next };
    }),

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
      telemetry,
      limits,
      voices,
      voiceStatus,
      securityStatus,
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
      api.system.telemetry(),
      api.system.limits(),
      api.voice.listSaved(),
      api.voice.status(),
      api.security.status(),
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
      telemetry,
      limits,
      voices,
      voiceStatus,
      securityStatus,
    });
  },

  refreshSystem: async (baselineDays?: number) => {
    const api = window.pjAgents;
    const [telemetry, limits, voices, voiceStatus, securityStatus] = await Promise.all([
      api.system.telemetry(baselineDays),
      api.system.limits(),
      api.voice.listSaved(),
      api.voice.status(),
      api.security.status(),
    ]);
    set({ telemetry, limits, voices, voiceStatus, securityStatus });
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

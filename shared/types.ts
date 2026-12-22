export type NavPage =
  | 'home'
  | 'office'
  | 'agents'
  | 'browser'
  | 'teams'
  | 'projects'
  | 'skills'
  | 'history'
  | 'integrations'
  | 'settings';

export interface DiscordSession {
  userId: string;
  username: string;
  avatarUrl: string;
  authenticatedAt: number;
}

export type AuthStatus = 'idle' | 'waiting_browser' | 'valid' | 'error';

export interface AuthState {
  status: AuthStatus;
  session: DiscordSession | null;
  error?: string;
}

export type ProviderIntegrationMode = 'api' | 'browser' | 'both';
export type ProviderConnectionStatus =
  | 'disconnected'
  | 'connected'
  | 'auth_required'
  | 'unavailable'
  | 'error';

export interface AIProviderDefinition {
  id: string;
  name: string;
  vendor: string;
  description: string;
  accentColor: string;
  integrationMode: ProviderIntegrationMode;
  webUrl: string;
  apiBaseUrl?: string;
  defaultModel?: string;
  models: string[];
  supportsMultiAccount: boolean;
  apiFormat?: 'openai' | 'anthropic' | 'gemini';
}

export interface ProviderAccount {
  id: string;
  providerId: string;
  label: string;
  authMethod: 'api' | 'browser';
  model: string;
  status: ProviderConnectionStatus;
  hasApiKey: boolean;
  maskedApiKey?: string;
  apiBaseUrl?: string;
  partitionName: string;
  lastError?: string;
  createdAt: number;
  lastUsedAt?: number;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  providerId?: string;
  accountId?: string;
  partition: string;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  favicon?: string;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  providerId?: string;
  createdAt: number;
}

export interface BrowserHistoryItem {
  id: string;
  title: string;
  url: string;
  partition: string;
  visitedAt: number;
}

export interface BrowserProfile {
  id: string;
  name: string;
  partition: string;
  providerId?: string;
  createdAt: number;
}

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  avatar: string;
  specialty: string;
  providerId: string;
  accountId: string;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  createdAt: number;
  updatedAt: number;
}

export type TeamStrategy =
  | 'individual'
  | 'parallel'
  | 'sequential'
  | 'compare'
  | 'review';

export interface TeamDefinition {
  id: string;
  name: string;
  description: string;
  strategy: TeamStrategy;
  memberAgentIds: string[];
  leadAgentId?: string;
  reviewerAgentId?: string;
  createdAt: number;
}

export type StepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'manual_required';

export interface TaskStepResult {
  id: string;
  agentId: string;
  agentName: string;
  providerId: string;
  model: string;
  role: 'lead' | 'worker' | 'reviewer' | 'participant';
  status: StepStatus;
  input: string;
  output: string;
  error?: string;
  startedAt: number;
  finishedAt?: number;
  durationMs?: number;
}

export interface TaskRun {
  id: string;
  projectId?: string;
  teamId?: string;
  agentId?: string;
  strategy: TeamStrategy;
  prompt: string;
  status: StepStatus;
  steps: TaskStepResult[];
  finalOutput: string;
  createdAt: number;
  finishedAt?: number;
  durationMs?: number;
}

export interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  instructions: string;
  category: string;
  compatibleProviders: string[];
  enabled: boolean;
  isBuiltin: boolean;
  createdAt: number;
}

export interface ProjectDefinition {
  id: string;
  name: string;
  description: string;
  agentIds: string[];
  skillIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ProjectMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant' | 'system';
  agentId?: string;
  agentName?: string;
  content: string;
  createdAt: number;
}

export interface ProjectFile {
  id: string;
  projectId: string;
  name: string;
  path: string;
  size: number;
  addedAt: number;
}

export interface AppSettings {
  language: 'pt-BR' | 'en-US';
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  notifications: boolean;
  density: 'compact' | 'comfortable';
  scale: number;
  animations: boolean;
  defaultModel: string;
  maxExecutionSeconds: number;
  updateChannel: 'stable' | 'beta';
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'offline';

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  availableVersion?: string;
  releaseNotes?: string;
  progress?: number;
  error?: string;
}

export interface BootProgress {
  step: string;
  message: string;
  progress: number;
  done: boolean;
}

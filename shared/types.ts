export type NavPage =
  | 'home'
  | 'office'
  | 'agents'
  | 'browser'
  | 'teams'
  | 'projects'
  | 'skills'
  | 'system'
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
  costPer1MTokensUsd?: number;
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
  | 'review'
  | 'chief_auto';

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

export interface AutonomyConfig {
  enabled: boolean;
  allowShell: boolean;
  allowFileRead: boolean;
  allowFileWrite: boolean;
  allowAppLaunch: boolean;
  maxToolSteps: number;
  workspaceDir: string;
}

export interface ToolActionLog {
  id: string;
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
  output: string;
  durationMs: number;
  timestamp: number;
}

export interface TaskStepResult {
  id: string;
  agentId: string;
  agentName: string;
  providerId: string;
  model: string;
  role: 'lead' | 'worker' | 'reviewer' | 'participant' | 'chief';
  status: StepStatus;
  input: string;
  output: string;
  reason?: string;
  toolLogs?: ToolActionLog[];
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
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
  totalTokens?: number;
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

export interface TokenUsageRecord {
  id: string;
  providerId: string;
  accountId: string;
  agentId?: string;
  projectId?: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  durationMs: number;
  createdAt: number;
}

export interface ProviderTokenLimit {
  providerId: string;
  dailyLimitTokens: number;
  monthlyLimitTokens: number;
  costPer1MTokensUsd: number;
}

export interface ProviderTokenStats {
  providerId: string;
  usedToday: number;
  used7d: number;
  used30d: number;
  used365d: number;
  cost30dUsd: number;
  sessionsCount: number;
  dailyLimit: number;
  monthlyLimit: number;
  availableToday: number;
  utilizationPct: number;
}

export interface TokenTelemetrySummary {
  totalUsedToday: number;
  totalUsed7d: number;
  totalUsed30d: number;
  totalUsed365d: number;
  projected7d: number;
  projected30d: number;
  projected365d: number;
  estimatedCost7dUsd: number;
  estimatedCost30dUsd: number;
  estimatedCost365dUsd: number;
  activeSessionsCount: number;
  totalCallsCount: number;
  baselineWindowDays: number;
  dailySeries: Array<{ date: string; tokens: number; calls: number }>;
  byProvider: ProviderTokenStats[];
}

export interface SavedVoice {
  id: string;
  name: string;
  referenceId: string;
  description: string;
  language: string;
  isBuiltin: boolean;
  isDefault: boolean;
  createdAt: number;
}

export interface FishVoiceSearchResult {
  id: string;
  title: string;
  description: string;
  languages: string[];
  author?: string;
}

export interface SecurityStatus {
  encryption: string;
  dpapiAvailable: boolean;
  keyBoundToMachine: boolean;
  dbEncryptedAtRest: boolean;
}

export interface AppSettings {
  language: 'pt-BR' | 'en-US';
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  notifications: boolean;
  density: 'compact' | 'comfortable';
  scale: number;
  animations: boolean;
  animationSpeed: 'off' | 'fast' | 'smooth';
  accentColor: string;
  surfaceColor: string;
  fontFamily: 'Inter' | 'Segoe UI' | 'JetBrains Mono' | 'Space Grotesk' | 'System';
  borderRadius: 'sharp' | 'default' | 'rounded';
  defaultModel: string;
  maxExecutionSeconds: number;
  updateChannel: 'stable' | 'beta';
  chiefAgentId: string;
  voiceEnabled: boolean;
  selectedVoiceId: string;
  fishAudioModel: string;
  projectionBaselineDays: number;
  monthlyBudgetUsd: number;
  autonomy: AutonomyConfig;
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

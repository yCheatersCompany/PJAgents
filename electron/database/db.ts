import initSqlJs, { type Database } from 'sql.js';
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AgentDefinition,
  AppSettings,
  BrowserBookmark,
  BrowserHistoryItem,
  BrowserProfile,
  ProjectDefinition,
  ProjectFile,
  ProjectMessage,
  ProviderAccount,
  SkillDefinition,
  TaskRun,
  TeamDefinition,
} from '../../shared/types';
import { deleteSecret, maskSecret, sealSecret, unsealSecret } from '../security/vault';

let SQL: Awaited<ReturnType<typeof initSqlJs>> | null = null;
let db: Database | null = null;
let activeDbPath = '';

const DEFAULT_SETTINGS: AppSettings = {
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
};

function resolveWasmPath(): string {
  const unpacked = path.join(
    process.resourcesPath || '',
    'app.asar.unpacked',
    'node_modules',
    'sql.js',
    'dist',
    'sql-wasm.wasm'
  );
  if (fs.existsSync(unpacked)) return unpacked;
  return path.join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
}

function flushDb(): void {
  if (!db || !activeDbPath) return;
  fs.mkdirSync(path.dirname(activeDbPath), { recursive: true });
  const data = db.export();
  const tmpPath = `${activeDbPath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(data));
  fs.renameSync(tmpPath, activeDbPath);
}

function runSchema(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS provider_accounts (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL,
      label TEXT NOT NULL,
      auth_method TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL,
      api_base_url TEXT,
      partition_name TEXT NOT NULL,
      last_error TEXT,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      avatar TEXT NOT NULL,
      specialty TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      account_id TEXT NOT NULL,
      model TEXT NOT NULL,
      system_prompt TEXT NOT NULL,
      temperature REAL NOT NULL,
      max_tokens INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      strategy TEXT NOT NULL,
      member_agent_ids TEXT NOT NULL,
      lead_agent_id TEXT,
      reviewer_agent_id TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      instructions TEXT NOT NULL,
      category TEXT NOT NULL,
      compatible_providers TEXT NOT NULL,
      enabled INTEGER NOT NULL,
      is_builtin INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      agent_ids TEXT NOT NULL,
      skill_ids TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_messages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      role TEXT NOT NULL,
      agent_id TEXT,
      agent_name TEXT,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_files (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      size INTEGER NOT NULL,
      added_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS task_runs (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      team_id TEXT,
      agent_id TEXT,
      strategy TEXT NOT NULL,
      prompt TEXT NOT NULL,
      status TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      final_output TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      finished_at INTEGER,
      duration_ms INTEGER
    );

    CREATE TABLE IF NOT EXISTS browser_bookmarks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      provider_id TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS browser_history (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      partition TEXT NOT NULL,
      visited_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS browser_profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      partition TEXT NOT NULL,
      provider_id TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function seedBuiltinSkills(database: Database): void {
  const res = database.exec('SELECT COUNT(*) FROM skills WHERE is_builtin = 1');
  const count = res.length > 0 ? Number(res[0].values[0][0]) : 0;
  if (count > 0) return;

  const now = Date.now();
  const builtins: Array<Omit<SkillDefinition, 'createdAt'>> = [
    {
      id: 'skill-web-dev',
      name: 'Desenvolvimento Web',
      description: 'Arquitetura React, TypeScript, APIs REST/GraphQL e otimização de performance.',
      instructions:
        'Priorize código modular, tipagem estrita em TypeScript, tratamento explícito de erros e padrões modernos de acessibilidade e performance.',
      category: 'Engenharia',
      compatibleProviders: ['claude', 'chatgpt', 'deepseek', 'gemini'],
      enabled: true,
      isBuiltin: true,
    },
    {
      id: 'skill-roblox-luau',
      name: 'Desenvolvimento Roblox / Luau',
      description: 'Scripts Luau otimizados, RemoteEvents seguros, arquitetura Client/Server.',
      instructions:
        'Escreva Luau tipado (--!strict), valide todas as chamadas RemoteEvent no servidor, evite loops pesados em RenderStepped e documente serviços utilizados.',
      category: 'Games',
      compatibleProviders: ['claude', 'chatgpt', 'deepseek'],
      enabled: true,
      isBuiltin: true,
    },
    {
      id: 'skill-code-review',
      name: 'Revisão de Código',
      description: 'Auditoria de bugs, segurança, complexidade e clareza arquitetural.',
      instructions:
        'Aponte falhas reais de segurança, condições de corrida, vazamentos de recursos e duplicação de lógica. Forneça correções diretas e aplicáveis.',
      category: 'Qualidade',
      compatibleProviders: ['claude', 'chatgpt', 'deepseek', 'grok'],
      enabled: true,
      isBuiltin: true,
    },
    {
      id: 'skill-deep-research',
      name: 'Pesquisa e Síntese',
      description: 'Investigação estruturada, comparação de fontes e relatórios executivos.',
      instructions:
        'Organize achados com evidências, distinga fatos verificados de inferências, compare alternativas em tabelas objetivas e destaque riscos.',
      category: 'Pesquisa',
      compatibleProviders: ['gemini', 'perplexity', 'grok', 'chatgpt'],
      enabled: true,
      isBuiltin: true,
    },
    {
      id: 'skill-python-auto',
      name: 'Python e Automação',
      description: 'Scripts Python assíncronos, CLI, processamento de dados e integrações.',
      instructions:
        'Use Python 3.11+ com type hints, pathlib, logging estruturado e tratamento de exceções específico.',
      category: 'Automação',
      compatibleProviders: ['chatgpt', 'claude', 'deepseek', 'qwen'],
      enabled: true,
      isBuiltin: true,
    },
  ];

  const stmt = database.prepare(
    `INSERT INTO skills (id, name, description, instructions, category, compatible_providers, enabled, is_builtin, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const s of builtins) {
    stmt.run([
      s.id,
      s.name,
      s.description,
      s.instructions,
      s.category,
      JSON.stringify(s.compatibleProviders),
      s.enabled ? 1 : 0,
      1,
      now,
    ]);
  }
  stmt.free();
}

export async function initUserDatabase(userId: string): Promise<void> {
  if (!SQL) {
    SQL = await initSqlJs({
      locateFile: () => resolveWasmPath(),
    });
  }
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dbDir = path.join(app.getPath('userData'), 'databases');
  fs.mkdirSync(dbDir, { recursive: true });
  activeDbPath = path.join(dbDir, `pjagents_${safeUid}.sqlite`);

  if (fs.existsSync(activeDbPath)) {
    const fileBuf = fs.readFileSync(activeDbPath);
    db = new SQL.Database(fileBuf);
  } else {
    db = new SQL.Database();
  }

  runSchema(db);
  seedBuiltinSkills(db);
  flushDb();
}

function ensureDb(): Database {
  if (!db) throw new Error('Banco de dados ainda não inicializado.');
  return db;
}

function queryAll<T>(sql: string, params: (string | number | null)[] = []): T[] {
  const database = ensureDb();
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

// --- Provider Accounts ---
export function listProviderAccounts(): ProviderAccount[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM provider_accounts ORDER BY created_at DESC'
  );
  return rows.map((r) => {
    const id = String(r.id);
    const key = unsealSecret(`provider_api_${id}`);
    return {
      id,
      providerId: String(r.provider_id),
      label: String(r.label),
      authMethod: (String(r.auth_method) as 'api' | 'browser') || 'api',
      model: String(r.model),
      status: String(r.status) as ProviderAccount['status'],
      hasApiKey: Boolean(key),
      maskedApiKey: key ? maskSecret(key) : undefined,
      apiBaseUrl: r.api_base_url ? String(r.api_base_url) : undefined,
      partitionName: String(r.partition_name),
      lastError: r.last_error ? String(r.last_error) : undefined,
      createdAt: Number(r.created_at),
      lastUsedAt: r.last_used_at ? Number(r.last_used_at) : undefined,
    };
  });
}

export function saveProviderAccount(input: {
  id?: string;
  providerId: string;
  label: string;
  authMethod: 'api' | 'browser';
  model: string;
  status: ProviderAccount['status'];
  apiKey?: string;
  apiBaseUrl?: string;
  partitionName?: string;
  lastError?: string;
}): ProviderAccount {
  const database = ensureDb();
  const id = input.id || crypto.randomUUID();
  const now = Date.now();
  const partitionName = input.partitionName || `persist:pj_${input.providerId}_${id.slice(0, 8)}`;

  if (input.apiKey !== undefined && input.apiKey.trim() !== '') {
    sealSecret(`provider_api_${id}`, input.apiKey.trim());
  }

  database.run(
    `INSERT INTO provider_accounts (id, provider_id, label, auth_method, model, status, api_base_url, partition_name, last_error, created_at, last_used_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       label = excluded.label,
       auth_method = excluded.auth_method,
       model = excluded.model,
       status = excluded.status,
       api_base_url = excluded.api_base_url,
       last_error = excluded.last_error`,
    [
      id,
      input.providerId,
      input.label,
      input.authMethod,
      input.model,
      input.status,
      input.apiBaseUrl || null,
      partitionName,
      input.lastError || null,
      now,
      now,
    ]
  );
  flushDb();
  const found = listProviderAccounts().find((a) => a.id === id);
  if (!found) throw new Error('Falha ao salvar conta do provedor.');
  return found;
}

export function deleteProviderAccount(id: string): void {
  const database = ensureDb();
  database.run('DELETE FROM provider_accounts WHERE id = ?', [id]);
  deleteSecret(`provider_api_${id}`);
  flushDb();
}

export function getProviderApiKey(accountId: string): string | null {
  return unsealSecret(`provider_api_${accountId}`);
}

export function updateProviderAccountStatus(
  id: string,
  status: ProviderAccount['status'],
  lastError?: string
): void {
  const database = ensureDb();
  database.run(
    'UPDATE provider_accounts SET status = ?, last_error = ?, last_used_at = ? WHERE id = ?',
    [status, lastError || null, Date.now(), id]
  );
  flushDb();
}

// --- Agents ---
export function listAgents(): AgentDefinition[] {
  const rows = queryAll<Record<string, unknown>>('SELECT * FROM agents ORDER BY updated_at DESC');
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description),
    avatar: String(r.avatar),
    specialty: String(r.specialty),
    providerId: String(r.provider_id),
    accountId: String(r.account_id),
    model: String(r.model),
    systemPrompt: String(r.system_prompt),
    temperature: Number(r.temperature),
    maxTokens: Number(r.max_tokens),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }));
}

export function saveAgent(
  agent: Omit<AgentDefinition, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): AgentDefinition {
  const database = ensureDb();
  const id = agent.id || crypto.randomUUID();
  const now = Date.now();
  database.run(
    `INSERT INTO agents (id, name, description, avatar, specialty, provider_id, account_id, model, system_prompt, temperature, max_tokens, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       avatar = excluded.avatar,
       specialty = excluded.specialty,
       provider_id = excluded.provider_id,
       account_id = excluded.account_id,
       model = excluded.model,
       system_prompt = excluded.system_prompt,
       temperature = excluded.temperature,
       max_tokens = excluded.max_tokens,
       updated_at = excluded.updated_at`,
    [
      id,
      agent.name,
      agent.description,
      agent.avatar,
      agent.specialty,
      agent.providerId,
      agent.accountId,
      agent.model,
      agent.systemPrompt,
      agent.temperature,
      agent.maxTokens,
      now,
      now,
    ]
  );
  flushDb();
  return listAgents().find((a) => a.id === id)!;
}

export function deleteAgent(id: string): void {
  ensureDb().run('DELETE FROM agents WHERE id = ?', [id]);
  flushDb();
}

// --- Teams ---
export function listTeams(): TeamDefinition[] {
  const rows = queryAll<Record<string, unknown>>('SELECT * FROM teams ORDER BY created_at DESC');
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description),
    strategy: String(r.strategy) as TeamDefinition['strategy'],
    memberAgentIds: JSON.parse(String(r.member_agent_ids || '[]')),
    leadAgentId: r.lead_agent_id ? String(r.lead_agent_id) : undefined,
    reviewerAgentId: r.reviewer_agent_id ? String(r.reviewer_agent_id) : undefined,
    createdAt: Number(r.created_at),
  }));
}

export function saveTeam(
  team: Omit<TeamDefinition, 'id' | 'createdAt'> & { id?: string }
): TeamDefinition {
  const database = ensureDb();
  const id = team.id || crypto.randomUUID();
  const now = Date.now();
  database.run(
    `INSERT INTO teams (id, name, description, strategy, member_agent_ids, lead_agent_id, reviewer_agent_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       strategy = excluded.strategy,
       member_agent_ids = excluded.member_agent_ids,
       lead_agent_id = excluded.lead_agent_id,
       reviewer_agent_id = excluded.reviewer_agent_id`,
    [
      id,
      team.name,
      team.description,
      team.strategy,
      JSON.stringify(team.memberAgentIds),
      team.leadAgentId || null,
      team.reviewerAgentId || null,
      now,
    ]
  );
  flushDb();
  return listTeams().find((t) => t.id === id)!;
}

export function deleteTeam(id: string): void {
  ensureDb().run('DELETE FROM teams WHERE id = ?', [id]);
  flushDb();
}

// --- Skills ---
export function listSkills(): SkillDefinition[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM skills ORDER BY is_builtin DESC, created_at DESC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description),
    instructions: String(r.instructions),
    category: String(r.category),
    compatibleProviders: JSON.parse(String(r.compatible_providers || '[]')),
    enabled: Number(r.enabled) === 1,
    isBuiltin: Number(r.is_builtin) === 1,
    createdAt: Number(r.created_at),
  }));
}

export function saveSkill(
  skill: Omit<SkillDefinition, 'id' | 'createdAt'> & { id?: string }
): SkillDefinition {
  const database = ensureDb();
  const id = skill.id || crypto.randomUUID();
  const now = Date.now();
  database.run(
    `INSERT INTO skills (id, name, description, instructions, category, compatible_providers, enabled, is_builtin, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       instructions = excluded.instructions,
       category = excluded.category,
       compatible_providers = excluded.compatible_providers,
       enabled = excluded.enabled`,
    [
      id,
      skill.name,
      skill.description,
      skill.instructions,
      skill.category,
      JSON.stringify(skill.compatibleProviders),
      skill.enabled ? 1 : 0,
      skill.isBuiltin ? 1 : 0,
      now,
    ]
  );
  flushDb();
  return listSkills().find((s) => s.id === id)!;
}

export function deleteSkill(id: string): void {
  ensureDb().run('DELETE FROM skills WHERE id = ?', [id]);
  flushDb();
}

// --- Projects ---
export function listProjects(): ProjectDefinition[] {
  const rows = queryAll<Record<string, unknown>>('SELECT * FROM projects ORDER BY updated_at DESC');
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description),
    agentIds: JSON.parse(String(r.agent_ids || '[]')),
    skillIds: JSON.parse(String(r.skill_ids || '[]')),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }));
}

export function saveProject(
  proj: Omit<ProjectDefinition, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): ProjectDefinition {
  const database = ensureDb();
  const id = proj.id || crypto.randomUUID();
  const now = Date.now();
  database.run(
    `INSERT INTO projects (id, name, description, agent_ids, skill_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       agent_ids = excluded.agent_ids,
       skill_ids = excluded.skill_ids,
       updated_at = excluded.updated_at`,
    [
      id,
      proj.name,
      proj.description,
      JSON.stringify(proj.agentIds),
      JSON.stringify(proj.skillIds),
      now,
      now,
    ]
  );
  flushDb();
  return listProjects().find((p) => p.id === id)!;
}

export function deleteProject(id: string): void {
  const database = ensureDb();
  database.run('DELETE FROM project_messages WHERE project_id = ?', [id]);
  database.run('DELETE FROM project_files WHERE project_id = ?', [id]);
  database.run('DELETE FROM projects WHERE id = ?', [id]);
  flushDb();
}

export function listProjectMessages(projectId: string): ProjectMessage[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM project_messages WHERE project_id = ? ORDER BY created_at ASC',
    [projectId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    role: String(r.role) as ProjectMessage['role'],
    agentId: r.agent_id ? String(r.agent_id) : undefined,
    agentName: r.agent_name ? String(r.agent_name) : undefined,
    content: String(r.content),
    createdAt: Number(r.created_at),
  }));
}

export function addProjectMessage(
  msg: Omit<ProjectMessage, 'id' | 'createdAt'>
): ProjectMessage {
  const database = ensureDb();
  const id = crypto.randomUUID();
  const now = Date.now();
  database.run(
    `INSERT INTO project_messages (id, project_id, role, agent_id, agent_name, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, msg.projectId, msg.role, msg.agentId || null, msg.agentName || null, msg.content, now]
  );
  database.run('UPDATE projects SET updated_at = ? WHERE id = ?', [now, msg.projectId]);
  flushDb();
  return { ...msg, id, createdAt: now };
}

export function listProjectFiles(projectId: string): ProjectFile[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM project_files WHERE project_id = ? ORDER BY added_at DESC',
    [projectId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    name: String(r.name),
    path: String(r.path),
    size: Number(r.size),
    addedAt: Number(r.added_at),
  }));
}

export function addProjectFile(file: Omit<ProjectFile, 'id' | 'addedAt'>): ProjectFile {
  const database = ensureDb();
  const id = crypto.randomUUID();
  const now = Date.now();
  database.run(
    'INSERT INTO project_files (id, project_id, name, path, size, added_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, file.projectId, file.name, file.path, file.size, now]
  );
  flushDb();
  return { ...file, id, addedAt: now };
}

// --- Task Runs ---
export function listTaskRuns(limit = 50): TaskRun[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM task_runs ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    projectId: r.project_id ? String(r.project_id) : undefined,
    teamId: r.team_id ? String(r.team_id) : undefined,
    agentId: r.agent_id ? String(r.agent_id) : undefined,
    strategy: String(r.strategy) as TaskRun['strategy'],
    prompt: String(r.prompt),
    status: String(r.status) as TaskRun['status'],
    steps: JSON.parse(String(r.steps_json || '[]')),
    finalOutput: String(r.final_output || ''),
    createdAt: Number(r.created_at),
    finishedAt: r.finished_at ? Number(r.finished_at) : undefined,
    durationMs: r.duration_ms ? Number(r.duration_ms) : undefined,
  }));
}

export function saveTaskRun(run: TaskRun): void {
  const database = ensureDb();
  database.run(
    `INSERT INTO task_runs (id, project_id, team_id, agent_id, strategy, prompt, status, steps_json, final_output, created_at, finished_at, duration_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       status = excluded.status,
       steps_json = excluded.steps_json,
       final_output = excluded.final_output,
       finished_at = excluded.finished_at,
       duration_ms = excluded.duration_ms`,
    [
      run.id,
      run.projectId || null,
      run.teamId || null,
      run.agentId || null,
      run.strategy,
      run.prompt,
      run.status,
      JSON.stringify(run.steps),
      run.finalOutput,
      run.createdAt,
      run.finishedAt || null,
      run.durationMs || null,
    ]
  );
  flushDb();
}

export function clearTaskRuns(): void {
  ensureDb().run('DELETE FROM task_runs');
  flushDb();
}

// --- Browser Bookmarks, History, Profiles ---
export function listBookmarks(): BrowserBookmark[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM browser_bookmarks ORDER BY created_at DESC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    url: String(r.url),
    providerId: r.provider_id ? String(r.provider_id) : undefined,
    createdAt: Number(r.created_at),
  }));
}

export function addBookmark(b: Omit<BrowserBookmark, 'id' | 'createdAt'>): BrowserBookmark {
  const id = crypto.randomUUID();
  const now = Date.now();
  ensureDb().run(
    'INSERT INTO browser_bookmarks (id, title, url, provider_id, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, b.title, b.url, b.providerId || null, now]
  );
  flushDb();
  return { ...b, id, createdAt: now };
}

export function deleteBookmark(id: string): void {
  ensureDb().run('DELETE FROM browser_bookmarks WHERE id = ?', [id]);
  flushDb();
}

export function listBrowserHistory(limit = 100): BrowserHistoryItem[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM browser_history ORDER BY visited_at DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    url: String(r.url),
    partition: String(r.partition),
    visitedAt: Number(r.visited_at),
  }));
}

export function addBrowserHistory(item: Omit<BrowserHistoryItem, 'id' | 'visitedAt'>): void {
  const id = crypto.randomUUID();
  const now = Date.now();
  ensureDb().run(
    'INSERT INTO browser_history (id, title, url, partition, visited_at) VALUES (?, ?, ?, ?, ?)',
    [id, item.title, item.url, item.partition, now]
  );
  flushDb();
}

export function clearBrowserHistory(): void {
  ensureDb().run('DELETE FROM browser_history');
  flushDb();
}

export function listBrowserProfiles(): BrowserProfile[] {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM browser_profiles ORDER BY created_at ASC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    partition: String(r.partition),
    providerId: r.provider_id ? String(r.provider_id) : undefined,
    createdAt: Number(r.created_at),
  }));
}

export function createBrowserProfile(name: string, providerId?: string): BrowserProfile {
  const id = crypto.randomUUID();
  const partition = `persist:pj_profile_${id.slice(0, 8)}`;
  const now = Date.now();
  ensureDb().run(
    'INSERT INTO browser_profiles (id, name, partition, provider_id, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, name, partition, providerId || null, now]
  );
  flushDb();
  return { id, name, partition, providerId, createdAt: now };
}

export function deleteBrowserProfile(id: string): void {
  ensureDb().run('DELETE FROM browser_profiles WHERE id = ?', [id]);
  flushDb();
}

// --- Settings ---
export function getSettings(): AppSettings {
  const rows = queryAll<{ key: string; value: string }>(
    "SELECT key, value FROM app_settings WHERE key = 'app_settings'"
  );
  if (rows.length === 0) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(rows[0].value) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...partial };
  ensureDb().run(
    `INSERT INTO app_settings (key, value) VALUES ('app_settings', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [JSON.stringify(next)]
  );
  flushDb();
  return next;
}

// --- Backup Export / Import (excludes raw secrets) ---
export function exportBackupJson(): string {
  const payload = {
    version: 1,
    exportedAt: Date.now(),
    agents: listAgents(),
    teams: listTeams(),
    skills: listSkills().filter((s) => !s.isBuiltin),
    projects: listProjects(),
    bookmarks: listBookmarks(),
    profiles: listBrowserProfiles(),
    settings: getSettings(),
  };
  return JSON.stringify(payload, null, 2);
}

export function importBackupJson(raw: string): { imported: number } {
  const data = JSON.parse(raw);
  let imported = 0;
  if (Array.isArray(data.skills)) {
    for (const s of data.skills) {
      saveSkill({ ...s, isBuiltin: false });
      imported++;
    }
  }
  if (Array.isArray(data.agents)) {
    for (const a of data.agents) {
      saveAgent(a);
      imported++;
    }
  }
  if (Array.isArray(data.teams)) {
    for (const t of data.teams) {
      saveTeam(t);
      imported++;
    }
  }
  if (Array.isArray(data.projects)) {
    for (const p of data.projects) {
      saveProject(p);
      imported++;
    }
  }
  if (Array.isArray(data.bookmarks)) {
    for (const b of data.bookmarks) {
      addBookmark({ title: b.title, url: b.url, providerId: b.providerId });
      imported++;
    }
  }
  if (data.settings && typeof data.settings === 'object') {
    saveSettings(data.settings);
    imported++;
  }
  return { imported };
}

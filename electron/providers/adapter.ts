import { BUILTIN_PROVIDERS } from '../../shared/providers';
import type { AIProviderDefinition, ProviderAccount } from '../../shared/types';
import {
  getProviderApiKey,
  listProviderAccounts,
  recordTokenUsage,
  updateProviderAccountStatus,
} from '../database/db';

// Cooldown map ported from Petter AI key rotation: accountId/model -> cooldownUntil timestamp
const accountCooldowns = new Map<string, number>();
const OPENROUTER_FREE_CASCADE = [
  'nvidia/nemotron-3.5-lightning:free',
  'meta/muse-ember-1.1:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'qwen/qwen3-coder:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-4-31b-it:free',
];

function isCoolingDown(key: string): boolean {
  const until = accountCooldowns.get(key) || 0;
  return Date.now() < until;
}

function setCooldown(key: string, seconds: number): void {
  accountCooldowns.set(key, Date.now() + seconds * 1000);
}

export interface CompletionRequest {
  account: ProviderAccount;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  agentId?: string;
  projectId?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface CompletionResponse {
  content: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export function getProviderDefinition(providerId: string): AIProviderDefinition | undefined {
  return BUILTIN_PROVIDERS.find((p) => p.id === providerId);
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil((text || '').length / 4));
}

export async function executeProviderCompletion(
  req: CompletionRequest
): Promise<CompletionResponse> {
  const provider = getProviderDefinition(req.account.providerId);
  if (!provider) {
    throw new Error(`Provedor desconhecido: ${req.account.providerId}`);
  }
  if (req.account.authMethod === 'browser') {
    throw new Error(
      `MANUAL_BROWSER_REQUIRED:${provider.id}:${req.account.partitionName}:${provider.webUrl}`
    );
  }

  // Round-robin / failover pool across all healthy API accounts for this provider (Petter AI pattern)
  const siblingAccounts = listProviderAccounts().filter(
    (a) => a.providerId === req.account.providerId && a.authMethod === 'api'
  );
  const orderedAccounts = [
    req.account,
    ...siblingAccounts.filter((a) => a.id !== req.account.id),
  ];
  const healthyAccounts = orderedAccounts.filter((a) => !isCoolingDown(`acc:${a.id}`));
  const accountCandidates = healthyAccounts.length > 0 ? healthyAccounts : orderedAccounts;

  const baseModel = req.model || req.account.model || provider.defaultModel || '';
  const modelCandidates =
    provider.id === 'openrouter' && baseModel.endsWith(':free')
      ? [baseModel, ...OPENROUTER_FREE_CASCADE.filter((m) => m !== baseModel)]
      : [baseModel];

  let lastError: Error | null = null;

  for (const acc of accountCandidates) {
    for (const mdl of modelCandidates) {
      if (isCoolingDown(`mdl:${acc.id}:${mdl}`) && modelCandidates.length > 1) continue;
      try {
        return await executeSingleAttempt({ ...req, account: acc, model: mdl });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        lastError = err instanceof Error ? err : new Error(msg);
        if (msg.includes('aborted')) throw lastError;

        const is429 = msg.includes('429') || msg.toLowerCase().includes('rate limit');
        const isQuota = msg.includes('402') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('insufficient');
        const isAuth = msg.includes('401') || msg.includes('403');

        if (is429) {
          setCooldown(`mdl:${acc.id}:${mdl}`, 60);
          continue; // try next free model or next account
        }
        if (isQuota) {
          setCooldown(`acc:${acc.id}`, 6 * 3600);
          break; // skip to next account
        }
        if (isAuth) {
          setCooldown(`acc:${acc.id}`, 24 * 3600);
          break; // skip to next account
        }
        if (modelCandidates.length > 1 && msg.includes('404')) {
          setCooldown(`mdl:${acc.id}:${mdl}`, 3600);
          continue;
        }
        // Any other error: stop retrying if no more accounts/models
        if (accountCandidates.length === 1 && modelCandidates.length === 1) throw lastError;
      }
    }
  }

  throw lastError || new Error(`Todas as contas/modelos de ${provider.name} falharam.`);
}

async function executeSingleAttempt(
  req: CompletionRequest
): Promise<CompletionResponse> {
  const startedAt = Date.now();
  const provider = getProviderDefinition(req.account.providerId);
  if (!provider) {
    throw new Error(`Provedor desconhecido: ${req.account.providerId}`);
  }

  if (req.account.authMethod === 'browser') {
    throw new Error(
      `MANUAL_BROWSER_REQUIRED:${provider.id}:${req.account.partitionName}:${provider.webUrl}`
    );
  }

  const apiKey = getProviderApiKey(req.account.id);
  if (!apiKey) {
    updateProviderAccountStatus(req.account.id, 'auth_required', 'Chave de API ausente');
    throw new Error(`Chave de API não encontrada para a conta "${req.account.label}".`);
  }

  const baseUrl = (req.account.apiBaseUrl || provider.apiBaseUrl || '').replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error(`Provedor ${provider.name} não possui endpoint API configurado.`);
  }

  const model = req.model || req.account.model || provider.defaultModel || '';
  const format = provider.apiFormat || 'openai';

  try {
    let content = '';
    let promptTokens = 0;
    let completionTokens = 0;

    if (format === 'anthropic') {
      const res = await fetch(`${baseUrl}/messages`, {
        method: 'POST',
        signal: req.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: req.maxTokens ?? 2048,
          temperature: req.temperature ?? 0.4,
          system: req.systemPrompt || undefined,
          messages: [{ role: 'user', content: req.userPrompt }],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const errObj = data.error as { message?: string } | undefined;
        throw new Error(errObj?.message || `HTTP ${res.status} na API Anthropic`);
      }
      const blocks = Array.isArray(data.content) ? data.content : [];
      content = blocks
        .map((b: Record<string, unknown>) => (b.type === 'text' ? String(b.text || '') : ''))
        .join('\n')
        .trim();
      const usage = data.usage as { input_tokens?: number; output_tokens?: number } | undefined;
      promptTokens = usage?.input_tokens ?? estimateTokens(`${req.systemPrompt}\n${req.userPrompt}`);
      completionTokens = usage?.output_tokens ?? estimateTokens(content);
    } else if (format === 'gemini') {
      const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        signal: req.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(req.systemPrompt
            ? { systemInstruction: { parts: [{ text: req.systemPrompt }] } }
            : {}),
          contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
          generationConfig: {
            temperature: req.temperature ?? 0.4,
            maxOutputTokens: req.maxTokens ?? 2048,
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const errObj = data.error as { message?: string } | undefined;
        throw new Error(errObj?.message || `HTTP ${res.status} na API Gemini`);
      }
      const candidates = Array.isArray(data.candidates) ? data.candidates : [];
      const parts = candidates[0]?.content?.parts;
      content = Array.isArray(parts)
        ? parts.map((p: Record<string, unknown>) => String(p.text || '')).join('\n').trim()
        : '';
      const meta = data.usageMetadata as
        | { promptTokenCount?: number; candidatesTokenCount?: number }
        | undefined;
      promptTokens =
        meta?.promptTokenCount ?? estimateTokens(`${req.systemPrompt}\n${req.userPrompt}`);
      completionTokens = meta?.candidatesTokenCount ?? estimateTokens(content);
    } else {
      // OpenAI-compatible format
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      };
      if (provider.id === 'openrouter') {
        headers['HTTP-Referer'] = 'https://github.com/yCheatersCompany/PJAgents';
        headers['X-Title'] = 'PJ AGENTS';
      }

      const messages: Array<{ role: string; content: string }> = [];
      if (req.systemPrompt) messages.push({ role: 'system', content: req.systemPrompt });
      messages.push({ role: 'user', content: req.userPrompt });

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        signal: req.signal,
        headers,
        body: JSON.stringify({
          model,
          messages,
          temperature: req.temperature ?? 0.4,
          max_tokens: req.maxTokens ?? 2048,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const errObj = data.error as { message?: string } | undefined;
        throw new Error(errObj?.message || `HTTP ${res.status} em ${provider.name}`);
      }
      const choices = Array.isArray(data.choices) ? data.choices : [];
      content = String(choices[0]?.message?.content || '').trim();
      const usage = data.usage as
        | { prompt_tokens?: number; completion_tokens?: number }
        | undefined;
      promptTokens =
        usage?.prompt_tokens ?? estimateTokens(`${req.systemPrompt}\n${req.userPrompt}`);
      completionTokens = usage?.completion_tokens ?? estimateTokens(content);
    }

    const totalTokens = promptTokens + completionTokens;
    const durationMs = Date.now() - startedAt;

    recordTokenUsage({
      providerId: provider.id,
      accountId: req.account.id,
      agentId: req.agentId,
      projectId: req.projectId,
      model,
      promptTokens,
      completionTokens,
      totalTokens,
      durationMs,
    });

    updateProviderAccountStatus(req.account.id, 'connected');
    return { content, model, promptTokens, completionTokens, totalTokens };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes('aborted')) {
      const status =
        message.includes('401') ||
        message.includes('403') ||
        message.toLowerCase().includes('api key')
          ? 'auth_required'
          : 'error';
      updateProviderAccountStatus(req.account.id, status, message);
    }
    throw err;
  }
}

export async function testProviderConnection(account: ProviderAccount): Promise<{
  ok: boolean;
  message: string;
}> {
  if (account.authMethod === 'browser') {
    updateProviderAccountStatus(account.id, 'connected');
    return {
      ok: true,
      message: 'Sessão isolada de navegador pronta. Faça login na aba dedicada se necessário.',
    };
  }
  try {
    await executeProviderCompletion({
      account,
      model: account.model,
      systemPrompt: 'Respond with OK.',
      userPrompt: 'Ping',
      maxTokens: 16,
      temperature: 0,
    });
    return { ok: true, message: 'Conexão validada com sucesso.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

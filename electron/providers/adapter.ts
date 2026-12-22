import { BUILTIN_PROVIDERS } from '../../shared/providers';
import type { AIProviderDefinition, ProviderAccount } from '../../shared/types';
import { getProviderApiKey, updateProviderAccountStatus } from '../database/db';

export interface CompletionRequest {
  account: ProviderAccount;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface CompletionResponse {
  content: string;
  model: string;
}

export function getProviderDefinition(providerId: string): AIProviderDefinition | undefined {
  return BUILTIN_PROVIDERS.find((p) => p.id === providerId);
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
      const text = blocks
        .map((b: Record<string, unknown>) => (b.type === 'text' ? String(b.text || '') : ''))
        .join('\n')
        .trim();
      updateProviderAccountStatus(req.account.id, 'connected');
      return { content: text, model };
    }

    if (format === 'gemini') {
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
      const text = Array.isArray(parts)
        ? parts.map((p: Record<string, unknown>) => String(p.text || '')).join('\n').trim()
        : '';
      updateProviderAccountStatus(req.account.id, 'connected');
      return { content: text, model };
    }

    // OpenAI-compatible format (OpenAI, DeepSeek, Grok, Perplexity, Qwen, Mistral, Kimi, Z.ai, OpenRouter)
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
    const text = String(choices[0]?.message?.content || '').trim();
    updateProviderAccountStatus(req.account.id, 'connected');
    return { content: text, model };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes('aborted')) {
      const status =
        message.includes('401') || message.includes('403') || message.toLowerCase().includes('api key')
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

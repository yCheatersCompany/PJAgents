import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { maskSecret, sealSecret, unsealSecret } from '../security/vault';
import type { FishVoiceSearchResult } from '../../shared/types';

const FISH_VAULT_KEY = 'fish_audio_api_key_v1';
const FISH_API_BASE = 'https://api.fish.audio';

function readEnvValue(varName: string): string | null {
  if (process.env[varName] && process.env[varName]!.trim()) {
    return process.env[varName]!.trim();
  }
  const candidates = [
    path.join(process.cwd(), '.env'),
    path.join(app.getAppPath(), '.env'),
    path.join(path.dirname(app.getPath('exe')), '.env'),
    path.join(app.getPath('userData'), '.env'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      const re = new RegExp(`^${varName}=(.+)$`);
      for (const line of lines) {
        const m = line.match(re);
        if (m && m[1].trim()) return m[1].trim().replace(/^["']|["']$/g, '');
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function getDefaultEnvVoiceId(): string {
  return readEnvValue('FISH_AUDIO_VOICE_ID') || 'a5b93aeddcc948c19ea04f0afe9d178c';
}

export function getFishApiKey(): string | null {
  const fromVault = unsealSecret(FISH_VAULT_KEY);
  // Voice Agents tokens starting with "sk-fish-" return 401 on /v1/tts; prefer valid .env TTS key if present
  if (fromVault && !fromVault.startsWith('sk-fish-')) return fromVault;

  const fromEnv = readEnvValue('FISH_API_KEY');
  if (fromEnv) {
    try {
      sealSecret(FISH_VAULT_KEY, fromEnv);
    } catch {
      // ignore
    }
    return fromEnv;
  }
  return fromVault || null;
}

export function setFishApiKey(key: string): void {
  sealSecret(FISH_VAULT_KEY, key.trim());
}

export function getFishStatus(): { configured: boolean; maskedKey?: string } {
  const key = getFishApiKey();
  return key
    ? { configured: true, maskedKey: maskSecret(key) }
    : { configured: false };
}

export async function synthesizeFishSpeech(params: {
  text: string;
  referenceId?: string;
  model?: string;
}): Promise<{ ok: boolean; audioBase64?: string; mimeType?: string; error?: string }> {
  const apiKey = getFishApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error: 'Chave Fish Audio não configurada. Adicione em Configurações > Voz ou no arquivo .env.',
    };
  }

  const cleanText = params.text
    .replace(/```[\s\S]*?```/g, ' [bloco de código omitido] ')
    .replace(/<tool_call>[\s\S]*?<\/tool_call>/g, '')
    .replace(/[#*_`>]/g, '')
    .trim()
    .slice(0, 1200);

  if (!cleanText) {
    return { ok: false, error: 'Texto vazio para síntese de voz.' };
  }

  try {
    // Match exact working payload verified against api.fish.audio/v1/tts (WAV + s2.1-pro-free)
    const body: Record<string, unknown> = {
      text: cleanText,
      format: 'wav',
    };
    const refId = (params.referenceId || '').trim();
    if (refId) {
      body.reference_id = refId;
    }

    const selectedModel = params.model || 's2.1-pro-free';
    let res = await fetch(`${FISH_API_BASE}/v1/tts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        model: selectedModel,
      },
      body: JSON.stringify(body),
    });

    // Automatic fallback to free Fish Audio model if paid model returns 402
    if (res.status === 402 && selectedModel !== 's2.1-pro-free') {
      res = await fetch(`${FISH_API_BASE}/v1/tts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          model: 's2.1-pro-free',
        },
        body: JSON.stringify(body),
      });
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        error: `Fish Audio HTTP ${res.status}: ${errText.slice(0, 220) || res.statusText}`,
      };
    }

    const contentType = res.headers.get('content-type') || 'audio/wav';
    const arrBuf = await res.arrayBuffer();
    const base64 = Buffer.from(arrBuf).toString('base64');
    return { ok: true, audioBase64: base64, mimeType: contentType.split(';')[0] || 'audio/wav' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function searchFishVoices(query = ''): Promise<{
  ok: boolean;
  items: FishVoiceSearchResult[];
  error?: string;
}> {
  const apiKey = getFishApiKey();
  if (!apiKey) {
    return { ok: false, items: [], error: 'Chave Fish Audio não configurada.' };
  }

  try {
    const url = new URL(`${FISH_API_BASE}/model`);
    url.searchParams.set('page_size', '16');
    if (query.trim()) url.searchParams.set('title', query.trim());

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        items: [],
        error: `Fish Audio /model HTTP ${res.status}`,
      };
    }
    const data = (await res.json().catch(() => ({}))) as {
      items?: Array<Record<string, unknown>>;
    };
    const items: FishVoiceSearchResult[] = (data.items || []).map((m) => ({
      id: String(m._id || m.id || ''),
      title: String(m.title || 'Voz sem nome'),
      description: String(m.description || '').slice(0, 140),
      languages: Array.isArray(m.languages) ? m.languages.map(String) : [],
      author:
        m.author && typeof m.author === 'object'
          ? String((m.author as Record<string, unknown>).nickname || '')
          : undefined,
    }));
    return { ok: true, items };
  } catch (err) {
    return {
      ok: false,
      items: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

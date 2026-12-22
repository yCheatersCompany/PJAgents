import http from 'node:http';
import { shell } from 'electron';
import type { AuthState, DiscordSession } from '../../shared/types';
import { sealSecret, unsealSecret, deleteSecret } from '../security/vault';

// Reuses the existing HydrogenV2 Cloudflare Worker OAuth2 + Guild Join endpoint.
// Client Secret and Bot Token stay strictly inside Cloudflare Worker secrets.
const HYDROGEN_DISCORD_LOGIN_URL =
  'https://hydrogen-discord-auth.hydrogenv2bot.workers.dev/login';
const CALLBACK_HOST = '127.0.0.1';
const CALLBACK_PORT = 47821;
const SESSION_VAULT_KEY = 'discord_session_v1';

let currentState: AuthState = {
  status: 'idle',
  session: null,
};

let activeServer: http.Server | null = null;
let authTimeout: NodeJS.Timeout | null = null;
const listeners = new Set<(state: AuthState) => void>();

function notify(): void {
  for (const fn of listeners) {
    try {
      fn({ ...currentState });
    } catch {
      // ignore subscriber errors
    }
  }
}

export function subscribeAuth(listener: (state: AuthState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthState(): AuthState {
  return { ...currentState };
}

export function initDiscordAuthFromDisk(): AuthState {
  try {
    const raw = unsealSecret(SESSION_VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DiscordSession;
      if (parsed && parsed.userId && parsed.username) {
        currentState = {
          status: 'valid',
          session: parsed,
        };
        return getAuthState();
      }
    }
  } catch {
    // Corrupted or unreadable vault entry -> reset to idle
  }
  currentState = { status: 'idle', session: null };
  return getAuthState();
}

function stopListener(): void {
  if (authTimeout) {
    clearTimeout(authTimeout);
    authTimeout = null;
  }
  if (activeServer) {
    try {
      activeServer.close();
    } catch {
      // ignore
    }
    activeServer = null;
  }
}

function renderCallbackHtml(ok: boolean, username?: string): string {
  if (ok) {
    const safeName = (username || 'Usuário').replace(/[<>&"']/g, '');
    return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>PJ AGENTS — Autenticado</title></head>
<body style="margin:0;background:#090A0D;color:#E8EBF0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
  <div style="background:#111318;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:36px 44px;text-align:center;max-width:400px;">
    <div style="font-size:12px;letter-spacing:0.14em;color:#8E95A5;text-transform:uppercase;margin-bottom:10px;">PJ AGENTS</div>
    <h2 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#FFFFFF;">Discord conectado, ${safeName}</h2>
    <p style="margin:0;font-size:14px;color:#9BA3B4;line-height:1.5;">Autenticação concluída com segurança. Você já pode fechar esta aba e retornar ao escritório.</p>
  </div>
</body></html>`;
  }
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>PJ AGENTS — Falha</title></head>
<body style="margin:0;background:#090A0D;color:#E8EBF0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
  <div style="background:#111318;border:1px solid rgba(248,113,113,0.25);border-radius:16px;padding:36px 44px;text-align:center;max-width:400px;">
    <div style="font-size:12px;letter-spacing:0.14em;color:#F87171;text-transform:uppercase;margin-bottom:10px;">PJ AGENTS</div>
    <h2 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#FFFFFF;">Falha na autenticação</h2>
    <p style="margin:0;font-size:14px;color:#9BA3B4;line-height:1.5;">Não foi possível validar sua conta Discord. Tente novamente pelo aplicativo.</p>
  </div>
</body></html>`;
}

export async function startDiscordLogin(): Promise<AuthState> {
  stopListener();

  currentState = {
    status: 'waiting_browser',
    session: null,
  };
  notify();

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', `http://${CALLBACK_HOST}:${CALLBACK_PORT}`);
      if (reqUrl.pathname !== '/auth') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }

      const okParam = reqUrl.searchParams.get('ok');
      const uid = (reqUrl.searchParams.get('uid') || '').trim();
      const user = (reqUrl.searchParams.get('user') || '').trim();
      const avatar = (reqUrl.searchParams.get('avatar') || '').trim();

      if (okParam === '1' && uid.length > 0) {
        const session: DiscordSession = {
          userId: uid,
          username: user || uid,
          avatarUrl: avatar,
          authenticatedAt: Date.now(),
        };
        sealSecret(SESSION_VAULT_KEY, JSON.stringify(session));
        currentState = {
          status: 'valid',
          session,
        };
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderCallbackHtml(true, session.username));
        notify();
        stopListener();
      } else {
        currentState = {
          status: 'error',
          session: null,
          error: 'Resposta OAuth2 inválida do servidor Discord.',
        };
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderCallbackHtml(false));
        notify();
        stopListener();
      }
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      const msg =
        err.code === 'EADDRINUSE'
          ? `Porta ${CALLBACK_PORT} ocupada por outro processo.`
          : `Erro ao iniciar listener de autenticação: ${err.message}`;
      currentState = { status: 'error', session: null, error: msg };
      notify();
      stopListener();
      resolve(getAuthState());
    });

    server.listen(CALLBACK_PORT, CALLBACK_HOST, () => {
      activeServer = server;
      authTimeout = setTimeout(() => {
        if (currentState.status === 'waiting_browser') {
          currentState = {
            status: 'error',
            session: null,
            error: 'Tempo limite de autenticação excedido (3 minutos).',
          };
          notify();
          stopListener();
        }
      }, 180_000);

      shell.openExternal(HYDROGEN_DISCORD_LOGIN_URL).catch((err) => {
        currentState = {
          status: 'error',
          session: null,
          error: `Não foi possível abrir o navegador: ${String(err)}`,
        };
        notify();
        stopListener();
      });

      resolve(getAuthState());
    });
  });
}

export function logoutDiscord(): AuthState {
  stopListener();
  deleteSecret(SESSION_VAULT_KEY);
  currentState = {
    status: 'idle',
    session: null,
  };
  notify();
  return getAuthState();
}
